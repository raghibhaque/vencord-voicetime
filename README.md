# VoiceTime

A [Vencord](https://vencord.dev) plugin that tracks how much time you spend in Discord voice chat. Click the clock in the title bar to see your stats.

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
- It only ever tracks you, never the other people in a call. If you use more than one Discord account on the same PC, they share one total.
- Everything stays on your PC unless you turn on the web page.

## Web page

You can check your stats from your phone or any browser. It's off until you set it up:

1. Click the clock, then **Web page**.
2. Press **Open GitHub** and generate the token. The form is already filled in, and the token can only edit your gists.
3. Paste it into Discord and press **Turn on**, then copy your link.

Your stats go into a secret gist on your own GitHub account, and [the page](https://raghibhaque.github.io/vencord-voicetime/) reads them from there. They update when you leave a call and every 10 minutes during one, as long as Discord is open.

Secret gists aren't private, so anyone with your link can see your stats, and GitHub keeps every past version, which shows when you were in calls. Server and channel names are left out unless you switch them on. **Turn off** deletes the gist.

## Backups

Vencord's own backup doesn't include these stats, so reinstalling Discord can wipe them. **Back up** saves them to a file, and **Restore** replaces your current stats with the ones in a file.

## Good to know

- The clock and the call timer hook into Discord's own interface, so a Discord update can break them. Your time still gets tracked if that happens.
- Client mods are against Discord's Terms of Service, so use it at your own risk.

## Licence

[GPL-3.0-or-later](LICENSE), same as Vencord.
