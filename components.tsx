/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { classNameFactory } from "@utils/css";

import { formatTime } from "./time";

export const cl = classNameFactory("vc-voiceTime-");

export function Tile({ label, value }: { label: string; value: string | number; }) {
    return (
        <div className={cl("tile")}>
            <div className={cl("label")}>{label}</div>
            <div className={cl("value")}>{typeof value === "number" ? formatTime(value) : value}</div>
        </div>
    );
}

/** A labelled bar, where share goes from 0 to 1 */
export function Meter({ label, text, share }: { label: string; text: string; share: number; }) {
    return (
        <div className={cl("meter")}>
            <div className={cl("meter-text")}>
                <span>{label}</span>
                <span className={cl("time")}>{text}</span>
            </div>
            <div className={cl("meter-track")}>
                <div className={cl("meter-fill")} style={{ width: `${Math.min(1, share) * 100}%` }} />
            </div>
        </div>
    );
}
