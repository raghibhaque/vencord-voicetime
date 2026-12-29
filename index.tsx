/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import { isPluginEnabled } from "@api/PluginManager";
import ErrorBoundary from "@components/ErrorBoundary";
import { useTimer } from "@utils/react";
import definePlugin, { type IconProps } from "@utils/types";
import { findComponentByCodeLazy } from "@webpack";
import { Dialog, Popout, SelectedChannelStore, useRef, useState, useStateFromStores } from "@webpack/common";

import { loadLatestBackup, startAutoBackup, stopAutoBackup } from "./autoBackup";
import callPanelStyle from "./callPanel.css?managed";
import { CallTimer } from "./CallTimer";
import { cl } from "./components";
import { startRecaps, stopRecaps } from "./RecapModal";
import { settings } from "./settings";
import { StatsPanel } from "./StatsPanel";
import { dayKey, formatTime } from "./time";
import { getStats, startTracking, stopTracking } from "./tracker";
import { startWebPage, stopWebPage } from "./webPage";

const HeaderBarIcon = findComponentByCodeLazy(".HEADER_BAR_BADGE_BOTTOM,", 'position:"bottom"');

function ClockIcon({ width = 20, height = 20 }: IconProps) {
    const isInCall = useStateFromStores([SelectedChannelStore], () => !!SelectedChannelStore.getVoiceChannelId());

    return (
        <svg viewBox="0 0 24 24" width={width} height={height} className={cl("icon", { counting: isInCall })}>
            <path
                fill="currentColor"
                fillRule="evenodd"
                d="M12 23a11 11 0 1 0 0-22 11 11 0 0 0 0 22ZM13 6a1 1 0 1 0-2 0v6a1 1 0 0 0 .3.7l4 4a1 1 0 0 0 1.4-1.4L13 11.58V6Z"
            />
        </svg>
    );
}

function VoiceTimeButton() {
    const buttonRef = useRef(null);
    const [show, setShow] = useState(false);
    const close = () => setShow(false);

    // Keeps the tooltip up to date
    useTimer({ interval: 15_000 });
    const stats = getStats();
    // The non-breaking spaces make it wrap after the comma, not in the middle of a time
    const tooltip = stats
        ? [`${formatTime(stats.days[dayKey(new Date())] ?? 0)} in voice today`, `${formatTime(stats.total)} in total`]
            .map(part => part.replaceAll(" ", "\u00a0"))
            .join(", ")
        : "Voice Time";

    return (
        <Popout
            position="bottom"
            align="right"
            animation={Popout.Animation.NONE}
            shouldShow={show}
            onRequestClose={close}
            targetElementRef={buttonRef}
            renderPopout={() => (
                <Dialog className={cl("popout")} aria-label="Voice time">
                    <StatsPanel onClose={close} />
                </Dialog>
            )}
        >
            {(_, { isShown }) => (
                <HeaderBarIcon
                    ref={buttonRef}
                    className={cl("btn")}
                    onClick={() => setShow(v => !v)}
                    tooltip={isShown ? null : tooltip}
                    icon={ClockIcon}
                    selected={isShown}
                />
            )}
        </Popout>
    );
}

export default definePlugin({
    name: "VoiceTime",
    description: "Tracks how long you spend in voice chat, with a button in the title bar to see your stats",
    // Swap 0n for your Discord user ID (keep the n) to show your avatar on the plugin's page
    authors: [{ name: "rgbscene", id: 0n }],
    settings,
    settingsAboutComponent: () => <StatsPanel />,
    managedStyle: callPanelStyle,

    patches: [
        {
            find: '?"BACK_FORWARD_NAVIGATION":',
            replacement: {
                // VencordToolbox replaces this Fragment with its TrailingWrapper, so allow both
                match: /trailing:.{0,120}?\.(?:Fragment|TrailingWrapper),\{children:\[/,
                replace: "$&$self.renderButton(),"
            }
        },
        {
            find: '"voice_panel"',
            // Vencord's CallTimer puts its own timer in the same spot
            predicate: () => !isPluginEnabled("CallTimer"),
            replacement: {
                match: /("RTCConnectionMenu".{0,300}?lineClamp:1,children:)(\i)(?=,|}\))/,
                replace: "$1[$2,$self.renderCallTimer()]"
            }
        }
    ],

    renderButton: () => (
        <ErrorBoundary noop>
            <VoiceTimeButton />
        </ErrorBoundary>
    ),

    renderCallTimer: () => <CallTimer />,

    async start() {
        await startTracking(loadLatestBackup);
        // It isn't tracking if the plugin was stopped or its stats didn't load
        if (!getStats()) return;
        startAutoBackup();
        startRecaps();
        await startWebPage();
    },

    stop() {
        stopWebPage();
        stopRecaps();
        stopAutoBackup();
        stopTracking();
    }
});
