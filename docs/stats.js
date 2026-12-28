// The same maths as summary.ts and time.ts in the plugin

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Local date, e.g. 2026-12-24 */
export function dayKey(date) {
    const pad = n => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const addDays = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

export const daysBetween = (from, to) => Math.round((addDays(to, 0) - addDays(from, 0)) / DAY);

const formatUnit = (amount, name, long) => long ? `${amount} ${name}${amount === 1 ? "" : "s"}` : `${amount}${name[0]}`;

/** 30h 5m, or 30 hours 5 minutes if long */
export function formatTime(ms, long = false) {
    if (ms < MINUTE) return formatUnit(Math.floor(ms / 1000), "second", long);

    const hours = Math.floor(ms / HOUR);
    const minutes = Math.floor(ms % HOUR / MINUTE);
    return [
        hours > 0 && formatUnit(hours, "hour", long),
        minutes > 0 && formatUnit(minutes, "minute", long)
    ].filter(Boolean).join(" ");
}

/** 1 day 6 hours 5 minutes, or 0.25 days if it's under a day. Null if it's too short to matter */
export function formatInDays(ms) {
    const days = Math.floor(ms / DAY);
    if (days > 0) {
        const rest = ms % DAY;
        return formatUnit(days, "day", true) + (rest >= MINUTE ? ` ${formatTime(rest, true)}` : "");
    }

    const hundredths = Math.floor(ms / DAY * 100);
    return hundredths > 0 ? `${hundredths / 100} days` : null;
}

export const formatHour = hour => `${hour % 12 || 12}${hour < 12 ? "am" : "pm"}`;

export const sum = values => values.reduce((total, value) => total + value, 0);

/** Every day in a range, oldest first, where 0 days ago is today */
export function getDays(stats, firstDaysAgo, lastDaysAgo = 0) {
    const today = new Date();
    const trackedFor = daysBetween(new Date(stats.trackingSince), today);

    return Array.from({ length: firstDaysAgo - lastDaysAgo + 1 }, (_, i) => {
        const daysAgo = firstDaysAgo - i;
        const date = addDays(today, -daysAgo);
        return { date, ms: stats.days[dayKey(date)] ?? 0, tracked: daysAgo <= trackedFor };
    });
}

export function getDailyAverage(stats) {
    return stats.total / (Math.max(0, daysBetween(new Date(stats.trackingSince), new Date())) + 1);
}

/** Milliseconds more or less than the 7 days before, or null until those were all tracked */
export function getWeekChange(stats) {
    const previous = getDays(stats, 13, 7);
    if (!previous[0].tracked) return null;
    return sum(getDays(stats, 6).map(d => d.ms)) - sum(previous.map(d => d.ms));
}

export function getStreaks({ days }) {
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
    const isActive = daysAgo => days[dayKey(addDays(today, -daysAgo))] > 0;
    const start = isActive(0) ? 0 : 1;
    let end = start;
    while (isActive(end)) end++;

    return { current: end - start, longest };
}

/** The shortest run of hours that holds at least half of the time, which can go past midnight */
export function getPeakHours(hours) {
    const half = sum(hours) / 2;
    if (half === 0) return null;

    for (let length = 1; length < 24; length++) {
        const totals = hours.map((_, start) => sum(Array.from({ length }, (_, i) => hours[(start + i) % 24])));
        const best = Math.max(...totals);
        if (best >= half) return { start: totals.indexOf(best), length };
    }
    return { start: 0, length: 24 };
}

export const CALL_STATES = ["muted", "deafened", "streaming", "camera", "alone"];

/** Checks everything that comes from a link, since anyone can make one */
export function parseStats(text) {
    const check = condition => {
        if (!condition) throw new Error("Not VoiceTime stats");
    };
    const number = value => {
        check(Number.isFinite(value) && value >= 0);
        return value;
    };
    const string = value => {
        check(typeof value === "string");
        return value;
    };
    const list = (value, max, parse) => {
        check(Array.isArray(value) && value.length <= max);
        return value.map(parse);
    };

    const stats = JSON.parse(text);
    check(stats?.version === 1 && stats.days && typeof stats.days === "object");

    // Older versions of the plugin don't send details or games
    const { details, games = [] } = stats;

    return {
        updatedAt: number(stats.updatedAt),
        trackingSince: number(stats.trackingSince),
        total: number(stats.total),
        sessions: number(stats.sessions),
        longestSession: number(stats.longestSession),
        days: Object.fromEntries(Object.entries(stats.days).map(([day, ms]) => {
            check(/^\d{4}-\d{2}-\d{2}$/.test(day));
            return [day, number(ms)];
        })),
        hours: (check(stats.hours?.length === 24), list(stats.hours, 24, number)),
        servers: list(stats.servers, 5, ({ name, ms }) => ({ name: string(name), ms: number(ms) })),
        channels: list(stats.channels, 3, ({ name, ms, server }) => ({ name: string(name), ms: number(ms), server: string(server) })),
        games: list(games, 5, ({ name, ms }) => ({ name: string(name), ms: number(ms) })),
        details: details && {
            since: number(details.since),
            total: number(details.total),
            states: Object.fromEntries(CALL_STATES.map(state => [state, number(details.states[state])]))
        }
    };
}
