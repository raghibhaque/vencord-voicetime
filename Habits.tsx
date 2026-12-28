/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { useState } from "@webpack/common";

import { Bar, Chart } from "./charts";
import { cl, Meter, Row, ShowMore, Time } from "./components";
import { settings } from "./settings";
import { getPeakHours, getTopGames } from "./summary";
import { formatDate, formatHour, formatTime } from "./time";
import { CALL_STATES, type CallState, type Details, type VoiceStats } from "./tracker";
import { requestUpload } from "./webPage";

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
                        text={<><Time ms={states[state]} /> · {Math.round(share * 100)}%</>}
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

function Games({ games }: { games: Record<string, number>; }) {
    const [showHidden, setShowHidden] = useState(false);
    const { hiddenGames } = settings.use(["hiddenGames"]);
    const topGames = getTopGames(games, hiddenGames);

    function setHiddenGames(names: string[]) {
        settings.store.hiddenGames = names;
        requestUpload();
    }

    return (
        <div>
            <div className={cl("label")}>What you play in voice</div>
            <ShowMore items={topGames} count={5}>
                {({ name, ms }) => (
                    <Row
                        key={name}
                        name={name}
                        ms={ms}
                        action={
                            <button
                                className={cl("text-button", "hide")}
                                aria-label={`Hide ${name}`}
                                onClick={() => setHiddenGames([...hiddenGames, name])}
                            >
                                Hide
                            </button>
                        }
                    />
                )}
            </ShowMore>
            {topGames.length === 0 && <div className={cl("muted", "note")}>Play a game during a call and it'll show up here.</div>}

            {hiddenGames.length > 0 && (
                <button className={cl("text-button")} onClick={() => setShowHidden(!showHidden)}>
                    {showHidden ? "Done" : `${hiddenGames.length} hidden`}
                </button>
            )}
            {showHidden && hiddenGames.map(name => (
                <div key={name} className={cl("row", "muted")}>
                    <span className={cl("name")}>{name}</span>
                    <button
                        className={cl("text-button")}
                        aria-label={`Count ${name} again`}
                        onClick={() => setHiddenGames(hiddenGames.filter(hidden => hidden !== name))}
                    >
                        Count again
                    </button>
                </div>
            ))}
        </div>
    );
}

export function Habits({ stats }: { stats: VoiceStats; }) {
    return (
        <>
            <HoursChart hours={stats.hours} />
            <HowYouSpentIt details={stats.details} />
            <Games games={stats.games} />
        </>
    );
}
