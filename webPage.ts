/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import * as DataStore from "@api/DataStore";
import { Logger } from "@utils/Logger";
import { SelectedChannelStore } from "@webpack/common";

import { settings } from "./settings";
import { getTop, getTopGames } from "./summary";
import { getSession, getStats, sync } from "./tracker";

// Kept out of the plugin settings, because those can be exported or synced to the cloud and this has a token in it
const STORE_KEY = "VoiceTime_webPage";
const PAGE_URL = "https://raghibhaque.github.io/vencord-voicetime/";
const GISTS_URL = "https://api.github.com/gists";
const FILE_NAME = "voicetime.json";

const UPLOAD_INTERVAL = 10 * 60_000;
const MIN_UPLOAD_GAP = 60_000;

export const NEW_TOKEN_URL = "https://github.com/settings/personal-access-tokens/new?" + new URLSearchParams({
    name: "VoiceTime",
    description: "Lets the VoiceTime plugin update its web page",
    expires_in: "366",
    gists: "write"
});

interface WebPage {
    token: string;
    gistId: string;
    showNames: boolean;
}

interface UploadStatus {
    uploadedAt?: number;
    error?: string;
    needsToken?: boolean;
}

/** An error with a message that's fine to show as is */
export class UploadError extends Error {
    constructor(message: string, public status?: number) {
        super(message);
    }
}

const logger = new Logger("VoiceTime");

let page: WebPage | null = null;
let status: UploadStatus = {};
let lastUpload = 0;
let wasInCall = false;
let uploadTimer: NodeJS.Timeout | undefined;
let interval: NodeJS.Timeout | undefined;

export const getWebPage = () => page && { url: PAGE_URL + "#" + page.gistId, showNames: page.showNames };
export const getUploadStatus = () => status;

async function callGitHub(token: string, method: string, path = "", body?: object) {
    let res: Response;
    try {
        res = await fetch(GISTS_URL + path, {
            method,
            headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}` },
            body: body && JSON.stringify(body)
        });
    } catch {
        throw new UploadError("Couldn't reach GitHub. Check your connection.");
    }
    if (res.ok) return res;

    const messages: Record<number, string> = {
        401: "GitHub says this token is wrong or has expired.",
        403: "GitHub refused this token. It needs permission to write gists.",
        404: "The page's data isn't on GitHub any more. Turn the page off and on again to make a new one."
    };
    throw new UploadError(messages[res.status] ?? `GitHub returned an error (${res.status}). Try again later.`, res.status);
}

/** What the web page gets. Server, channel and game names are only in here if they're switched on */
export function getUpload(showNames: boolean) {
    sync();
    const stats = getStats();
    if (!stats) throw new UploadError("VoiceTime isn't tracking right now.");

    const { trackingSince, total, sessions, longestSession, days, hours, details, servers, channels, games } = stats;
    return {
        version: 1,
        updatedAt: Date.now(),
        trackingSince,
        total,
        sessions,
        longestSession,
        days,
        hours,
        details,
        servers: showNames ? getTop(servers, 5).map(([, { name, ms }]) => ({ name, ms })) : [],
        channels: showNames
            ? getTop(channels, 3).map(([, { name, ms, serverId }]) => ({ name, ms, server: servers[serverId]?.name ?? "" }))
            : [],
        games: showNames ? getTopGames(games, settings.store.hiddenGames).slice(0, 5) : []
    };
}

const getFiles = (showNames: boolean) => ({ [FILE_NAME]: { content: JSON.stringify(getUpload(showNames)) } });

async function createGist(token: string, showNames: boolean) {
    const res = await callGitHub(token, "POST", "", {
        description: "VoiceTime stats",
        public: false,
        files: getFiles(showNames)
    });
    lastUpload = Date.now();
    status = { uploadedAt: lastUpload };
    return (await res.json()).id as string;
}

async function deleteGist({ token, gistId }: WebPage) {
    try {
        await callGitHub(token, "DELETE", `/${gistId}`);
    } catch (e) {
        // Already gone is fine
        if (!(e instanceof UploadError && e.status === 404)) throw e;
    }
}

async function setPage(newPage: WebPage | null) {
    page = newPage;
    if (newPage) await DataStore.set(STORE_KEY, newPage);
    else await DataStore.del(STORE_KEY);
}

async function upload() {
    const current = page;
    if (!current) return;
    lastUpload = Date.now();
    try {
        await callGitHub(current.token, "PATCH", `/${current.gistId}`, { files: getFiles(current.showNames) });
        if (page === current) status = { uploadedAt: Date.now() };
    } catch (e) {
        // The page was changed or turned off in the meantime
        if (page !== current) return;
        logger.error("Failed to update web page", e);
        status = {
            ...status,
            error: e instanceof UploadError ? e.message : "Something went wrong while updating the page.",
            needsToken: e instanceof UploadError && (e.status === 401 || e.status === 403)
        };
    }
}

/** Uploads soon, but never more than once a minute */
export function requestUpload() {
    if (!page || uploadTimer) return;
    uploadTimer = setTimeout(() => {
        uploadTimer = undefined;
        upload();
    }, Math.max(0, lastUpload + MIN_UPLOAD_GAP - Date.now()));
}

export async function turnOnWebPage(token: string) {
    const gistId = await createGist(token, false);
    await setPage({ token, gistId, showNames: false });
}

/** Also deletes the uploaded stats from GitHub */
export async function turnOffWebPage() {
    if (!page) return;
    await deleteGist(page);
    await setPage(null);
    status = {};
}

export async function replaceToken(token: string) {
    if (!page) return;
    await callGitHub(token, "PATCH", `/${page.gistId}`, { files: getFiles(page.showNames) });
    await setPage({ ...page, token });
    status = { uploadedAt: Date.now() };
}

export async function setShowNames(showNames: boolean) {
    if (!page) return;
    if (showNames) {
        await callGitHub(page.token, "PATCH", `/${page.gistId}`, { files: getFiles(true) });
        await setPage({ ...page, showNames });
        status = { uploadedAt: Date.now() };
        return;
    }

    // GitHub keeps every version of a gist, so only a new one really gets rid of the names
    const oldPage = page;
    await setPage({ ...oldPage, showNames, gistId: await createGist(oldPage.token, false) });
    try {
        await deleteGist(oldPage);
    } catch (e) {
        logger.error("Failed to delete the old gist", e);
        throw new UploadError("Your new link hides the names, but the old one still works. Delete the older \"VoiceTime stats\" gist at gist.github.com.");
    }
}

function onChannelChange() {
    const isInCall = !!SelectedChannelStore.getVoiceChannelId();
    if (wasInCall && !isInCall) requestUpload();
    wasInCall = isInCall;
}

export async function startWebPage() {
    const saved = await DataStore.get<WebPage>(STORE_KEY);
    // Tracking isn't running if the plugin was stopped or its stats didn't load
    if (!getStats()) return;

    page = saved ?? null;
    SelectedChannelStore.addChangeListener(onChannelChange);
    interval = setInterval(() => getSession() && requestUpload(), UPLOAD_INTERVAL);
    requestUpload();
}

export function stopWebPage() {
    SelectedChannelStore.removeChangeListener(onChannelChange);
    clearInterval(interval);
    clearTimeout(uploadTimer);
    uploadTimer = undefined;
    page = null;
    status = {};
    wasInCall = false;
}
