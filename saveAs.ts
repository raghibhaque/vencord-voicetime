/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Logger } from "@utils/Logger";
import { saveFile } from "@utils/web";
import { showToast } from "@webpack/common";

const logger = new Logger("VoiceTime");

/** Asks where to save a file, and says so if it couldn't be saved */
export async function saveAs(file: File, errorText: string) {
    if (!IS_DISCORD_DESKTOP) return saveFile(file);

    try {
        await DiscordNative.fileManager.saveWithDialog(new Uint8Array(await file.arrayBuffer()), file.name);
    } catch (e) {
        // Discord treats pressing Cancel as an error: "Save dialog was canceled by user"
        if (/cancell?ed/i.test(String(e))) return;

        logger.error("Failed to save file", e);
        showToast({ text: errorText, variant: "critical" });
    }
}
