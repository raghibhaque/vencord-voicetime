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
