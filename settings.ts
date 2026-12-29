/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 rgbscene
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import { OptionType } from "@utils/types";

export const settings = definePluginSettings({
    milestones: {
        type: OptionType.BOOLEAN,
        description: "Notify you at 24, 50 and 100 hours in voice, then every 100 hours after that",
        default: true
    },
    recapNotification: {
        type: OptionType.BOOLEAN,
        description: "Notify you at the start of each month when the last month's recap is ready",
        default: true
    },
    /** The last month you were told about, e.g. 2026-12 */
    lastRecap: {
        type: OptionType.CUSTOM,
        default: ""
    },
    // These two are hidden because Vencord's number inputs can't take half hours. GoalsModal.tsx edits them instead
    dailyLimit: {
        type: OptionType.NUMBER,
        description: "Daily limit in hours, or 0 for none",
        default: 0,
        hidden: true
    },
    weeklyTarget: {
        type: OptionType.NUMBER,
        description: "Weekly target in hours, or 0 for none",
        default: 0,
        hidden: true
    },
    /** Names of things in your Discord status that aren't games. They aren't shown or counted */
    hiddenGames: {
        type: OptionType.CUSTOM,
        default: [] as string[]
    }
});
