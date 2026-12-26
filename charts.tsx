/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { useState } from "@webpack/common";
import type { ReactNode } from "react";

import { cl } from "./components";

type SetHovered = (text: string | null) => void;

/** A chart with a title, where the right of the title shows whatever is hovered */
export function Chart({ title, children }: { title: string; children: (setHovered: SetHovered) => ReactNode; }) {
    const [hovered, setHovered] = useState<string | null>(null);

    return (
        <div onMouseLeave={() => setHovered(null)}>
            <div className={cl("chart-header")}>
                <span className={cl("label")}>{title}</span>
                <span className={cl("hovered")}>{hovered}</span>
            </div>
            {children(setHovered)}
        </div>
    );
}

export function Bar({ ms, max, className, onHover }: { ms: number; max: number; className?: string; onHover(): void; }) {
    return (
        <div className={cl("bar-slot")} onMouseEnter={onHover}>
            {ms > 0 && <div className={cl("bar", className)} style={{ height: `max(3px, ${ms / max * 100}%)` }} />}
        </div>
    );
}
