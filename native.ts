/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { app, type IpcMainInvokeEvent } from "electron";
import { mkdir, readdir, readFile, rename, rm, writeFile } from "fs/promises";
import { join } from "path";

const BACKUPS_TO_KEEP = 30;
const BACKUP_NAME = /^voicetime-\d{4}-\d{2}-\d{2}\.json$/;

// OneDrive also keeps a copy off this PC, so use it if there is one
const getFolder = () => join(process.env.OneDrive || app.getPath("documents"), "VoiceTime backups");

/** Newest first */
async function listBackups() {
    const files = await readdir(getFolder());
    return files.filter(name => BACKUP_NAME.test(name)).sort().reverse();
}

/** There's one backup per day, which gets replaced as the day goes on */
export async function writeBackup(_: IpcMainInvokeEvent, day: string, text: string) {
    const name = `voicetime-${day}.json`;
    if (!BACKUP_NAME.test(name)) throw new Error(`Invalid day: ${day}`);

    const folder = getFolder();
    const path = join(folder, name);
    await mkdir(folder, { recursive: true });
    // Renaming a finished file means a crash can't leave half a backup behind
    await writeFile(path + ".tmp", text);
    await rename(path + ".tmp", path);

    for (const oldBackup of (await listBackups()).slice(BACKUPS_TO_KEEP)) {
        await rm(join(folder, oldBackup));
    }
}

/** The latest few backups, newest first, in case one is damaged */
export async function readBackups(_: IpcMainInvokeEvent) {
    try {
        const names = (await listBackups()).slice(0, 5);
        return await Promise.all(names.map(name => readFile(join(getFolder(), name), "utf8")));
    } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
        throw e;
    }
}
