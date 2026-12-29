/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import * as DataStore from "@api/DataStore";
import { Logger } from "@utils/Logger";
import type { Channel } from "@vencord/discord-types";
import { ActivityType } from "@vencord/discord-types/enums";
import {
    ChannelStore, GuildStore, RelationshipStore, SelectedChannelStore, SelfPresenceStore, UserStore, VoiceStateStore
} from "@webpack/common";

import { checkGoals, checkMilestones } from "./goals";
import { settings } from "./settings";
import { dayKey } from "./time";

const STORE_KEY = "VoiceTime_stats";
const SAVE_INTERVAL = 15_000;
// If this long passes between two updates, the PC was asleep, so the gap isn't counted
const MAX_GAP = 5 * 60_000;

// Leaving a channel for less than this, like when Discord reloads, doesn't start a new call
const RECONNECT_GAP = 60_000;

export const DIRECT_CALLS = "@me";

export interface Place {
    name: string;
    ms: number;
}

export const CALL_STATES = ["muted", "deafened", "streaming", "camera", "alone"] as const;
export type CallState = typeof CALL_STATES[number];

/** Added after the first version, so this has its own start date and total */
export interface Details {
    since: number;
    total: number;
    /** These can overlap, except that deafened time isn't also counted as muted */
    states: Record<CallState, number>;
}

/** One stay in a channel. They're split at midnight, so each one belongs to a single day */
export interface Call {
    channelId: string;
    start: number;
    end: number;
    /** Less than end - start if you left for a moment */
    ms: number;
    /** Keyed by game name */
    games: Record<string, number>;
}

export interface VoiceStats {
    trackingSince: number;
    total: number;
    sessions: number;
    longestSession: number;
    /** Keyed by server id, or DIRECT_CALLS for DMs and group chats */
    servers: Record<string, Place>;
    /** Server voice channels only, keyed by channel id */
    channels: Record<string, Place & { serverId: string; }>;
    /**
     * The DMs and group chats that make up DIRECT_CALLS, keyed by channel id.
     * Added after the first version, so these can add up to less than its time
     */
    directCalls: Record<string, Place>;
    /** Keyed by local date, e.g. 2026-12-24 */
    days: Record<string, number>;
    /** Keyed by local date. Added after the first version, so callsSince is when it starts */
    calls: Record<string, Call[]>;
    callsSince: number;
    /** Indexed by local hour, 0 to 23 */
    hours: number[];
    /** Keyed by the name of the game you were playing during a call */
    games: Record<string, number>;
    details: Details;
}

interface Session {
    channelId: string;
    states: CallState[];
    game: string | undefined;
    startedAt: number;
    ms: number;
    countedUntil: number;
}

const logger = new Logger("VoiceTime");

let running = false;
let stats: VoiceStats | null = null;
let session: Session | null = null;
let saveTimer: NodeJS.Timeout | undefined;

export const getStats = () => stats;
export const getSession = () => session;

export const emptyDetails = (): Details => ({
    since: Date.now(),
    total: 0,
    states: { muted: 0, deafened: 0, streaming: 0, camera: 0, alone: 0 }
});

function emptyStats(): VoiceStats {
    return {
        trackingSince: Date.now(),
        total: 0,
        sessions: 0,
        longestSession: 0,
        servers: {},
        channels: {},
        directCalls: {},
        days: {},
        calls: {},
        callsSince: Date.now(),
        hours: Array(24).fill(0),
        games: {},
        details: emptyDetails()
    };
}

function save() {
    if (!stats) return;
    DataStore.set(STORE_KEY, stats).catch(e => logger.error("Failed to save stats", e));
}

function getCallStates(channelId: string): CallState[] {
    const me = VoiceStateStore.getVoiceStateForChannel(channelId);
    if (!me) return [];

    const myId = UserStore.getCurrentUser().id;
    const isAlone = !Object.keys(VoiceStateStore.getVoiceStatesForChannel(channelId))
        .some(id => id !== myId && !UserStore.getUser(id)?.bot);

    const states: Record<CallState, boolean> = {
        muted: me.isVoiceMuted() && !me.isVoiceDeafened(),
        deafened: me.isVoiceDeafened(),
        streaming: !!me.selfStream,
        camera: me.selfVideo,
        alone: isAlone
    };
    return CALL_STATES.filter(state => states[state]);
}

function getGame() {
    const { hiddenGames } = settings.store;
    return SelfPresenceStore.getActivities()
        .find(({ type, name }) => type === ActivityType.PLAYING && !hiddenGames.includes(name))?.name;
}

/** What you're doing in a call right now */
const getSnapshot = (channelId: string) => ({ states: getCallStates(channelId), game: getGame() });

/** The person you're calling, or the group chat's name */
function getCallName({ name, recipients }: Channel) {
    return name || recipients
        .map(id => {
            const user = UserStore.getUser(id);
            return RelationshipStore.getNickname(id) || user?.globalName || user?.username;
        })
        .filter(Boolean)
        .join(", ");
}

function logCall(stats: VoiceStats, { channelId, game }: Session, now: number, elapsed: number) {
    const calls = stats.calls[dayKey(new Date(now))] ??= [];
    const from = now - elapsed;

    let call = calls.at(-1);
    if (call?.channelId !== channelId || from - call.end > RECONNECT_GAP) {
        const midnight = new Date(now).setHours(0, 0, 0, 0);
        call = { channelId, start: Math.max(from, midnight), end: now, ms: 0, games: {} };
        calls.push(call);
    }

    call.end = now;
    call.ms += elapsed;
    if (game) call.games[game] = (call.games[game] ?? 0) + elapsed;
}

function countSession(stats: VoiceStats, session: Session) {
    const now = Date.now();
    const elapsed = now - session.countedUntil;
    session.countedUntil = now;
    if (elapsed <= 0 || elapsed > MAX_GAP) return;

    stats.total += elapsed;
    session.ms += elapsed;
    stats.longestSession = Math.max(stats.longestSession, session.ms);

    const date = new Date(now);
    const day = dayKey(date);
    stats.days[day] = (stats.days[day] ?? 0) + elapsed;
    stats.hours[date.getHours()] += elapsed;

    stats.details.total += elapsed;
    for (const state of session.states) stats.details.states[state] += elapsed;
    if (session.game) stats.games[session.game] = (stats.games[session.game] ?? 0) + elapsed;

    checkGoals(stats, elapsed);
    checkMilestones(stats, elapsed);

    const channel = ChannelStore.getChannel(session.channelId);
    if (!channel) return;
    logCall(stats, session, now, elapsed);

    const serverId = channel.guild_id || DIRECT_CALLS;
    const server = stats.servers[serverId] ??= { name: "", ms: 0 };
    server.ms += elapsed;
    server.name = serverId === DIRECT_CALLS
        ? "Direct calls"
        : GuildStore.getGuild(serverId)?.name ?? (server.name || "Unknown server");

    if (serverId === DIRECT_CALLS) {
        const call = stats.directCalls[channel.id] ??= { name: "", ms: 0 };
        call.ms += elapsed;
        call.name = getCallName(channel) || call.name || "Unknown user";
        return;
    }

    const voiceChannel = stats.channels[channel.id] ??= { name: "", ms: 0, serverId };
    voiceChannel.ms += elapsed;
    voiceChannel.name = channel.name;
}

/** Counts the time since the last call and picks up anything that changed */
export function sync() {
    if (!stats) return;
    if (session) countSession(stats, session);

    const channelId = SelectedChannelStore.getVoiceChannelId() ?? undefined;
    if (channelId !== session?.channelId) {
        if (!channelId) {
            session = null;
        } else if (session) {
            session.channelId = channelId;
        } else {
            const now = Date.now();
            session = { channelId, states: [], game: undefined, startedAt: now, ms: 0, countedUntil: now };
            stats.sessions++;
        }
        save();
    }

    if (session) Object.assign(session, getSnapshot(session.channelId));
}

/** These stores also change for other people and other games, so only sync if something of yours did */
function onDetailsChange() {
    if (!session) return;
    const { states, game } = getSnapshot(session.channelId);
    if (game !== session.game || states.join() !== session.states.join()) sync();
}

/** loadBackup is only used if there are no saved stats */
export async function startTracking(loadBackup: () => Promise<VoiceStats | undefined>) {
    running = true;

    let saved: VoiceStats | undefined;
    try {
        saved = await DataStore.get<VoiceStats>(STORE_KEY) ?? await loadBackup();
    } catch (e) {
        // Carrying on would overwrite the saved stats with empty ones
        logger.error("Failed to load stats, not tracking", e);
        return;
    }
    if (!running || stats) return;

    stats = { ...emptyStats(), ...saved };
    save();

    SelectedChannelStore.addChangeListener(sync);
    VoiceStateStore.addChangeListener(onDetailsChange);
    SelfPresenceStore.addChangeListener(onDetailsChange);
    saveTimer = setInterval(() => {
        sync();
        if (session) save();
    }, SAVE_INTERVAL);
    sync();
}

export function stopTracking() {
    running = false;
    clearInterval(saveTimer);
    SelectedChannelStore.removeChangeListener(sync);
    VoiceStateStore.removeChangeListener(onDetailsChange);
    SelfPresenceStore.removeChangeListener(onDetailsChange);

    if (stats && session) countSession(stats, session);
    save();
    stats = null;
    session = null;
}

/** Swaps in other stats. A call that's still going counts towards them from now on */
export function replaceStats(newStats: VoiceStats) {
    if (!stats) return;
    stats = newStats;
    if (session) {
        session.ms = 0;
        session.countedUntil = Date.now();
        stats.sessions++;
    }
    save();
}

export const resetStats = () => replaceStats(emptyStats());
