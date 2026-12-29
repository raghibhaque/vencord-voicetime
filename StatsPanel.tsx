/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Button } from "@components/Button";
import { ConfirmModal } from "@components/ConfirmModal";
import ErrorBoundary from "@components/ErrorBoundary";
import { useForceUpdater } from "@utils/react";
import { openModal, useEffect, useState } from "@webpack/common";

import { Activity } from "./Activity";
import { getAutoBackupText } from "./autoBackup";
import { restoreBackup, saveBackup } from "./backup";
import { cl, Time } from "./components";
import { openGoalsModal } from "./GoalsModal";
import { Habits } from "./Habits";
import { Overview } from "./Overview";
import { openRecapModal } from "./RecapModal";
import { formatDate, formatTime } from "./time";
import { getSession, getStats, resetStats, sync } from "./tracker";
import { requestUpload } from "./webPage";
import { openWebPageModal } from "./WebPageModal";

const TABS = { Overview, Activity, Habits };
type TabName = keyof typeof TABS;

function confirmReset() {
    openModal(props => (
        <ConfirmModal
            {...props}
            title="Reset voice time?"
            subtitle="This clears all your tracked time and starts again from zero. You can't undo it, so save a backup first if you might want it back."
            confirmText="Reset"
            variant="critical"
            onConfirm={() => {
                resetStats();
                requestUpload();
            }}
        />
    ));
}

export const StatsPanel = ErrorBoundary.wrap(({ onClose }: { onClose?(): void; }) => {
    const [tab, setTab] = useState<TabName>("Overview");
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

    const TabContent = TABS[tab];
    const backupText = getAutoBackupText();
    const since = formatDate(new Date(stats.trackingSince), { day: "numeric", month: "short", year: "numeric" });

    const actions = {
        "Recap": openRecapModal,
        "Web page": openWebPageModal,
        "Goals": openGoalsModal,
        "Back up": saveBackup,
        "Restore": restoreBackup,
        "Reset": confirmReset
    };

    return (
        <div className={cl("panel")}>
            <div>
                <div className={cl("label")}>Total time in voice</div>
                <div className={cl("total")}><Time ms={stats.total} long /></div>
                <div className={cl("muted")}>
                    Since {since} · {stats.sessions} {stats.sessions === 1 ? "session" : "sessions"}
                </div>
                {session && <div className={cl("live")}>In voice now: {formatTime(session.ms)}</div>}
            </div>

            <div className={cl("tabs")} role="tablist">
                {(Object.keys(TABS) as TabName[]).map(name => (
                    <button
                        key={name}
                        role="tab"
                        aria-selected={name === tab}
                        className={cl("tab", { selected: name === tab })}
                        onClick={() => setTab(name)}
                    >
                        {name}
                    </button>
                ))}
            </div>

            <TabContent stats={stats} onClose={onClose} />

            <div className={cl("actions")}>
                {Object.entries(actions).map(([label, action]) => (
                    <Button
                        key={label}
                        variant="secondary"
                        size="small"
                        onClick={() => {
                            onClose?.();
                            action();
                        }}
                    >
                        {label}
                    </Button>
                ))}
            </div>
            {backupText && <div className={cl("muted")}>{backupText}</div>}
        </div>
    );
});
