/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { type Day, getTopGames, sum } from "./summary";
import { addDays, dayKey, monthKey } from "./time";
import { DIRECT_CALLS, type Place, type VoiceStats } from "./tracker";

export interface RecapPlace extends Place {
    /** Server or channel id */
    id: string;
}

export interface Recap {
    /** The first of the month */
    month: Date;
    isOver: boolean;
    total: number;
    days: Day[];
    busiestDay: Day;
    topServer?: RecapPlace;
    /** A person, or a group chat */
    topCall?: RecapPlace;
    topGame?: Place;
}

/** The first of every month since you started tracking, oldest first */
export function getMonths({ trackingSince }: VoiceStats) {
    const months: Date[] = [];
    const now = new Date();
    for (let date = new Date(trackingSince); monthKey(date) <= monthKey(now); date = addMonths(date, 1)) {
        months.push(addMonths(date, 0));
    }
    return months;
}

export const addMonths = (date: Date, months: number) => new Date(date.getFullYear(), date.getMonth() + months);

/** Time in each server, DM, group chat and game during one month */
function getMonthTotals(stats: VoiceStats, month: string) {
    const servers: Record<string, number> = {};
    const directCalls: Record<string, number> = {};
    const games: Record<string, number> = {};
    const add = (totals: Record<string, number>, key: string, ms: number) => totals[key] = (totals[key] ?? 0) + ms;

    // Calls weren't saved at first. If that began in the same month as tracking, everything from before it was in that month
    // too, so start from the overall totals and take away the other months
    const isFirstMonth = month === monthKey(new Date(stats.trackingSince)) && month === monthKey(new Date(stats.callsSince));
    if (isFirstMonth) {
        for (const [id, { ms }] of Object.entries(stats.servers)) add(servers, id, ms);
        for (const [id, { ms }] of Object.entries(stats.directCalls)) add(directCalls, id, ms);
        for (const [name, ms] of Object.entries(stats.games)) add(games, name, ms);
    }

    for (const [day, calls] of Object.entries(stats.calls)) {
        if (day.startsWith(month) === isFirstMonth) continue;

        const sign = isFirstMonth ? -1 : 1;
        for (const call of calls) {
            const channel = stats.channels[call.channelId];
            if (channel) add(servers, channel.serverId, sign * call.ms);
            else add(directCalls, call.channelId, sign * call.ms);
            for (const [name, ms] of Object.entries(call.games)) add(games, name, sign * ms);
        }
    }
    return { servers, directCalls, games };
}

function getTopPlace(totals: Record<string, number>, places: Record<string, Place>): RecapPlace | undefined {
    const [top] = Object.entries(totals)
        .filter(([id, ms]) => ms > 0 && id in places)
        .sort(([, a], [, b]) => b - a);
    return top && { id: top[0], name: places[top[0]].name, ms: top[1] };
}

export function getRecap(stats: VoiceStats, month: Date, hiddenGames: string[]): Recap {
    const nextMonth = addMonths(month, 1);
    const days: Day[] = [];
    for (let date = month; date < nextMonth; date = addDays(date, 1)) {
        days.push({ date, ms: stats.days[dayKey(date)] ?? 0, tracked: addDays(date, 1).getTime() > stats.trackingSince && date <= new Date() });
    }

    const { servers, directCalls, games } = getMonthTotals(stats, monthKey(month));
    const { [DIRECT_CALLS]: _, ...onlyServers } = servers;

    return {
        month,
        isOver: nextMonth <= new Date(),
        total: sum(days.map(day => day.ms)),
        days,
        busiestDay: days.reduce((busiest, day) => day.ms > busiest.ms ? day : busiest),
        topServer: getTopPlace(onlyServers, stats.servers),
        topCall: getTopPlace(directCalls, stats.directCalls),
        topGame: getTopGames(games, hiddenGames).find(game => game.ms > 0)
    };
}
