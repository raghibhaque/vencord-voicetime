/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { ChannelStore, GuildStore, IconUtils, UserStore } from "@webpack/common";

import { cl } from "./components";

/** The icon of a server, a group chat, or whoever a DM is with, by server or channel id */
export function getIconUrl(id: string, size: number) {
    const guild = GuildStore.getGuild(id);
    if (guild) return guild.icon && IconUtils.getGuildIconURL({ id, icon: guild.icon, size });

    const channel = ChannelStore.getChannel(id);
    if (channel?.isGroupDM()) return IconUtils.getChannelIconURL({ id, icon: channel.icon, size });

    const user = channel && UserStore.getUser(channel.recipients[0]);
    return user && IconUtils.getUserAvatarURL(user, false, size);
}

export function PlaceIcon({ id, name }: { id: string; name: string; }) {
    const url = getIconUrl(id, 32);
    return url
        ? <img className={cl("server-icon")} src={url} alt="" />
        : <div className={cl("server-icon")} aria-hidden>{[...name][0]}</div>;
}
