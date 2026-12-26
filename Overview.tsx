/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { GuildStore, IconUtils } from "@webpack/common";

import { cl, Meter, Tile } from "./components";
import { getGoals } from "./goals";
import { getDailyAverage, getDays, getTop, sum } from "./summary";
import { formatTime } from "./time";
import { DIRECT_CALLS, type VoiceStats } from "./tracker";

function ServerIcon({ id, name }: { id: string; name: string; }) {
    const icon = id === DIRECT_CALLS ? undefined : GuildStore.getGuild(id)?.icon;
    const url = icon && IconUtils.getGuildIconURL({ id, icon, size: 32 });

    return url
        ? <img className={cl("server-icon")} src={url} alt="" />
        : <div className={cl("server-icon")} aria-hidden>{[...name][0]}</div>;
}

export function Overview({ stats }: { stats: VoiceStats; }) {
    const week = getDays(stats, 6).map(d => d.ms);
    const servers = getTop(stats.servers, 5);
    const channels = getTop(stats.channels, 3);
    const goals = getGoals(stats);

    return (
        <>
            <div className={cl("tiles")}>
                <Tile label="Today" value={week[6]} />
                <Tile label="Last 7 days" value={sum(week)} />
                <Tile label="Daily average" value={getDailyAverage(stats)} />
                <Tile label="Longest session" value={stats.longestSession} />
            </div>

            {goals.length > 0 && (
                <div>
                    <div className={cl("label")}>Goals</div>
                    {goals.map(({ label, ms, goal }) => (
                        <Meter key={label} label={label} text={`${formatTime(ms)} of ${formatTime(goal)}`} share={ms / goal} />
                    ))}
                </div>
            )}

            {servers.length > 0 && (
                <div>
                    <div className={cl("label")}>Top servers</div>
                    {servers.map(([id, { name, ms }]) => (
                        <div key={id} className={cl("row")}>
                            <ServerIcon id={id} name={name} />
                            <span className={cl("name")}>{name}</span>
                            <span className={cl("time")}>{formatTime(ms)}</span>
                        </div>
                    ))}
                </div>
            )}

            {channels.length > 0 && (
                <div>
                    <div className={cl("label")}>Top channels</div>
                    {channels.map(([id, { name, serverId, ms }]) => (
                        <div key={id} className={cl("row")}>
                            <span className={cl("name")}>
                                {name} <span className={cl("muted")}>{stats.servers[serverId]?.name}</span>
                            </span>
                            <span className={cl("time")}>{formatTime(ms)}</span>
                        </div>
                    ))}
                </div>
            )}

            {stats.total === 0 && (
                <div className={cl("muted")}>Join a voice channel and your time will show up here.</div>
            )}
        </>
    );
}
