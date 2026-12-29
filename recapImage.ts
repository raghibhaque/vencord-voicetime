/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { UserStore } from "@webpack/common";

import { getIconUrl } from "./PlaceIcon";
import type { Recap } from "./recap";
import { getDaysIntoWeek } from "./summary";
import { formatDate, formatTime } from "./time";

const WIDTH = 1080;
const HEIGHT = 1350;
const MARGIN = 84;
const CONTENT_WIDTH = WIDTH - 2 * MARGIN;

/** Background, text and day colours for each month, January first */
const COLORS = [
    ["#123a6b", "#f1f7ff", "#86d3ff"],
    ["#a3123d", "#fff1f4", "#ffb3c4"],
    ["#c9f06b", "#17260a", "#2c7a3f"],
    ["#ffd047", "#2c1e00", "#c2401c"],
    ["#ffa3c0", "#3b0a1c", "#a01850"],
    ["#0c5f54", "#ecfffa", "#66efcb"],
    ["#ff7a45", "#2b0d00", "#7a1f00"],
    ["#33207a", "#f5f0ff", "#ffa877"],
    ["#74301a", "#fff4ea", "#ffb870"],
    ["#1d1a22", "#fff6ec", "#ff8327"],
    ["#3e5130", "#f8faef", "#d9ea70"],
    ["#0f4f33", "#f2fff8", "#ffd166"]
];

type Context = CanvasRenderingContext2D;

/** Null if it doesn't load, so one missing picture doesn't stop the whole recap */
function loadImage(url: string | undefined) {
    return new Promise<HTMLImageElement | null>(resolve => {
        if (!url) return resolve(null);
        const image = new Image();
        // Without this, the canvas can't be saved
        image.crossOrigin = "anonymous";
        image.onload = () => resolve(image);
        image.onerror = () => resolve(null);
        image.src = url;
    });
}

function drawCircle(ctx: Context, x: number, y: number, radius: number) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fill();
}

function drawText(ctx: Context, text: string, x: number, y: number, maxWidth: number) {
    const letters = [...text];
    let shown = text;
    while (letters.length > 1 && ctx.measureText(shown).width > maxWidth) {
        letters.pop();
        shown = letters.join("").trimEnd() + "…";
    }
    ctx.fillText(shown, x, y);
}

/** A round picture, or the first letter of the name if there isn't one */
function drawIcon(ctx: Context, image: HTMLImageElement | null, name: string, x: number, y: number, size: number, [background, text]: string[]) {
    ctx.save();
    ctx.fillStyle = text;
    drawCircle(ctx, x + size / 2, y + size / 2, size / 2);
    if (image) {
        ctx.clip();
        ctx.drawImage(image, x, y, size, size);
    } else {
        ctx.fillStyle = background;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText([...name][0]?.toUpperCase() ?? "", x + size / 2, y + size / 2 + 2);
    }
    ctx.restore();
}

/** Every day of the month as a circle, where a bigger circle means more time */
function drawDays(ctx: Context, { days, busiestDay }: Recap, top: number, [, text, accent]: string[]) {
    const columnWidth = CONTENT_WIDTH / 7;
    const rowHeight = 84;
    const maxRadius = 38;
    const firstColumn = getDaysIntoWeek(days[0].date);

    ctx.save();
    ctx.textAlign = "center";
    ctx.globalAlpha = 0.7;
    for (let i = 0; i < 7; i++) {
        // This was a Monday
        const weekday = formatDate(new Date(2024, 0, 1 + i), { weekday: "narrow" });
        ctx.fillText(weekday, MARGIN + columnWidth * (i + 0.5), top - 8);
    }

    days.forEach((day, i) => {
        const cell = firstColumn + i;
        const x = MARGIN + columnWidth * (cell % 7 + 0.5);
        const y = top + rowHeight * (Math.floor(cell / 7) + 0.5);

        // The area shows the time, not the width
        const radius = maxRadius * Math.sqrt(day.ms / busiestDay.ms);
        ctx.fillStyle = day.ms > 0 && day !== busiestDay ? accent : text;
        ctx.globalAlpha = day.ms > 0 ? 1 : 0.3;
        drawCircle(ctx, x, y, Math.max(5, radius));
    });
    ctx.restore();
}

export async function createRecapImage(recap: Recap): Promise<Blob> {
    const { month, isOver, total, days, busiestDay, topServer, topCall, topGame } = recap;
    const colors = COLORS[month.getMonth()];
    const [background, text] = colors;

    const { fontFamily } = getComputedStyle(document.body);
    const font = (weight: number, size: number) => `${weight} ${size}px ${fontFamily}`;
    await Promise.all([500, 700, 800].map(weight => document.fonts.load(font(weight, 40))));

    const me = UserStore.getCurrentUser();
    const [myAvatar, callIcon, serverIcon] = await Promise.all(
        [me.getAvatarURL(undefined, 128), topCall && getIconUrl(topCall.id, 128), topServer && getIconUrl(topServer.id, 128)].map(loadImage)
    );

    const canvas = document.createElement("canvas");
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const ctx = canvas.getContext("2d")!;

    ctx.fillStyle = background;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = text;

    // Whose month it is
    const myName = me.globalName ?? me.username;
    ctx.font = font(700, 32);
    drawIcon(ctx, myAvatar, myName, MARGIN, 72, 64, colors);
    drawText(ctx, myName, MARGIN + 84, 115, 380);
    ctx.textAlign = "right";
    ctx.fillText(formatDate(month, { month: "long", year: "numeric" }), WIDTH - MARGIN, 115);
    ctx.textAlign = "left";

    // The total, as big as fits
    const totalText = formatTime(total);
    ctx.font = font(800, 100);
    ctx.font = font(800, Math.min(210, 100 * CONTENT_WIDTH / ctx.measureText(totalText).width));
    ctx.fillText(totalText, MARGIN - 6, 345);

    const activeDays = days.filter(day => day.ms > 0).length;
    ctx.font = font(500, 40);
    ctx.fillText(`in voice on ${activeDays} ${activeDays === 1 ? "day" : "days"}${isOver ? "" : " so far"}`, MARGIN, 415);

    ctx.font = font(500, 26);
    drawDays(ctx, recap, 510, colors);

    const facts = [
        topCall && { label: "Called most", name: topCall.name, ms: topCall.ms, icon: callIcon },
        topServer && { label: "Top server", name: topServer.name, ms: topServer.ms, icon: serverIcon },
        topGame && { label: "Top game", name: topGame.name, ms: topGame.ms, icon: null },
        { label: "Busiest day", name: formatDate(busiestDay.date, { weekday: "short", day: "numeric", month: "short" }), ms: busiestDay.ms }
    ].filter(fact => !!fact);

    facts.forEach(({ label, name, ms, icon }, i) => {
        const x = MARGIN + (i % 2) * (CONTENT_WIDTH / 2 + 12);
        const y = 1050 + Math.floor(i / 2) * 124;
        ctx.font = font(700, 36);
        if (icon === undefined) {
            // The same colour as this day's circle
            drawCircle(ctx, x + 40, y + 40, 38);
        } else {
            drawIcon(ctx, icon, name, x, y, 80, colors);
        }

        const textX = x + 100;
        const maxWidth = CONTENT_WIDTH / 2 - 112;
        ctx.font = font(500, 26);
        drawText(ctx, `${label} · ${formatTime(ms)}`, textX, y + 28, maxWidth);
        ctx.font = font(700, 38);
        drawText(ctx, name, textX, y + 70, maxWidth);
    });

    return new Promise((resolve, reject) => {
        canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Couldn't make the picture")), "image/png");
    });
}
