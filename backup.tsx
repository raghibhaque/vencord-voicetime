/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { ConfirmModal } from "@components/ConfirmModal";
import { Logger } from "@utils/Logger";
import { chooseFile, saveFile } from "@utils/web";
import { openModal, showToast } from "@webpack/common";

import { dayKey, formatDate, formatTime } from "./time";
import {
    type Call, CALL_STATES, type CallState, type Details, emptyDetails, getStats, type Place, replaceStats, sync, type VoiceStats
} from "./tracker";
import { requestUpload } from "./webPage";

const PLUGIN = "VoiceTime";
const logger = new Logger("VoiceTime");

function check(condition: unknown): asserts condition {
    if (!condition) throw new Error("Not a valid VoiceTime backup");
}

function parseObject(value: unknown) {
    check(typeof value === "object" && value !== null && !Array.isArray(value));
    return value as Record<string, unknown>;
}

function parseNumber(value: unknown) {
    check(typeof value === "number" && Number.isFinite(value) && value >= 0);
    return value;
}

function parseString(value: unknown) {
    check(typeof value === "string");
    return value;
}

function parseRecord<T>(value: unknown, parseEntry: (value: unknown, key: string) => T): Record<string, T> {
    return Object.fromEntries(Object.entries(parseObject(value)).map(([key, entry]) => [key, parseEntry(entry, key)]));
}

function parsePlace(value: unknown): Place {
    const { name, ms } = parseObject(value);
    return { name: parseString(name), ms: parseNumber(ms) };
}

function parseDays<T>(value: unknown, parseDay: (value: unknown) => T) {
    return parseRecord(value, (entry, day) => {
        check(/^\d{4}-\d{2}-\d{2}$/.test(day));
        return parseDay(entry);
    });
}

function parseCall(value: unknown): Call {
    const { channelId, start, end, ms, games } = parseObject(value);
    return {
        channelId: parseString(channelId),
        start: parseNumber(start),
        end: parseNumber(end),
        ms: parseNumber(ms),
        games: parseRecord(games, parseNumber)
    };
}

function parseCalls(value: unknown) {
    check(Array.isArray(value));
    return value.map(parseCall);
}

function parseDetails(value: unknown): Details {
    const { since, total, states } = parseObject(value);
    const parsedStates = parseObject(states);
    return {
        since: parseNumber(since),
        total: parseNumber(total),
        states: Object.fromEntries(CALL_STATES.map(state => [state, parseNumber(parsedStates[state])])) as Record<CallState, number>
    };
}

export function parseBackup(text: string): VoiceStats {
    let backup: unknown;
    try {
        backup = JSON.parse(text);
    } catch {
        check(false);
    }

    const { plugin, stats } = parseObject(backup);
    check(plugin === PLUGIN);
    const {
        trackingSince, total, sessions, longestSession, servers, channels, directCalls, days, calls, callsSince, hours, games, details
    } = parseObject(stats);
    check(Array.isArray(hours) && hours.length === 24);

    return {
        trackingSince: parseNumber(trackingSince),
        total: parseNumber(total),
        sessions: parseNumber(sessions),
        longestSession: parseNumber(longestSession),
        servers: parseRecord(servers, parsePlace),
        channels: parseRecord(channels, channel => ({
            ...parsePlace(channel),
            serverId: parseString(parseObject(channel).serverId)
        })),
        days: parseDays(days, parseNumber),
        hours: hours.map(parseNumber),
        // Older backups don't have these
        directCalls: directCalls === undefined ? {} : parseRecord(directCalls, parsePlace),
        calls: calls === undefined ? {} : parseDays(calls, parseCalls),
        callsSince: callsSince === undefined ? Date.now() : parseNumber(callsSince),
        games: games === undefined ? {} : parseRecord(games, parseNumber),
        details: details === undefined ? emptyDetails() : parseDetails(details)
    };
}

export const serializeStats = () => JSON.stringify({ plugin: PLUGIN, stats: getStats() }, null, 4);

export async function saveBackup() {
    sync();
    const text = serializeStats();
    const filename = `voicetime-backup-${dayKey(new Date())}.json`;

    try {
        if (IS_DISCORD_DESKTOP) {
            await DiscordNative.fileManager.saveWithDialog(new TextEncoder().encode(text), filename);
        } else {
            saveFile(new File([text], filename, { type: "application/json" }));
        }
    } catch (e) {
        logger.error("Failed to save backup", e);
        showToast({ text: "Couldn't save your voice time backup", variant: "critical" });
    }
}

async function openBackup() {
    if (!IS_DISCORD_DESKTOP) return (await chooseFile("application/json"))?.text();

    const [file] = await DiscordNative.fileManager.openFiles({
        filters: [{ name: "VoiceTime backup", extensions: ["json"] }]
    });
    return file && new TextDecoder().decode(file.data);
}

export async function restoreBackup() {
    try {
        const text = await openBackup();
        if (!text) return;

        const backup = parseBackup(text);
        const since = formatDate(new Date(backup.trackingSince), { day: "numeric", month: "short", year: "numeric" });
        openModal(props => (
            <ConfirmModal
                {...props}
                title="Restore this backup?"
                subtitle={`It has ${formatTime(backup.total, true)} since ${since}. It replaces the ${formatTime(getStats()?.total ?? 0, true)} you have now.`}
                confirmText="Restore"
                variant="critical"
                onConfirm={() => {
                    replaceStats(backup);
                    requestUpload();
                    showToast({ text: "Voice time restored", variant: "success" });
                }}
            />
        ));
    } catch (e) {
        logger.error("Failed to restore backup", e);
        showToast({ text: "That file isn't a VoiceTime backup", variant: "critical" });
    }
}
