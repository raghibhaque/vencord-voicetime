# VoiceTime

A [Vencord](https://vencord.dev) plugin that tracks how much time you spend in Discord voice chat. Click the clock in the title bar to see your stats.

<p>
  <img src="images/overview.png" width="320" valign="top" alt="Overview tab with total time in voice, daily stats, top servers and top channels">
  <img src="images/activity.png" width="320" valign="top" alt="Activity tab with a 7-day chart, a 17-week calendar, streaks and time of day">
</p>

*Sample stats*

## What it shows

**Overview**

- Total time in voice since you turned it on, and a live timer for the call you're in
- Today, last 7 days, daily average and longest session
- Your top 5 servers and top 3 channels

**Activity**

- A bar for each of the last 7 days, compared with the week before
- A calendar of the last 17 weeks, like GitHub's contribution graph
- Your current and longest streak of days in voice
- The time of day you're usually in voice

It also adds a timer to Discord's Voice Connected panel, showing how long ago you joined. If you use Vencord's own CallTimer plugin, that one is shown instead.

The same stats are on the plugin's page in Vencord settings.

## Install

You need Vencord [built from source](https://docs.vencord.dev/installing/). From your Vencord folder:

```sh
git clone https://github.com/raghibhaque/vencord-voicetime src/userplugins/voiceTime
pnpm build
```

Reload Discord with Ctrl+R, turn on **VoiceTime** in Settings > Vencord > Plugins, then restart when it asks.

## How it counts

- Only calls you join from this Discord client count, so calls on your phone don't.
- Time spent muted, deafened or in an AFK channel counts.
- DMs and group calls are grouped together as "Direct calls".
- Stats save every 15 seconds. Time while your PC is asleep isn't counted.
- Everything stays on your PC. Nothing gets sent anywhere.

## Backups

Vencord's own backup doesn't include these stats, so reinstalling Discord can wipe them. **Back up** saves them to a file, and **Restore** replaces your current stats with the ones in a file.

## Good to know

- The clock and the call timer hook into Discord's own interface, so a Discord update can break them. Your time still gets tracked if that happens.
- Client mods are against Discord's Terms of Service, so use it at your own risk.

## Licence

[GPL-3.0-or-later](LICENSE), same as Vencord.
