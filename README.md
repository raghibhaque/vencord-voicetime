<h1><img src="images/logo.svg" width="340" alt="VoiceTime"></h1>

A [Vencord](https://vencord.dev) plugin that tracks how much time you spend in Discord voice chat. Hover over the clock in the title bar for a quick look, or click it to see all your stats.

<p>
  <img src="images/overview.png" width="270" valign="top" alt="Overview tab with total time in voice, goals, top servers and top channels">
  <img src="images/activity.png" width="270" valign="top" alt="Activity tab with a 7-day chart, a 17-week calendar with one day's calls open, and streaks">
  <img src="images/habits.png" width="270" valign="top" alt="Habits tab with time of day, how you spent your time and what you play">
</p>

*Sample stats*

## What it shows

**Overview**

- Total time in voice since you turned it on, and a live timer for the call you're in
- Today, last 7 days, daily average and longest session
- Your daily limit and weekly target, if you've set them
- Your top servers and channels, and who you call in DMs and group chats. Click one to jump to it

**Activity**

- A bar for each of the last 7 days, compared with the week before
- A calendar of the last 17 weeks, like GitHub's contribution graph. Click a day to see its calls: where, when, how long and what you played
- Your current and longest streak of days in voice

**Habits**

- The time of day you're usually in voice
- How much of it you spent muted, deafened, streaming, on camera or alone in the channel
- The games you play during calls. If something there isn't a game, hover over it and press **Hide** to stop counting it

**Recap**

<img src="images/recap.png" width="270" alt="A recap of December with total hours, a circle for each day, the most called person, top server, top game and busiest day">

A picture of your month, with every day as a circle that's bigger the longer you were in voice. Copy it straight into a chat or save it. You'll get a notification when a month ends, which you can turn off in the plugin's settings.

Times are in hours. Hover over one to see it in days.

The clock turns green while you're in a call. You'll get a notification at 24, 50 and 100 hours, then every 100 hours after that. You can turn those off in the plugin's settings.

Press **Goals** to set a daily limit or a weekly target in hours. You'll get a notification when you reach them.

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
- Calls in DMs show the person's name, and group calls show the group's. On the web page they're all grouped together as "Direct calls".
- Games come from your own Discord status, so games you've hidden from it don't show up.
- Each call is saved with its channel, times and games, so you can look back at a day. This stays on your PC and in your backups, and never goes on the web page.
- Stats save every 15 seconds. Time while your PC is asleep isn't counted.
- It only ever tracks you, never the other people in a call. To tell when you're alone, it checks whether anyone other than bots is in the channel, but doesn't save who. The only names it saves are of people you call in DMs and group chats, and those can show up in your recap. If you use more than one Discord account on the same PC, they share one total.
- Nothing gets sent anywhere unless you turn on the web page. Automatic backups go in your OneDrive folder if you have one, so OneDrive syncs those.

## Web page

You can check your stats from your phone or any browser. It's off until you set it up:

1. Click the clock, then **Web page**.
2. Press **Open GitHub** and generate the token. The form is already filled in, and the token can only edit your gists.
3. Paste it into Discord and press **Turn on**, then copy your link.

Your stats go into a secret gist on your own GitHub account, and [the page](https://raghibhaque.github.io/vencord-voicetime/) reads them from there. They update when you leave a call and every 10 minutes during one, as long as Discord is open.

Secret gists aren't private, so anyone with your link can see your stats, and GitHub keeps every past version, which shows when you were in calls. Server, channel and game names are left out unless you switch them on. **Turn off** deletes the gist.

## Backups

Vencord's own backup doesn't include these stats, so VoiceTime backs them up itself. While Discord is open, it saves a copy every hour to a `VoiceTime backups` folder in OneDrive, or in Documents if you don't have OneDrive. It keeps one for each of the last 30 days you used it.

If your stats ever go missing, like after reinstalling Discord, the latest backup loads by itself when the plugin starts.

You can also do it by hand: **Back up** saves your stats to a file you choose, and **Restore** replaces your current stats with the ones in a file.

## Good to know

- The clock and the call timer hook into Discord's own interface, so a Discord update can break them. Your time still gets tracked if that happens.
- Client mods are against Discord's Terms of Service, so use it at your own risk.

## Licence

[GPL-3.0-or-later](LICENSE), same as Vencord.
