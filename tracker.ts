/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import * as DataStore from "@api/DataStore";
import { Logger } from "@utils/Logger";
import { ChannelStore, GuildStore, SelectedChannelStore } from "@webpack/common";

const STORE_KEY = "VoiceTime_stats";
const SAVE_INTERVAL = 15_000;
// If this long passes between two updates, the PC was asleep, so the gap isn't counted
const MAX_GAP = 5 * 60_000;

export const DIRECT_CALLS = "@me";

export interface Place {
    name: string;
    ms: number;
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
    /** Keyed by local date, e.g. 2026-12-24 */
    days: Record<string, number>;
}

interface Session {
    channelId: string;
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

function emptyStats(): VoiceStats {
    return {
        trackingSince: Date.now(),
        total: 0,
        sessions: 0,
        longestSession: 0,
        servers: {},
        channels: {},
        days: {}
    };
}

export function dayKey(date: Date) {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function save() {
    if (!stats) return;
    DataStore.set(STORE_KEY, stats).catch(e => logger.error("Failed to save stats", e));
}

function countSession(stats: VoiceStats, session: Session) {
    const now = Date.now();
    const elapsed = now - session.countedUntil;
    session.countedUntil = now;
    if (elapsed <= 0 || elapsed > MAX_GAP) return;

    stats.total += elapsed;
    session.ms += elapsed;
    stats.longestSession = Math.max(stats.longestSession, session.ms);

    const day = dayKey(new Date(now));
    stats.days[day] = (stats.days[day] ?? 0) + elapsed;

    const channel = ChannelStore.getChannel(session.channelId);
    if (!channel) return;

    const serverId = channel.guild_id || DIRECT_CALLS;
    const server = stats.servers[serverId] ??= { name: "", ms: 0 };
    server.ms += elapsed;
    server.name = serverId === DIRECT_CALLS
        ? "Direct calls"
        : GuildStore.getGuild(serverId)?.name ?? (server.name || "Unknown server");

    if (serverId === DIRECT_CALLS) return;

    const voiceChannel = stats.channels[channel.id] ??= { name: "", ms: 0, serverId };
    voiceChannel.ms += elapsed;
    voiceChannel.name = channel.name;
}

/** Counts the time since the last call and picks up joining, leaving or switching channels */
export function sync() {
    if (!stats) return;
    if (session) countSession(stats, session);

    const channelId = SelectedChannelStore.getVoiceChannelId() ?? undefined;
    if (channelId === session?.channelId) return;

    if (!channelId) {
        session = null;
    } else if (session) {
        session.channelId = channelId;
    } else {
        session = { channelId, ms: 0, countedUntil: Date.now() };
        stats.sessions++;
    }
    save();
}

export async function startTracking() {
    running = true;

    let saved: VoiceStats | undefined;
    try {
        saved = await DataStore.get<VoiceStats>(STORE_KEY);
    } catch (e) {
        // Carrying on would overwrite the saved stats with empty ones
        logger.error("Failed to load stats, not tracking", e);
        return;
    }
    if (!running || stats) return;

    stats = { ...emptyStats(), ...saved };
    save();

    SelectedChannelStore.addChangeListener(sync);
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

    if (stats && session) countSession(stats, session);
    save();
    stats = null;
    session = null;
}

export function resetStats() {
    if (!stats) return;
    stats = emptyStats();
    if (session) {
        session.ms = 0;
        session.countedUntil = Date.now();
        stats.sessions = 1;
    }
    save();
}
