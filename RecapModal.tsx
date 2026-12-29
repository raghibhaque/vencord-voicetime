/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { showNotification } from "@api/Notifications";
import { Button } from "@components/Button";
import ErrorBoundary from "@components/ErrorBoundary";
import { Logger } from "@utils/Logger";
import { saveFile } from "@utils/web";
import type { RenderModalProps } from "@vencord/discord-types";
import { Modal, openModal, showToast, useEffect, useState } from "@webpack/common";

import { cl } from "./components";
import { addMonths, getMonths, getRecap, type Recap } from "./recap";
import { createRecapImage } from "./recapImage";
import { settings } from "./settings";
import { formatDate, formatTime, monthKey } from "./time";
import { getStats } from "./tracker";

const CHECK_INTERVAL = 60 * 60_000;
const logger = new Logger("VoiceTime");

function describeRecap({ month, total, topServer, topCall, topGame, busiestDay }: Recap) {
    return [
        `${formatTime(total, true)} in voice in ${formatDate(month, { month: "long", year: "numeric" })}`,
        topCall && `called ${topCall.name} most`,
        topServer && `top server ${topServer.name}`,
        topGame && `top game ${topGame.name}`,
        `busiest day ${formatDate(busiestDay.date, { day: "numeric", month: "long" })}`
    ].filter(Boolean).join(", ");
}

async function copyImage(image: Blob) {
    try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": image })]);
        showToast({ text: "Copied. Paste it into any chat.", variant: "success" });
    } catch (e) {
        logger.error("Failed to copy recap", e);
        showToast({ text: "Couldn't copy it. Try saving it instead.", variant: "critical" });
    }
}

async function saveImage(image: Blob, name: string) {
    try {
        if (IS_DISCORD_DESKTOP) await DiscordNative.fileManager.saveWithDialog(new Uint8Array(await image.arrayBuffer()), name);
        else saveFile(new File([image], name, { type: image.type }));
    } catch (e) {
        logger.error("Failed to save recap", e);
        showToast({ text: "Couldn't save your recap", variant: "critical" });
    }
}

const RecapModal = ErrorBoundary.wrap(({ initialMonth, ...props }: RenderModalProps & { initialMonth?: Date; }) => {
    // The numbers stay as they were when you opened it
    const [recaps] = useState(() => {
        const stats = getStats();
        return stats ? getMonths(stats).map(month => getRecap(stats, month, settings.store.hiddenGames)) : [];
    });
    const [index, setIndex] = useState(() => {
        const start = initialMonth
            ? recaps.findIndex(({ month }) => monthKey(month) === monthKey(initialMonth))
            : recaps.findLastIndex(({ isOver, total }) => isOver && total > 0);
        // This month so far, if no others are over yet
        return start === -1 ? recaps.length - 1 : start;
    });
    const [image, setImage] = useState<{ blob: Blob; url: string; } | null>(null);
    const [failed, setFailed] = useState(false);

    const recap: Recap | undefined = recaps[index];

    useEffect(() => {
        setImage(null);
        setFailed(false);
        if (!recap?.total) return;

        let isOpen = true;
        let url: string | undefined;
        createRecapImage(recap).then(blob => {
            if (!isOpen) return;
            url = URL.createObjectURL(blob);
            setImage({ blob, url });
        }).catch(e => {
            logger.error("Failed to make recap", e);
            if (isOpen) setFailed(true);
        });

        return () => {
            isOpen = false;
            if (url) URL.revokeObjectURL(url);
        };
    }, [recap]);

    if (!recap) return null;
    const fileName = `voice-recap-${monthKey(recap.month)}.png`;

    return (
        <Modal
            {...props}
            size="sm"
            title="Monthly recap"
            actions={[
                { text: "Save", variant: "secondary", disabled: !image, onClick: () => saveImage(image!.blob, fileName) },
                { text: "Copy", variant: "primary", disabled: !image, onClick: () => copyImage(image!.blob) }
            ]}
        >
            <div className={cl("modal")}>
                <div className={cl("recap-header")}>
                    <Button variant="secondary" size="small" disabled={index === 0} onClick={() => setIndex(index - 1)}>Earlier</Button>
                    <b>{formatDate(recap.month, { month: "long", year: "numeric" })}</b>
                    <Button variant="secondary" size="small" disabled={index === recaps.length - 1} onClick={() => setIndex(index + 1)}>Later</Button>
                </div>
                <div className={cl("recap")}>
                    {image
                        ? <img src={image.url} alt={describeRecap(recap)} />
                        : <span className={cl("muted")}>{failed ? "Couldn't make this picture." : recap.total ? "Making your recap..." : "No calls this month."}</span>}
                </div>
            </div>
        </Modal>
    );
});

export const openRecapModal = (initialMonth?: Date) => openModal(props => <RecapModal {...props} initialMonth={initialMonth} />);

/** Tells you once about each month that's ended */
function checkRecap() {
    const stats = getStats();
    const month = addMonths(new Date(), -1);
    const key = monthKey(month);
    if (!stats || settings.store.lastRecap === key || !Object.keys(stats.days).some(day => day.startsWith(key))) return;

    settings.store.lastRecap = key;
    if (!settings.store.recapNotification) return;
    showNotification({
        title: `Your ${formatDate(month, { month: "long" })} voice recap is ready`,
        body: "Click to see it. You can also find it under Recap in VoiceTime.",
        onClick: () => openRecapModal(month)
    });
}

let interval: NodeJS.Timeout | undefined;

export function startRecaps() {
    // Discord might stay open into a new month
    interval = setInterval(checkRecap, CHECK_INTERVAL);
    checkRecap();
}

export const stopRecaps = () => clearInterval(interval);
