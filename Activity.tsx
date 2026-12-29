/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { useState } from "@webpack/common";

import { Bar, Chart } from "./charts";
import { cl, Tile, Time } from "./components";
import { DayCalls } from "./DayCalls";
import { type Day, getDays, getDaysIntoWeek, getStreaks, getWeekChange, sum } from "./summary";
import { dayKey, formatDate, formatTime } from "./time";
import type { VoiceStats } from "./tracker";

const CALENDAR_WEEKS = 17;
const HOUR = 3_600_000;

function describeDay({ date, ms, tracked }: Day) {
    const day = formatDate(date, { weekday: "short", day: "numeric", month: "short" });
    return `${day}: ${tracked || ms > 0 ? formatTime(ms) : "not tracked yet"}`;
}

function WeekChart({ stats }: { stats: VoiceStats; }) {
    const days = getDays(stats, 6);
    const max = Math.max(...days.map(d => d.ms));
    const change = getWeekChange(stats);

    let comparison = "After 2 weeks, this compares with the week before";
    if (change !== null) {
        comparison = Math.abs(change) < 60_000
            ? "Same as the week before"
            : `${formatTime(Math.abs(change))} ${change > 0 ? "more" : "less"} than the week before`;
    }

    return (
        <Chart title="Last 7 days">
            {setHovered => (
                <>
                    <div className={cl("value")}><Time ms={sum(days.map(d => d.ms))} /></div>
                    <div className={cl("muted")}>{comparison}</div>
                    <div className={cl("bars", "week")} role="img" aria-label={days.map(describeDay).join(", ")}>
                        {days.map(day => (
                            <Bar key={day.date.getTime()} ms={day.ms} max={max} onHover={() => setHovered(describeDay(day))} />
                        ))}
                    </div>
                    <div className={cl("week-axis")} aria-hidden>
                        {days.map((day, i) => (
                            <span key={day.date.getTime()} className={cl({ today: i === 6 })}>
                                {formatDate(day.date, { weekday: "short" })}
                            </span>
                        ))}
                    </div>
                </>
            )}
        </Chart>
    );
}

function getLevel(ms: number) {
    if (ms === 0) return 0;
    if (ms < HOUR) return 1;
    if (ms < 2 * HOUR) return 2;
    if (ms < 4 * HOUR) return 3;
    return 4;
}

function Calendar({ stats }: { stats: VoiceStats; }) {
    // The last column is this week so far
    const days = getDays(stats, (CALENDAR_WEEKS - 1) * 7 + getDaysIntoWeek());
    const weeks = Array.from({ length: CALENDAR_WEEKS }, (_, i) => days.slice(i * 7, i * 7 + 7));
    const activeDays = days.filter(d => d.ms > 0).length;

    const [selected, setSelected] = useState<string | null>(null);
    const selectedDay = days.find(({ date }) => dayKey(date) === selected);

    return (
        <Chart title={`Last ${CALENDAR_WEEKS} weeks`}>
            {setHovered => (
                <>
                    <div
                        className={cl("calendar")}
                        role="group"
                        aria-label={`In voice on ${activeDays} of the last ${days.length} days`}
                    >
                        <div className={cl("weekdays")}>
                            <span>Mon</span>
                            <span>Wed</span>
                            <span>Fri</span>
                            <span>Sun</span>
                        </div>
                        {weeks.map((week, i) => {
                            const firstOfMonth = week.find(({ date }) => date.getDate() === 1);
                            return (
                                <div key={i} className={cl("calendar-week")}>
                                    <span className={cl("month")}>
                                        {firstOfMonth && formatDate(firstOfMonth.date, { month: "short" })}
                                    </span>
                                    {week.map(day => {
                                        const key = dayKey(day.date);
                                        const props = {
                                            className: cl("day", `level-${getLevel(day.ms)}`, {
                                                untracked: !day.tracked && day.ms === 0,
                                                "selected-day": key === selected
                                            }),
                                            onMouseEnter: () => setHovered(describeDay(day))
                                        };
                                        return day.ms > 0
                                            ? (
                                                <button
                                                    key={key}
                                                    {...props}
                                                    aria-label={describeDay(day)}
                                                    aria-expanded={key === selected}
                                                    onClick={() => setSelected(key === selected ? null : key)}
                                                />
                                            )
                                            : <div key={key} {...props} />;
                                    })}
                                </div>
                            );
                        })}
                    </div>
                    <div className={cl("legend")} aria-hidden>
                        Less
                        {[0, 1, 2, 3, 4].map(level => <div key={level} className={cl("day", `level-${level}`)} />)}
                        More
                    </div>
                    {selectedDay && <DayCalls key={selected} stats={stats} day={selectedDay} />}
                </>
            )}
        </Chart>
    );
}

const formatDays = (days: number) => `${days} ${days === 1 ? "day" : "days"}`;

export function Activity({ stats }: { stats: VoiceStats; }) {
    const { current, longest } = getStreaks(stats);

    return (
        <>
            <WeekChart stats={stats} />
            <Calendar stats={stats} />
            <div className={cl("tiles")}>
                <Tile label="Current streak" value={formatDays(current)} />
                <Tile label="Longest streak" value={formatDays(longest)} />
            </div>
        </>
    );
}
