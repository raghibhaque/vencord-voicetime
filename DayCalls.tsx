/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { cl, Row, ShowMore, Time } from "./components";
import { PlaceIcon } from "./PlaceIcon";
import { type Day, sum } from "./summary";
import { dayKey, formatClockTime, formatDate, formatTime } from "./time";
import type { Call, VoiceStats } from "./tracker";

function CallRow({ call, stats }: { call: Call; stats: VoiceStats; }) {
    const { channelId, start, end, ms, games } = call;
    const channel = stats.channels[channelId];
    const name = channel?.name ?? stats.directCalls[channelId]?.name ?? "Unknown channel";

    return (
        <Row
            icon={<PlaceIcon id={channel?.serverId ?? channelId} name={name} />}
            name={name}
            detail={channel && stats.servers[channel.serverId]?.name}
            note={[`${formatClockTime(start)} to ${formatClockTime(end)}`, ...Object.keys(games)].join(" · ")}
            ms={ms}
        />
    );
}

/** The calls you were in on one day, in order */
export function DayCalls({ stats, day }: { stats: VoiceStats; day: Day; }) {
    const calls = stats.calls[dayKey(day.date)] ?? [];
    const since = formatDate(new Date(stats.callsSince), { day: "numeric", month: "short", year: "numeric" });
    // Calls weren't saved at first
    const missing = day.ms - sum(calls.map(call => call.ms));

    return (
        <div className={cl("day-calls")}>
            <div className={cl("meter-text")}>
                <span>{formatDate(day.date, { weekday: "long", day: "numeric", month: "long" })}</span>
                <span className={cl("time")}><Time ms={day.ms} /></span>
            </div>
            <ShowMore items={calls} count={5}>
                {call => <CallRow key={call.start} call={call} stats={stats} />}
            </ShowMore>
            {missing >= 60_000 && (
                <div className={cl("muted", "note")}>
                    Calls weren't saved until {since}, so {calls.length > 0
                        ? `${formatTime(missing)} isn't listed.`
                        : "there's no list for this day."}
                </div>
            )}
        </div>
    );
}
