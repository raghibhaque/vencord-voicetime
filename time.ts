/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** Local date, e.g. 2026-12-24 */
export function dayKey(date: Date) {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Local month, e.g. 2026-12 */
export const monthKey = (date: Date) => dayKey(date).slice(0, 7);

export function addDays(date: Date, days: number) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** Whole days from one local date to another, ignoring the time of day */
export function daysBetween(from: Date, to: Date) {
    return Math.round((addDays(to, 0).getTime() - addDays(from, 0).getTime()) / DAY);
}

const formatUnit = (amount: number, name: string, long: boolean) =>
    long ? `${amount} ${name}${amount === 1 ? "" : "s"}` : `${amount}${name[0]}`;

/** 30h 5m, or 30 hours 5 minutes if long */
export function formatTime(ms: number, long = false) {
    if (ms < MINUTE) return formatUnit(Math.floor(ms / 1000), "second", long);

    const hours = Math.floor(ms / HOUR);
    const minutes = Math.floor(ms % HOUR / MINUTE);
    return [
        hours > 0 && formatUnit(hours, "hour", long),
        minutes > 0 && formatUnit(minutes, "minute", long)
    ].filter(Boolean).join(" ");
}

/** 1 day 6 hours 5 minutes, or 0.25 days if it's under a day. Null if it's too short to matter */
export function formatInDays(ms: number) {
    const days = Math.floor(ms / DAY);
    if (days > 0) {
        const rest = ms % DAY;
        return formatUnit(days, "day", true) + (rest >= MINUTE ? ` ${formatTime(rest, true)}` : "");
    }

    const hundredths = Math.floor(ms / DAY * 100);
    return hundredths > 0 ? `${hundredths / 100} days` : null;
}

/** 4:05, or 1:04:05 from an hour up */
export function formatClock(ms: number) {
    const seconds = Math.floor(ms / 1000);
    const pad = (n: number) => String(n).padStart(2, "0");
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor(seconds / 60) % 60;
    return hours > 0
        ? `${hours}:${pad(minutes)}:${pad(seconds % 60)}`
        : `${minutes}:${pad(seconds % 60)}`;
}

/** 12am, 1am ... 11pm */
export const formatHour = (hour: number) => `${hour % 12 || 12}${hour < 12 ? "am" : "pm"}`;

/** 9:40 pm or 21:40, whichever your computer uses */
export const formatClockTime = (ms: number) => new Date(ms).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

export const formatDate = (date: Date, options: Intl.DateTimeFormatOptions) => date.toLocaleDateString(undefined, options);
