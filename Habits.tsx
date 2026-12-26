/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Bar, Chart } from "./charts";
import { cl, Meter } from "./components";
import { getPeakHours, getTopGames } from "./summary";
import { formatDate, formatHour, formatTime } from "./time";
import { CALL_STATES, type CallState, type Details, type VoiceStats } from "./tracker";

const STATE_LABELS: Record<CallState, string> = {
    muted: "Muted",
    deafened: "Deafened",
    streaming: "Streaming",
    camera: "On camera",
    alone: "Alone in the channel"
};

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

function HowYouSpentIt({ details: { since, total, states } }: { details: Details; }) {
    return (
        <div>
            <div className={cl("label")}>How you spent it</div>
            {CALL_STATES.map(state => {
                const share = total && states[state] / total;
                return (
                    <Meter
                        key={state}
                        label={STATE_LABELS[state]}
                        text={`${formatTime(states[state])} · ${Math.round(share * 100)}%`}
                        share={share}
                    />
                );
            })}
            <div className={cl("muted", "note")}>
                Tracked since {formatDate(new Date(since), { day: "numeric", month: "short", year: "numeric" })}. These can overlap.
            </div>
        </div>
    );
}

export function Habits({ stats }: { stats: VoiceStats; }) {
    const games = getTopGames(stats.games);

    return (
        <>
            <HoursChart hours={stats.hours} />
            <HowYouSpentIt details={stats.details} />
            <div>
                <div className={cl("label")}>What you play in voice</div>
                {games.map(({ name, ms }) => (
                    <div key={name} className={cl("row")}>
                        <span className={cl("name")}>{name}</span>
                        <span className={cl("time")}>{formatTime(ms)}</span>
                    </div>
                ))}
                {games.length === 0 && <div className={cl("muted", "note")}>Play a game during a call and it'll show up here.</div>}
            </div>
        </>
    );
}
