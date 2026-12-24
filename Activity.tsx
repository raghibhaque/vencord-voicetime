/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { useState } from "@webpack/common";
import type { ReactNode } from "react";

import { cl, Tile } from "./components";
import { type Day, getDays, getPeakHours, getStreaks, getWeekChange, sum } from "./summary";
import { formatDate, formatHour, formatTime } from "./time";
import type { VoiceStats } from "./tracker";

const CALENDAR_WEEKS = 17;
const HOUR = 3_600_000;

type SetHovered = (text: string | null) => void;

/** A chart with a title, where the right of the title shows whatever is hovered */
function Chart({ title, children }: { title: string; children: (setHovered: SetHovered) => ReactNode; }) {
    const [hovered, setHovered] = useState<string | null>(null);

    return (
        <div onMouseLeave={() => setHovered(null)}>
            <div className={cl("chart-header")}>
                <span className={cl("label")}>{title}</span>
                <span className={cl("hovered")}>{hovered}</span>
            </div>
            {children(setHovered)}
        </div>
    );
}

function describeDay({ date, ms, tracked }: Day) {
    const day = formatDate(date, { weekday: "short", day: "numeric", month: "short" });
    return `${day}: ${tracked || ms > 0 ? formatTime(ms) : "not tracked yet"}`;
}

function Bar({ ms, max, className, onHover }: { ms: number; max: number; className?: string; onHover(): void; }) {
    return (
        <div className={cl("bar-slot")} onMouseEnter={onHover}>
            {ms > 0 && <div className={cl("bar", className)} style={{ height: `max(3px, ${ms / max * 100}%)` }} />}
        </div>
    );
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
                    <div className={cl("value")}>{formatTime(sum(days.map(d => d.ms)))}</div>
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
    // Weeks start on Monday, and the last column is this week so far
    const daysIntoWeek = (new Date().getDay() + 6) % 7;
    const days = getDays(stats, (CALENDAR_WEEKS - 1) * 7 + daysIntoWeek);
    const weeks = Array.from({ length: CALENDAR_WEEKS }, (_, i) => days.slice(i * 7, i * 7 + 7));
    const activeDays = days.filter(d => d.ms > 0).length;

    return (
        <Chart title={`Last ${CALENDAR_WEEKS} weeks`}>
            {setHovered => (
                <>
                    <div
                        className={cl("calendar")}
                        role="img"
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
                                    {week.map(day => (
                                        <div
                                            key={day.date.getTime()}
                                            className={cl("day", `level-${getLevel(day.ms)}`, { untracked: !day.tracked && day.ms === 0 })}
                                            onMouseEnter={() => setHovered(describeDay(day))}
                                        />
                                    ))}
                                </div>
                            );
                        })}
                    </div>
                    <div className={cl("legend")} aria-hidden>
                        Less
                        {[0, 1, 2, 3, 4].map(level => <div key={level} className={cl("day", `level-${level}`)} />)}
                        More
                    </div>
                </>
            )}
        </Chart>
    );
}

function HoursChart({ hours }: { hours: number[]; }) {
    const max = Math.max(...hours);
    const peak = getPeakHours(hours);
    const isPeak = (hour: number) => peak !== null && (hour - peak.start + 24) % 24 < peak.length;

    let summary = "Join a voice channel to start filling this in";
    if (peak) {
        summary = peak.length >= 12
            ? "Spread across the day"
            : `Mostly ${formatHour(peak.start)} to ${formatHour((peak.start + peak.length) % 24)}`;
    }

    const describeHour = (hour: number) => `${formatHour(hour)} to ${formatHour((hour + 1) % 24)}: ${formatTime(hours[hour])}`;

    return (
        <Chart title="Time of day">
            {setHovered => (
                <>
                    <div className={cl("value")}>{summary}</div>
                    <div className={cl("bars", "hours")} role="img" aria-label={summary}>
                        {hours.map((ms, hour) => (
                            <Bar
                                key={hour}
                                ms={ms}
                                max={max}
                                className={isPeak(hour) ? undefined : "off-peak"}
                                onHover={() => setHovered(describeHour(hour))}
                            />
                        ))}
                    </div>
                    <div className={cl("hours-axis")} aria-hidden>
                        {[0, 6, 12, 18].map(hour => <span key={hour}>{formatHour(hour)}</span>)}
                    </div>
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
            <HoursChart hours={stats.hours} />
        </>
    );
}
