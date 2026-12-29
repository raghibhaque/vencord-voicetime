/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { addDays, dayKey, daysBetween } from "./time";
import type { Place, VoiceStats } from "./tracker";

export interface Day {
    date: Date;
    ms: number;
    /** False for days before tracking started */
    tracked: boolean;
}

/** Every day in a range, oldest first, where 0 days ago is today */
export function getDays(stats: VoiceStats, firstDaysAgo: number, lastDaysAgo = 0): Day[] {
    const today = new Date();
    const trackedFor = daysBetween(new Date(stats.trackingSince), today);

    return Array.from({ length: firstDaysAgo - lastDaysAgo + 1 }, (_, i) => {
        const daysAgo = firstDaysAgo - i;
        const date = addDays(today, -daysAgo);
        return { date, ms: stats.days[dayKey(date)] ?? 0, tracked: daysAgo <= trackedFor };
    });
}

export const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

export function getTop<T extends Place>(places: Record<string, T>, count = Infinity) {
    return Object.entries(places)
        .sort(([, a], [, b]) => b.ms - a.ms)
        .slice(0, count);
}

export const getTopGames = (games: Record<string, number>, hiddenGames: string[]) => Object.entries(games)
    .filter(([name]) => !hiddenGames.includes(name))
    .map(([name, ms]) => ({ name, ms }))
    .sort((a, b) => b.ms - a.ms);

export function getDailyAverage(stats: VoiceStats) {
    return stats.total / (Math.max(0, daysBetween(new Date(stats.trackingSince), new Date())) + 1);
}

/** Milliseconds more or less than the 7 days before, or null until those were all tracked */
export function getWeekChange(stats: VoiceStats) {
    const previous = getDays(stats, 13, 7);
    if (!previous[0].tracked) return null;
    return sum(getDays(stats, 6).map(d => d.ms)) - sum(previous.map(d => d.ms));
}

/** Weeks start on Monday, like in the calendar */
export const getDaysIntoWeek = (date = new Date()) => (date.getDay() + 6) % 7;

export function getStreaks({ days }: VoiceStats) {
    const active = Object.keys(days).filter(day => days[day] > 0).sort();

    let longest = 0;
    let run = 0;
    active.forEach((day, i) => {
        const [year, month, date] = day.split("-").map(Number);
        const dayBefore = dayKey(new Date(year, month - 1, date - 1));
        run = active[i - 1] === dayBefore ? run + 1 : 1;
        longest = Math.max(longest, run);
    });

    // Today only breaks a streak once it's over
    const today = new Date();
    const isActive = (daysAgo: number) => days[dayKey(addDays(today, -daysAgo))] > 0;
    const start = isActive(0) ? 0 : 1;
    let end = start;
    while (isActive(end)) end++;

    return { current: end - start, longest };
}

/** The shortest run of hours that holds at least half of the time, which can go past midnight */
export function getPeakHours(hours: number[]) {
    const half = sum(hours) / 2;
    if (half === 0) return null;

    for (let length = 1; length < 24; length++) {
        const totals = hours.map((_, start) => sum(Array.from({ length }, (_, i) => hours[(start + i) % 24])));
        const best = Math.max(...totals);
        if (best >= half) return { start: totals.indexOf(best), length };
    }
    return { start: 0, length: 24 };
}
