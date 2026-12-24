/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import ErrorBoundary from "@components/ErrorBoundary";
import definePlugin, { type IconProps } from "@utils/types";
import { findComponentByCodeLazy } from "@webpack";
import { Dialog, Popout, useRef, useState } from "@webpack/common";

import { cl, StatsPanel } from "./StatsPanel";
import { startTracking, stopTracking } from "./tracker";

const HeaderBarIcon = findComponentByCodeLazy(".HEADER_BAR_BADGE_BOTTOM,", 'position:"bottom"');

function ClockIcon({ width = 20, height = 20 }: IconProps) {
    return (
        <svg viewBox="0 0 24 24" width={width} height={height} className={cl("icon")}>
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
                    <StatsPanel onReset={close} />
                </Dialog>
            )}
        >
            {(_, { isShown }) => (
                <HeaderBarIcon
                    ref={buttonRef}
                    className={cl("btn")}
                    onClick={() => setShow(v => !v)}
                    tooltip={isShown ? null : "Voice Time"}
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
    settingsAboutComponent: () => <StatsPanel />,

    patches: [
        {
            find: '?"BACK_FORWARD_NAVIGATION":',
            replacement: {
                // VencordToolbox replaces this Fragment with its TrailingWrapper, so allow both
                match: /trailing:.{0,120}?\.(?:Fragment|TrailingWrapper),\{children:\[/,
                replace: "$&$self.renderButton(),"
            }
        }
    ],

    renderButton: () => (
        <ErrorBoundary noop>
            <VoiceTimeButton />
        </ErrorBoundary>
    ),

    start: () => void startTracking(),
    stop: stopTracking
});
