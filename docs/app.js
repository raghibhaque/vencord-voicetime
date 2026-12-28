import {
    CALL_STATES, formatHour, formatInDays, formatTime, getDailyAverage, getDays, getPeakHours, getStreaks, getWeekChange, parseStats, sum
} from "./stats.js";

const REPO_URL = "https://github.com/raghibhaque/vencord-voicetime";
const CALENDAR_WEEKS = 17;
const HOUR = 3_600_000;
const REFRESH_INTERVAL = 5 * 60_000;
const STATE_LABELS = {
    muted: "Muted",
    deafened: "Deafened",
    streaming: "Streaming",
    camera: "On camera",
    alone: "Alone in the channel"
};

const app = document.getElementById("app");
let stats = null;
let tab = "Overview";
let loadedAt = 0;

/** Strings are always added as text, never as HTML */
function el(tag, props = {}, ...children) {
    const { label, ...rest } = props;
    const element = Object.assign(document.createElement(tag), rest);
    if (label) {
        element.setAttribute("role", "img");
        element.setAttribute("aria-label", label);
    }
    element.append(...children.flat().filter(child => child != null));
    return element;
}

const formatDate = (date, options) => date.toLocaleDateString(undefined, options);
const formatDays = days => `${days} ${days === 1 ? "day" : "days"}`;

/** A time in hours, which shows the same time in days when hovered or tapped */
function time(ms, long) {
    const text = formatTime(ms, long);
    const days = formatInDays(ms);
    if (!days) return text;

    const element = el("span", { className: "in-hours", tabIndex: 0 }, text);
    element.dataset.days = days;
    return element;
}

const tile = (label, value) => el("div", { className: "tile" },
    el("div", { className: "label" }, label),
    el("div", { className: "value" }, typeof value === "number" ? time(value) : value)
);

const row = (name, ms, detail) => el("div", { className: "row" },
    el("span", { className: "name" }, name, detail ? el("span", { className: "muted" }, ` ${detail}`) : null),
    el("span", { className: "time" }, time(ms))
);

const section = (title, rows) => rows.length
    ? el("section", {}, el("h2", { className: "label" }, title), rows)
    : null;

function meter(label, text, share) {
    const fill = el("div", { className: "meter-fill" });
    fill.style.width = `${Math.min(1, share) * 100}%`;
    return el("div", { className: "meter" },
        el("div", { className: "meter-text" }, el("span", {}, label), el("span", { className: "time" }, text)),
        el("div", { className: "meter-track" }, fill)
    );
}

/** A chart where the right of the title shows whatever is hovered or tapped */
function chart(title, build) {
    const detail = el("span", { className: "detail" });
    const describe = (element, text) => {
        element.addEventListener("pointerenter", () => detail.textContent = text);
        return element;
    };

    const element = el("section", {},
        el("div", { className: "chart-header" }, el("h2", { className: "label" }, title), detail),
        build(describe)
    );
    element.addEventListener("pointerleave", e => {
        // A finger always leaves after a tap, so keep the text there
        if (e.pointerType === "mouse") detail.textContent = "";
    });
    return element;
}

function bar(ms, max, className = "") {
    const slot = el("div", { className: "bar-slot" });
    if (ms > 0) {
        const fill = el("div", { className: `bar ${className}` });
        fill.style.height = `max(3px, ${ms / max * 100}%)`;
        slot.append(fill);
    }
    return slot;
}

function describeDay({ date, ms, tracked }) {
    const day = formatDate(date, { weekday: "short", day: "numeric", month: "short" });
    return `${day}: ${tracked || ms > 0 ? formatTime(ms) : "not tracked yet"}`;
}

function weekChart() {
    const days = getDays(stats, 6);
    const max = Math.max(...days.map(d => d.ms));
    const change = getWeekChange(stats);

    let comparison = "After 2 weeks, this compares with the week before";
    if (change !== null) {
        comparison = Math.abs(change) < 60_000
            ? "Same as the week before"
            : `${formatTime(Math.abs(change))} ${change > 0 ? "more" : "less"} than the week before`;
    }

    return chart("Last 7 days", describe => [
        el("div", { className: "value" }, time(sum(days.map(d => d.ms)))),
        el("div", { className: "muted" }, comparison),
        el("div", { className: "bars week", label: days.map(describeDay).join(", ") },
            days.map(day => describe(bar(day.ms, max), describeDay(day)))
        ),
        el("div", { className: "axis centred" },
            days.map((day, i) => el("span", { className: i === 6 ? "today" : "" }, formatDate(day.date, { weekday: "short" })))
        )
    ]);
}

function getLevel(ms) {
    if (ms === 0) return 0;
    if (ms < HOUR) return 1;
    if (ms < 2 * HOUR) return 2;
    if (ms < 4 * HOUR) return 3;
    return 4;
}

function calendar() {
    // Weeks start on Monday, and the last column is this week so far
    const daysIntoWeek = (new Date().getDay() + 6) % 7;
    const days = getDays(stats, (CALENDAR_WEEKS - 1) * 7 + daysIntoWeek);
    const activeDays = days.filter(d => d.ms > 0).length;

    const weeks = Array.from({ length: CALENDAR_WEEKS }, (_, i) => {
        const week = days.slice(i * 7, i * 7 + 7);
        const firstOfMonth = week.find(({ date }) => date.getDate() === 1);
        return { week, month: firstOfMonth ? formatDate(firstOfMonth.date, { month: "short" }) : "" };
    });

    return chart(`Last ${CALENDAR_WEEKS} weeks`, describe => [
        el("div", { className: "calendar", label: `In voice on ${activeDays} of the last ${days.length} days` },
            el("div", { className: "weekdays" }, ["", "Mon", "", "Wed", "", "Fri", "", "Sun"].map(day => el("span", {}, day))),
            weeks.map(({ week, month }) => el("div", { className: "calendar-week" },
                el("span", { className: "month" }, month),
                week.map(day => describe(
                    el("div", { className: `day level-${getLevel(day.ms)}${day.tracked || day.ms > 0 ? "" : " untracked"}` }),
                    describeDay(day)
                ))
            ))
        ),
        el("div", { className: "legend" },
            "Less", [0, 1, 2, 3, 4].map(level => el("div", { className: `day level-${level}` })), "More"
        )
    ]);
}

function hoursChart() {
    const { hours } = stats;
    const max = Math.max(...hours);
    const peak = getPeakHours(hours);
    const isPeak = hour => peak !== null && (hour - peak.start + 24) % 24 < peak.length;

    let summary = "Nothing here yet";
    if (peak) {
        summary = peak.length >= 12
            ? "Spread across the day"
            : `Mostly ${formatHour(peak.start)} to ${formatHour((peak.start + peak.length) % 24)}`;
    }

    return chart("Time of day", describe => [
        el("div", { className: "value" }, summary),
        el("div", { className: "bars hours", label: summary },
            hours.map((ms, hour) => describe(
                bar(ms, max, isPeak(hour) ? "" : "off-peak"),
                `${formatHour(hour)} to ${formatHour((hour + 1) % 24)}: ${formatTime(ms)}`
            ))
        ),
        el("div", { className: "axis" }, [0, 6, 12, 18].map(hour => el("span", {}, formatHour(hour))))
    ]);
}

function overview() {
    const week = getDays(stats, 6).map(d => d.ms);
    return [
        el("div", { className: "tiles" },
            tile("Today", week[6]),
            tile("Last 7 days", sum(week)),
            tile("Daily average", getDailyAverage(stats)),
            tile("Longest session", stats.longestSession)
        ),
        section("Top servers", stats.servers.map(({ name, ms }) => row(name, ms))),
        section("Top channels", stats.channels.map(({ name, ms, server }) => row(name, ms, server)))
    ];
}

function activity() {
    const { current, longest } = getStreaks(stats);
    return [
        weekChart(),
        calendar(),
        el("div", { className: "tiles" },
            tile("Current streak", formatDays(current)),
            tile("Longest streak", formatDays(longest))
        )
    ];
}

function howYouSpentIt({ since, total, states }) {
    const sinceText = formatDate(new Date(since), { day: "numeric", month: "short", year: "numeric" });
    return section("How you spent it", [
        ...CALL_STATES.map(state => {
            const share = total && states[state] / total;
            return meter(STATE_LABELS[state], [time(states[state]), ` · ${Math.round(share * 100)}%`], share);
        }),
        el("p", { className: "muted note" }, `Tracked since ${sinceText}. These can overlap.`)
    ]);
}

function habits() {
    return [
        hoursChart(),
        stats.details && howYouSpentIt(stats.details),
        section("What you play in voice", stats.games.map(({ name, ms }) => row(name, ms)))
    ];
}

const TABS = { Overview: overview, Activity: activity, Habits: habits };

function getUpdatedText() {
    const ago = Date.now() - stats.updatedAt;
    return ago < 60_000 ? "Updated just now" : `Updated ${formatTime(ago)} ago`;
}

function render() {
    const since = formatDate(new Date(stats.trackingSince), { day: "numeric", month: "short", year: "numeric" });

    app.replaceChildren(
        el("header", {},
            el("div", { className: "label" }, "Total time in voice"),
            el("h1", {}, time(stats.total, true)),
            el("div", { className: "muted" }, `Since ${since} · ${stats.sessions} ${stats.sessions === 1 ? "session" : "sessions"}`),
            el("div", { className: "muted", id: "updated" }, getUpdatedText())
        ),
        el("nav", { className: "tabs" }, Object.keys(TABS).map(name => {
            const button = el("button", {
                type: "button",
                className: name === tab ? "tab selected" : "tab",
                onclick() {
                    tab = name;
                    render();
                }
            }, name);
            button.setAttribute("aria-pressed", String(name === tab));
            return button;
        })),
        // Wide screens show both, phones only the selected one
        el("div", { className: "panels" }, Object.entries(TABS).map(([name, build]) =>
            el("div", { className: name === tab ? "panel" : "panel unselected" }, build().filter(Boolean))
        )),
        el("footer", { className: "muted" }, "Made with ", el("a", { href: REPO_URL }, "VoiceTime"))
    );
}

function showMessage(title, text) {
    app.replaceChildren(el("div", { className: "message" },
        el("h1", {}, title),
        el("p", {}, text),
        el("a", { href: REPO_URL }, "About VoiceTime")
    ));
}

const getGistId = () => location.hash.slice(1);

async function load() {
    const id = getGistId();
    if (!/^[0-9a-f]{20,40}$/.test(id)) {
        stats = null;
        showMessage("VoiceTime", "This page shows how long you've spent in Discord voice chat. To get your own link, open VoiceTime in Discord and press Web page.");
        return;
    }

    loadedAt = Date.now();
    try {
        const res = await fetch(`https://api.github.com/gists/${id}`, { cache: "no-cache" });
        if (res.status === 404) {
            stats = null;
            showMessage("Nothing here", "This page may have been turned off, or the link might be missing part of its end.");
            return;
        }
        if (!res.ok) throw new Error(`GitHub returned ${res.status}`);

        const { files } = await res.json();
        const newStats = parseStats(files["voicetime.json"].content);
        if (id !== getGistId()) return;
        stats = newStats;
        render();
    } catch (e) {
        console.error(e);
        // Keep showing the last stats if a refresh fails
        if (!stats) showMessage("Couldn't load your stats", "GitHub might be busy or you might be offline. Try again in a few minutes.");
    }
}

addEventListener("hashchange", () => {
    stats = null;
    load();
});

document.addEventListener("visibilitychange", () => {
    if (!document.hidden && Date.now() - loadedAt > 60_000) load();
});

setInterval(() => {
    if (document.hidden) return;
    if (Date.now() - loadedAt > REFRESH_INTERVAL) load();
    else if (stats) document.getElementById("updated").textContent = getUpdatedText();
}, 30_000);

load();
