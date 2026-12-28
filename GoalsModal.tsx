/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import ErrorBoundary from "@components/ErrorBoundary";
import type { RenderModalProps } from "@vencord/discord-types";
import { Modal, openModal, TextInput, useState } from "@webpack/common";

import { cl } from "./components";
import { settings } from "./settings";

/** Hours from an input, where empty means 0. Null if it isn't a sensible number */
function parseHours(text: string, max: number) {
    const hours = Number(text);
    return hours >= 0 && hours <= max ? hours : null;
}

const GoalsModal = ErrorBoundary.wrap((props: RenderModalProps) => {
    const { dailyLimit, weeklyTarget } = settings.store;
    const [limitText, setLimitText] = useState(dailyLimit ? String(dailyLimit) : "");
    const [targetText, setTargetText] = useState(weeklyTarget ? String(weeklyTarget) : "");

    const limit = parseHours(limitText, 24);
    const target = parseHours(targetText, 24 * 7);

    function save() {
        settings.store.dailyLimit = limit!;
        settings.store.weeklyTarget = target!;
        props.onClose();
    }

    return (
        <Modal
            {...props}
            size="sm"
            title="Goals"
            subtitle="Get a notification when you reach these. Leave one empty to turn it off."
            actions={[{ text: "Save", variant: "primary", disabled: limit === null || target === null, onClick: save }]}
        >
            <div className={cl("modal")}>
                <TextInput
                    type="number"
                    label="Daily limit (hours)"
                    placeholder="No limit"
                    value={limitText}
                    onChange={setLimitText}
                    error={limit === null ? "Enter a number from 0 to 24" : undefined}
                />
                <TextInput
                    type="number"
                    label="Weekly target (hours)"
                    placeholder="No target"
                    value={targetText}
                    onChange={setTargetText}
                    error={target === null ? "Enter a number from 0 to 168" : undefined}
                />
                <span className={cl("muted")}>Weeks start on Monday.</span>
            </div>
        </Modal>
    );
});

export const openGoalsModal = () => openModal(props => <GoalsModal {...props} />);
