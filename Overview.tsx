/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { ChannelStore, GuildStore, IconUtils, NavigationRouter, UserStore } from "@webpack/common";

import { cl, Meter, Row, ShowMore, Tile, Time } from "./components";
import { getGoals } from "./goals";
import { getDailyAverage, getDays, getTop, sum } from "./summary";
import { formatTime } from "./time";
import { DIRECT_CALLS, type VoiceStats } from "./tracker";

/** Every server and everyone you've called, longest first */
function getPlaces({ servers, directCalls }: VoiceStats) {
    const { [DIRECT_CALLS]: allCalls, ...places } = servers;
    Object.assign(places, directCalls);

    // Who you called wasn't saved at first, so that time can't be split up
    const earlier = (allCalls?.ms ?? 0) - sum(Object.values(directCalls).map(call => call.ms));
    if (earlier > 0) places[DIRECT_CALLS] = { name: "Earlier direct calls", ms: earlier };

    return getTop(places);
}

function getIconUrl(id: string) {
    const guild = GuildStore.getGuild(id);
    if (guild) return guild.icon && IconUtils.getGuildIconURL({ id, icon: guild.icon, size: 32 });

    const channel = ChannelStore.getChannel(id);
    if (channel?.isGroupDM()) return IconUtils.getChannelIconURL({ id, icon: channel.icon, size: 32 });

    const user = channel && UserStore.getUser(channel.recipients[0]);
    return user && IconUtils.getUserAvatarURL(user, false, 32);
}

function PlaceIcon({ id, name }: { id: string; name: string; }) {
    const url = getIconUrl(id);
    return url
        ? <img className={cl("server-icon")} src={url} alt="" />
        : <div className={cl("server-icon")} aria-hidden>{[...name][0]}</div>;
}

export function Overview({ stats, onClose }: { stats: VoiceStats; onClose?(): void; }) {
    const week = getDays(stats, 6).map(d => d.ms);
    const places = getPlaces(stats);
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

            {places.length > 0 && (
                <div>
                    <div className={cl("label")}>Top servers</div>
                    <ShowMore items={places} count={5}>
                        {([id, { name, ms }]) => (
                            <Row
                                key={id}
                                icon={<PlaceIcon id={id} name={name} />}
                                name={name}
                                ms={ms}
                                onClick={id in stats.directCalls ? getJump(DIRECT_CALLS, id) : getJump(id)}
                            />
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
