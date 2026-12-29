/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { classNameFactory } from "@utils/css";
import { Tooltip, useState } from "@webpack/common";
import type { ReactNode } from "react";

import { formatInDays, formatTime } from "./time";

export const cl = classNameFactory("vc-voiceTime-");

/** A time in hours, which shows the same time in days when hovered */
export function Time({ ms, long }: { ms: number; long?: boolean; }) {
    const days = formatInDays(ms);
    return (
        <Tooltip text={days} shouldShow={days !== null}>
            {props => <span {...props}>{formatTime(ms, long)}</span>}
        </Tooltip>
    );
}

export function Tile({ label, value }: { label: string; value: string | number; }) {
    return (
        <div className={cl("tile")}>
            <div className={cl("label")}>{label}</div>
            <div className={cl("value")}>{typeof value === "number" ? <Time ms={value} /> : value}</div>
        </div>
    );
}

/** A labelled bar, where share goes from 0 to 1 */
export function Meter({ label, text, share }: { label: string; text: ReactNode; share: number; }) {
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

interface RowProps {
    name: string;
    ms: number;
    icon?: ReactNode;
    /** Shown after the name */
    detail?: string;
    /** Shown under the name */
    note?: string;
    /** Shown before the time when the row is hovered */
    action?: ReactNode;
    onClick?(): void;
}

export function Row({ name, ms, icon, detail, note, action, onClick }: RowProps) {
    const Tag = onClick ? "button" : "div";
    return (
        <Tag className={cl("row", { clickable: onClick })} onClick={onClick}>
            {icon}
            <span className={cl("name")}>
                {name}
                {detail && <span className={cl("muted")}> {detail}</span>}
                {note && <div className={cl("muted")}>{note}</div>}
            </span>
            {action}
            <span className={cl("time")}><Time ms={ms} /></span>
        </Tag>
    );
}

/** The first few items, with a button for the rest */
export function ShowMore<T>({ items, count, children }: { items: T[]; count: number; children(item: T): ReactNode; }) {
    const [expanded, setExpanded] = useState(false);
    return (
        <>
            {(expanded ? items : items.slice(0, count)).map(children)}
            {items.length > count && (
                <button className={cl("text-button")} onClick={() => setExpanded(!expanded)}>
                    {expanded ? "Show less" : `Show all ${items.length}`}
                </button>
            )}
        </>
    );
}
