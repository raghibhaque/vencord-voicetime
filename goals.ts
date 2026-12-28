/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { showNotification } from "@api/Notifications";

import { settings } from "./settings";
import { getDays, getDaysIntoWeek, sum } from "./summary";
import { formatDate, formatInDays, formatTime } from "./time";
import type { VoiceStats } from "./tracker";

const HOUR = 3_600_000;

/** The goals that are switched on, with your progress */
export function getGoals(stats: VoiceStats) {
    const week = getDays(stats, getDaysIntoWeek()).map(d => d.ms);
    const { dailyLimit, weeklyTarget } = settings.store;

    return [
        {
            label: "Daily limit",
            ms: week[week.length - 1],
            goal: dailyLimit * HOUR,
            title: "You've hit your daily limit",
            when: "today"
        },
        {
            label: "Weekly target",
            ms: sum(week),
            goal: weeklyTarget * HOUR,
            title: "You've hit your weekly target",
            when: "this week"
        }
    ].filter(({ goal }) => goal > 0);
}

/** Sends a notification if the time that was just counted took you past a goal */
export function checkGoals(stats: VoiceStats, justCounted: number) {
    for (const { ms, goal, title, when } of getGoals(stats)) {
        if (ms >= goal && ms - justCounted < goal) {
            showNotification({ title, body: `You've spent ${formatTime(goal, true)} in voice ${when}.` });
        }
    }
}

/** Sends a notification at 24, 50 and 100 hours, then every 100 after that */
export function checkMilestones({ total, trackingSince }: VoiceStats, justCounted: number) {
    if (!settings.store.milestones) return;

    const lastHundred = Math.floor(total / HOUR / 100) * 100;
    const milestone = [24, 50, lastHundred].find(hours => total >= hours * HOUR && total - justCounted < hours * HOUR);
    if (!milestone) return;

    const since = formatDate(new Date(trackingSince), { day: "numeric", month: "short", year: "numeric" });
    showNotification({
        title: `You've reached ${milestone} hours in voice`,
        body: `That's ${formatInDays(milestone * HOUR)} since ${since}.`
    });
}
