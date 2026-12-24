# VoiceTime

A [Vencord](https://vencord.dev) plugin that tracks how much time you spend in Discord voice chat. Click the clock in the title bar to see your stats.

## What it shows

- Total time in voice since you turned it on
- A live timer for the call you're in
- Today, last 7 days, daily average and longest session
- Your top 5 servers and top 3 channels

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

## Good to know

- The button hooks into Discord's title bar, so a Discord update can break it. Your time still gets tracked if that happens.
- Client mods are against Discord's Terms of Service, so use it at your own risk.

## Licence

[GPL-3.0-or-later](LICENSE), same as Vencord.
