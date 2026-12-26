/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { showNotification } from "@api/Notifications";
import { definePluginSettings } from "@api/Settings";
import { OptionType } from "@utils/types";

import { getDays, getDaysIntoWeek, sum } from "./summary";
import { formatTime } from "./time";
import type { VoiceStats } from "./tracker";

const HOUR = 3_600_000;

// Hidden because Vencord's number inputs can't take half hours. GoalsModal.tsx edits these instead
export const settings = definePluginSettings({
    dailyLimit: {
        type: OptionType.NUMBER,
        description: "Daily limit in hours, or 0 for none",
        default: 0,
        hidden: true
    },
    weeklyTarget: {
        type: OptionType.NUMBER,
        description: "Weekly target in hours, or 0 for none",
        default: 0,
        hidden: true
    }
});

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
