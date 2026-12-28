/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { ChannelStore, GuildStore, IconUtils, NavigationRouter } from "@webpack/common";

import { cl, Meter, Row, ShowMore, Tile, Time } from "./components";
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

export function Overview({ stats, onClose }: { stats: VoiceStats; onClose?(): void; }) {
    const week = getDays(stats, 6).map(d => d.ms);
    const servers = getTop(stats.servers);
    const channels = getTop(stats.channels);
    const goals = getGoals(stats);

    /** Only for places that still exist, and not in Discord's settings, which would stay open on top */
    function getJump(serverId: string, channelId?: string) {
        const exists = channelId ? ChannelStore.getChannel(channelId) : serverId === DIRECT_CALLS || GuildStore.getGuild(serverId);
        if (!onClose || !exists) return;

        return () => {
            NavigationRouter.transitionToGuild(serverId, channelId);
            onClose();
        };
    }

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
                        <Meter key={label} label={label} text={<><Time ms={ms} /> of {formatTime(goal)}</>} share={ms / goal} />
                    ))}
                </div>
            )}

            {servers.length > 0 && (
                <div>
                    <div className={cl("label")}>Top servers</div>
                    <ShowMore items={servers} count={5}>
                        {([id, { name, ms }]) => (
                            <Row key={id} icon={<ServerIcon id={id} name={name} />} name={name} ms={ms} onClick={getJump(id)} />
                        )}
                    </ShowMore>
                </div>
            )}

            {channels.length > 0 && (
                <div>
                    <div className={cl("label")}>Top channels</div>
                    <ShowMore items={channels} count={3}>
                        {([id, { name, serverId, ms }]) => (
                            <Row
                                key={id}
                                name={name}
                                detail={stats.servers[serverId]?.name}
                                ms={ms}
                                onClick={getJump(serverId, id)}
                            />
                        )}
                    </ShowMore>
                </div>
            )}

            {stats.total === 0 && (
                <div className={cl("muted")}>Join a voice channel and your time will show up here.</div>
            )}
        </>
    );
}
