/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { showNotification } from "@api/Notifications";
import { Logger } from "@utils/Logger";
import type { PluginNative } from "@utils/types";

import { parseBackup, serializeStats } from "./backup";
import { dayKey, formatTime } from "./time";
import { getStats, sync, type VoiceStats } from "./tracker";

const BACKUP_INTERVAL = 60 * 60_000;

// Missing in browsers, and on desktop until Discord has been fully restarted after an update
const Native = VencordNative.pluginHelpers.VoiceTime as PluginNative<typeof import("./native")> | undefined;
const logger = new Logger("VoiceTime");

let interval: NodeJS.Timeout | undefined;
let savedAt: number | undefined;
let failed = false;

export function getAutoBackupText() {
    if (!Native) return IS_DISCORD_DESKTOP ? "Fully restart Discord to turn on automatic backups" : null;
    if (failed) return "The last automatic backup failed. It'll try again within an hour.";
    return savedAt ? `Backed up automatically ${formatTime(Date.now() - savedAt)} ago` : null;
}

async function backUp() {
    sync();
    // Right after a reset, an empty backup would replace today's good one
    if (!Native || !getStats()?.total) return;

    try {
        await Native.writeBackup(dayKey(new Date()), serializeStats());
        savedAt = Date.now();
        failed = false;
    } catch (e) {
        logger.error("Automatic backup failed", e);
        failed = true;
    }
}

/** For when your stats are gone, like after reinstalling Discord */
export async function loadLatestBackup(): Promise<VoiceStats | undefined> {
    let backups: string[] = [];
    try {
        backups = await Native?.readBackups() ?? [];
    } catch (e) {
        logger.error("Failed to read automatic backups", e);
    }

    for (const text of backups) {
        try {
            const stats = parseBackup(text);
            showNotification({
                title: "Voice time restored",
                body: `Your stats were missing, so your latest backup was loaded. It has ${formatTime(stats.total, true)}.`
            });
            return stats;
        } catch (e) {
            logger.error("Skipping a damaged backup", e);
        }
    }
}

export function startAutoBackup() {
    interval = setInterval(backUp, BACKUP_INTERVAL);
    backUp();
}

export function stopAutoBackup() {
    clearInterval(interval);
}
