/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Button } from "@components/Button";
import { ConfirmModal } from "@components/ConfirmModal";
import ErrorBoundary from "@components/ErrorBoundary";
import { classNameFactory } from "@utils/css";
import { useForceUpdater } from "@utils/react";
import { GuildStore, IconUtils, openModal, useEffect } from "@webpack/common";

import { dayKey, DIRECT_CALLS, getSession, getStats, type Place, resetStats, sync, type VoiceStats } from "./tracker";

export const cl = classNameFactory("vc-voiceTime-");

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** 7h 5m, or 7 hours 5 minutes if long */
function formatTime(ms: number, long = false) {
    const units: [name: string, amount: number][] = ms < MINUTE
        ? [["second", Math.floor(ms / 1000)]]
        : [
            ["day", Math.floor(ms / DAY)],
            ["hour", Math.floor(ms % DAY / HOUR)],
            ["minute", Math.floor(ms % HOUR / MINUTE)]
        ];

    return units
        .filter(([name, amount]) => amount > 0 || name === "second")
        .map(([name, amount]) => long ? `${amount} ${name}${amount === 1 ? "" : "s"}` : `${amount}${name[0]}`)
        .join(" ");
}

function getLastDays(stats: VoiceStats, count: number) {
    const date = new Date();
    let ms = 0;
    for (let i = 0; i < count; i++) {
        ms += stats.days[dayKey(date)] ?? 0;
        date.setDate(date.getDate() - 1);
    }
    return ms;
}

function getDailyAverage(stats: VoiceStats) {
    const firstDay = new Date(stats.trackingSince).setHours(0, 0, 0, 0);
    const today = new Date().setHours(0, 0, 0, 0);
    return stats.total / Math.max(1, Math.round((today - firstDay) / DAY) + 1);
}

function getTop<T extends Place>(places: Record<string, T>, count: number) {
    return Object.entries(places)
        .sort(([, a], [, b]) => b.ms - a.ms)
        .slice(0, count);
}

function ServerIcon({ id, name }: { id: string; name: string; }) {
    const icon = id === DIRECT_CALLS ? undefined : GuildStore.getGuild(id)?.icon;
    const url = icon && IconUtils.getGuildIconURL({ id, icon, size: 32 });

    return url
        ? <img className={cl("server-icon")} src={url} alt="" />
        : <div className={cl("server-icon")} aria-hidden>{[...name][0]}</div>;
}

function Tile({ label, ms }: { label: string; ms: number; }) {
    return (
        <div className={cl("tile")}>
            <div className={cl("label")}>{label}</div>
            <div className={cl("value")}>{formatTime(ms)}</div>
        </div>
    );
}

function confirmReset() {
    openModal(props => (
        <ConfirmModal
            {...props}
            title="Reset voice time?"
            subtitle="This clears all your tracked time and starts again from zero. You can't undo it."
            confirmText="Reset"
            variant="critical"
            onConfirm={resetStats}
        />
    ));
}

export const StatsPanel = ErrorBoundary.wrap(({ onReset }: { onReset?(): void; }) => {
    const forceUpdate = useForceUpdater();

    useEffect(() => {
        const update = () => {
            sync();
            forceUpdate();
        };
        update();
        const interval = setInterval(update, 1000);
        return () => clearInterval(interval);
    }, []);

    const stats = getStats();
    const session = getSession();

    if (!stats) return <div className={cl("muted")}>Turn on VoiceTime and restart Discord to start tracking.</div>;

    const servers = getTop(stats.servers, 5);
    const channels = getTop(stats.channels, 3);
    const since = new Date(stats.trackingSince).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

    return (
        <div className={cl("panel")}>
            <div>
                <div className={cl("label")}>Total time in voice</div>
                <div className={cl("total")}>{formatTime(stats.total, true)}</div>
                <div className={cl("muted")}>
                    Since {since} · {stats.sessions} {stats.sessions === 1 ? "session" : "sessions"}
                </div>
                {session && <div className={cl("live")}>In voice now: {formatTime(session.ms)}</div>}
            </div>

            <div className={cl("tiles")}>
                <Tile label="Today" ms={getLastDays(stats, 1)} />
                <Tile label="Last 7 days" ms={getLastDays(stats, 7)} />
                <Tile label="Daily average" ms={getDailyAverage(stats)} />
                <Tile label="Longest session" ms={stats.longestSession} />
            </div>

            {servers.length > 0 && (
                <div>
                    <div className={cl("label")}>Top servers</div>
                    {servers.map(([id, { name, ms }]) => (
                        <div key={id} className={cl("row")}>
                            <ServerIcon id={id} name={name} />
                            <span className={cl("name")}>{name}</span>
                            <span className={cl("time")}>{formatTime(ms)}</span>
                        </div>
                    ))}
                </div>
            )}

            {channels.length > 0 && (
                <div>
                    <div className={cl("label")}>Top channels</div>
                    {channels.map(([id, { name, serverId, ms }]) => (
                        <div key={id} className={cl("row")}>
                            <span className={cl("name")}>
                                {name} <span className={cl("muted")}>{stats.servers[serverId]?.name}</span>
                            </span>
                            <span className={cl("time")}>{formatTime(ms)}</span>
                        </div>
                    ))}
                </div>
            )}

            {stats.total === 0 && !session && (
                <div className={cl("muted")}>Join a voice channel and your time will show up here.</div>
            )}

            <Button
                className={cl("reset")}
                variant="secondary"
                size="small"
                onClick={() => {
                    onReset?.();
                    confirmReset();
                }}
            >
                Reset stats
            </Button>
        </div>
    );
});
