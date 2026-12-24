/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import ErrorBoundary from "@components/ErrorBoundary";
import { useTimer } from "@utils/react";
import { SelectedChannelStore, useStateFromStores, VoiceStateStore } from "@webpack/common";

import { cl } from "./components";
import { formatClock } from "./time";
import { getSession } from "./tracker";

/** How long ago you joined your current voice channel, for Discord's Voice Connected panel */
export const CallTimer = ErrorBoundary.wrap(() => {
    const joinedAt = useStateFromStores([SelectedChannelStore, VoiceStateStore], () => {
        const channelId = SelectedChannelStore.getVoiceChannelId();
        return channelId ? VoiceStateStore.getVoiceStateForChannel(channelId)?.connectedAt : null;
    });
    useTimer({});

    const startedAt = joinedAt ? joinedAt * 1000 : getSession()?.startedAt;
    if (!startedAt) return null;

    return <div className={cl("call-timer")}>{formatClock(Math.max(0, Date.now() - startedAt))}</div>;
}, { noop: true });
