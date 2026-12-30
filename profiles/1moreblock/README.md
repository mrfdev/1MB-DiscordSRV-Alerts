# 1MoreBlock Live Profile

`alerts.yml` is an exact recovery-ready copy of the Alert file maintained for the 1MoreBlock.com live server. It intentionally includes server-specific Discord channel IDs and tailored behavior.

This profile:

- Is public for review, fixes, versioning, and emergency restoration.
- Is not sanitized or generalized.
- Is not recommended for installation on another server.
- Is excluded from the release ZIP, generated reusable `alerts.yml`, and searchable public catalog.
- Is the only file that may be copied from the private Test Server into this repository.

No DiscordSRV bot configuration, account links, credentials, logs, worlds, databases, plugin JARs, or other server runtime data may be added here.

## Live runtime

On 2026-12-30, [compact CMI broadcasts](#afk-and-broadcasts) kept the total at **48 Alerts**. The offline replay used Paper 26.4.1 build 94 and DiscordSRV 1.30.6 build 50. Only DiscordSRV needs a reload for this change.

On 2026-12-28 (server time), 1MoreBlock **3.15.0** moved to **48 Alerts** with [compact Jobs](#jobs-profile) and the [balance, account and fishing reports](#balance-account-and-fishing-reports). Reload DiscordSRV first and check that 48 Alerts register, then reload CMI. The local replay used Paper 26.4.1 build 91, DiscordSRV 1.30.6 build 50 and CMI 9.8.12.3.

On 2026-12-27, the [Jobs profile](#jobs-profile) brought the live file on 1MoreBlock **3.14.12** to **45 Alerts**.

On 2026-12-25, the [mcMMO skill profile](#mcmmo-skill-profile) brought the live file to **44 Alerts**.

Earlier that day, the [AFK title update](#afk-and-broadcasts) kept **43 Alerts**. The offline replay used the live versions of Paper (26.4.1 build 90), DiscordSRV (1.30.6 build 50) and CMI (9.8.12.3).

The same day's [market and mcMMO](#public-alert-layouts), [fishing](#fishing-alerts) and private quit updates keep underscores visible. The private logs put the account name, nickname and quit text in inline code. Their nickname fields read the display name directly because DiscordSRV escapes `{displayname}` in field values before Discord renders the backticks.

On 2026-12-22, the [maintenance update](#cmi-maintenance) brought the file on 1MoreBlock **3.14.11** to **43 Alerts**.

On 2026-12-21, this profile matched the **41 Alerts** in `plugins/DiscordSRV/alerts.yml` on 1MoreBlock **3.14.10**. The table lists the installed versions on that date. Individual Recipe headers record the runtime and date of their own verification. The [local Test Server](../../test-harness/dependencies.yml) has its own dependencies.

| Component | Installed version |
|---|---|
| Paper | 26.3 build 277 (`1f0289c`) |
| Oracle Java | 27.0.1.1 |
| DiscordSRV | 1.30.5 build 49 (`DiscordSRV-Build-1.30.5.jar`, revision `da9e027f`) |
| CMI / CMILib | 9.8.12.3 / 1.6.1.6 |
| CoreProtect | 25.2 |
| PlaceholderAPI | 2.12.4-DEV-270 |
| 1MB Library Core / Placeholders / Boosters | 1.0.4-896 each |
| PyroFishingPro / PyroLib | 4.9.35 / 1.6.0 |
| Jobs Reborn | 5.2.6.7 |
| mcMMO | 2.3.003 |
| LuckPerms | 5.5.96 |

On 2026-12-12, DiscordSRV registered 39 Alerts on Paper 26.3 build 273 (`f9a9898`) with CMI 9.8.12.1, CMILib 1.6.1.4 and 1MB Library Core and Placeholders 1.0.4-881. The [booster update](#mcmmo-boosters) combined two end Alerts into one.

## CMI moderation

On 2026-12-21 the Live Profile went from 38 to 41 Alerts. Two `CMIPlayerBanEvent` Alerts now report permanent and temporary bans to `#logs-punishments`, including player, console, ChatFilter and silent (`-s`) bans. Keep the command Alert for `/unban` only. Adding `/ban` back would duplicate reports.

The red and orange embeds in `#team-mods-2026` include one flagged line and a block of in-game review commands. This can include a private message. Check that the destination is restricted to moderators and admins before enabling these Alerts. The punishment notices omit the flagged line.

- **Red** follows a recent, confirmed permanent ChatFilter ban. Staff review earlier public messages and remove any that still need cleanup. If the cached profile or matching ban is unavailable, the red notice is suppressed. The ban event still reports independently.
- **Orange** requests a review. The CMI alias preserves existing mutes and sends a separate punishment notice through DiscordSRV only after confirming a new five-minute shadowmute. A review alone does not confirm a mute.

For recovery, restore the matching private copies of `plugins/CMI/Settings/ChatFilter.yml`, `plugins/CMI/CustomAlias/1MB-cfban.yml` and `plugins/CMI/CustomAlias/1MB-cfreview.yml` alongside this profile. Keep the aliases console-only. Recheck the silent-rule exclusion in `/cfbanstaff` if its ChatFilter pattern changes. After reloading CMI and DiscordSRV, verify the [current Alert count](#live-runtime).

Local Paper tests used synthetic players for chat, private messages, bans and mute handling. Separate test posts verified the Discord layouts without punishing a live player.

## CMI maintenance

The four maintenance Alerts use `global`, mapped to `#server-chat`. Use the commands below in the server console. In game, add a leading `/` and use an account with CMI maintenance permission.

| Command | Discord result |
|---|---|
| `cmi maintenance true Updating 1MB to 3.14.11` | Orange maintenance notice with the new reason |
| `cmi maintenance false` | Green reopening notice |
| `cmi maintenance` | Toggle, reusing CMI's saved reason when enabling |
| `cmi maintenance hi` | Toggle, showing “hi” when enabling |
| `cmi maintenance?` or `cmi maintenance ?` | No announcement |

DiscordSRV handles these events before CMI runs the command. Keep `Async: false` so a toggle reads the current state before CMI reverses it. Explicit states take precedence. The orange notice uses the command's reason first because CMI still holds the previous message at that point. Cancelled commands are skipped.

On 2026-12-22, the maintainer confirmed that both player and console commands reached `#server-chat` and approved the medium Markdown heading (`## `) above the gray status and time. The [offline replay](../../test-harness/README.md#cmi-maintenance-regression-check) checked the updated embeds with DiscordSRV 1.30.5 build 49 and the Paper 26.3 build 277 API.

**Recovery note.** On DiscordSRV 1.30.6, the installed maintenance alerts can show extra backslashes before Markdown characters and braces. Use plain text for maintenance reasons on this snapshot. The staged [player](../../staging/cmi/maintenance-enabled-player-command.yml) and [console](../../staging/cmi/maintenance-enabled-console-command.yml) alerts handle both formatter versions. They passed offline replay on 1.30.5 and 1.30.6 and await live verification.

## Public alert layouts

The [public alert style guide](../../docs/public-alert-style.md) records the shared colors, compact titles and gray subtext used in the player-facing embeds.

- Player and console broadcasts share a gold border, a highlighted message and a footer with the sender and local time. A leading `!` hides the avatar and 📢 Server announcement header.
- Maintenance shows the CMI reason while joining is paused and a green welcome when the server reopens.
- XP boosters put the multiplier or “mcMMO XP is back to normal” in the title. The gray line lists progress commands at the start and the reader's local time at the end.
- The mcMMO power-level Alert shows the display name in inline code and three leading skills every 25 levels. Every 100 levels it adds the full profile. Every 1,000 it also replaces the trophy with a crown. These are variations of a single Alert. The standalone skill-level Recipe uses a different trigger condition.
- Public market listings and purchases use a small Markdown heading (`### `) for the quantity, item and price. A custom item still shows its base material. The gray line shows the seller or both trading partners in inline code.
- Discord links and nickname changes use blue with the player's head and the new account mention or nickname.

## mcMMO skill profile

`/mcmmo discord` forwards to `/mcstats discord`. Both share a 60-second cooldown. The [profile Alert](../../staging/mcmmo/skill-profile.yml) listens for CMI's private console-issued `minecraft:tellraw` confirmation. The hover text contains power and 19 levels. DiscordSRV reads ranks once in the background and sends a gold embed to `#server-chat` with 17 ranked skills, Smelting, Salvage and a top 10 count.

For recovery, keep the forwarder in `plugins/CMI/CustomAlias/CustomAlias.yml` and replace only the `mcstats discord` command list in `plugins/CMI/CustomAlias/1MB-discord.yml` using the [matching aliases](../../docs/examples/mcmmo-skill-profile.yml). Leaving the 12 old broadcasts in place would duplicate the report. The [offline replay](../../test-harness/README.md#mcmmo-profile-regression-check) passed with mcMMO 2.3.003. Live delivery awaits confirmation.

## Jobs profile

`/jobs discord` shares one gold embed in `#server-chat` after CMI's 60-second cooldown. The [Jobs Alert](../../staging/jobs/player-profile.yml) matches the private console confirmation, looks up the online player's UUID and reads the cached Jobs profile on the server thread. It shows total levels, every joined job and its individual cap, the player's job limit, whole Jobs points and a trophy for each maxed job. Players without jobs see a suggestion to try `/jobs browse`.

One to three jobs appear in a short list. For four or more, the Alert divides the jobs between two inline fields, keeping each level next to its job name if the client stacks the columns. The [matching alias](../../docs/examples/jobs-player-profile.yml) in `plugins/CMI/CustomAlias/1MB-discord.yml` stays the same for both layouts. The [offline replay](../../test-harness/README.md#jobs-profile-regression-check) covers zero through twelve jobs.

## Balance, account and fishing reports

Each command has its own 60-second cooldown and triggers one public embed through a private CMI confirmation. To restore the aliases, replace only the corresponding command lists from the [CMI examples](../../docs/examples/discord-profiles.yml). Keep the confirmation text, color and fishing hover labels in sync with the Alerts.

| Command | File under `plugins/CMI/CustomAlias/` | Report |
|---|---|---|
| [`/baltop discord`](../../staging/cmi/balance-leaderboard.yml) | `1MB-discord-baltop.yml` | Up to ten cached CMI balances, with medals for the first three players. |
| [`/account discord`](../../staging/cmi/account-balances.yml) | `1MB-discord.yml` | CMI money, PyroWelcomesPro points, vote points and Jobs points. Missing welcome or vote point strings show as unavailable. |
| [`/fish discord`](../../staging/pyrofishingpro/fishing-profile.yml) | `1MB-discord.yml` | PyroFishingPro stats, mcMMO fishing level and rank, and the Fisherman job. The rank lookup runs in the background. |

Every active job on this server has a positive level cap. A zero Fisherman cap means the player has no current Fisherman job, even if Jobs remembers a previous level. Recheck that assumption before enabling uncapped jobs.

The installed balance reports use DiscordSRV 1.30.6's handling of dollar signs. For 1.30.5, use the staged balance Recipes linked above. They protect currency amounts during formatting. The staged account and fishing reports also use the [shared palette](../../docs/public-alert-style.md). The recovery file retains the installed colors.

## mcMMO boosters

1MB Library Boosters handles both console and player `/rate start mcmmo 1m 2` commands. It dispatches `xprate` internally, so DiscordSRV's command triggers miss that step. The Live Profile listens for mcMMO's [Paper broadcast events](https://jd.papermc.io/paper/26.3/org/bukkit/event/server/BroadcastMessageEvent.html). Keep the standalone `/xprate` [start](../../alerts/mcmmo/xp-rate-start.yml) and [stop](../../alerts/mcmmo/xp-rate-stop.yml) Recipes out of this profile to avoid duplicate posts.

The start and end Alerts match the English messages `Global XP Rate is now 2x` (with a variable multiplier) and `mcMMO Event Over!`. Keep mcMMO event broadcasts and `mcmmo.announce-on-rate-start` enabled. The synchronous checks read mcMMO's XP event flag before reset clears it. Silent restores, unrelated broadcasts and individual skill rate messages are excluded. Recheck the text and flag timing after changing mcMMO versions or language files.

On 2026-12-15, the maintainer confirmed that a one-minute console boost produced both the start and expiry messages in `#server-chat`. That test preceded the two-line layout. The [offline replay](../../test-harness/README.md#mcmmo-booster-regression-check) checks the current start and end embeds. The new layout and delivery after an in-game command still need confirmation in Discord.

## AFK and broadcasts

The [AFK entry](../../alerts/cmi/afk-enter.yml) uses orange (`#E89138`) and a short title like “💤 `Alex_` is AFK”. The [return](../../alerts/cmi/afk-leave.yml) uses green (`#3BA55D`) and “👋 `Alex_` is back after 1h 12m 47s”. The reason field distinguishes automatic AFK from manual AFK and includes a custom reason when given. The embedded AFK headers retain the September test versions.

Both titles use the CMI nickname, then the player's display name, then the account name. They skip blank or color-only names. Inline code keeps the underscores literal across both DiscordSRV formatting passes. The [offline title check](../../test-harness/README.md#afk-title-name-regression-check) covers both single and repeated underscores.

The [console broadcast](../../alerts/cmi/broadcast-console-command.yml) listens for `ServerCommandEvent` from the server console. Both `cmi broadcast <message>` and `bc <message>` reached Discord on 2026-12-12. The [player Alert](../../staging/cmi/broadcast-player-command.yml) uses `PlayerCommandPreprocessEvent` and checks `cmi.command.broadcast` separately.

Both Alerts recognize `cmi broadcast`, `cmi bc`, `broadcast` and `bc`. Add a leading slash in game. DiscordSRV checks the start of the message after the command and skips empty messages, including a lone `!`.

| Example | Discord header | Highlighted message |
|---|---|---|
| `cmi broadcast Hello!` | Avatar and 📢 Server announcement | `Hello!` |
| `/bc !Happy New Year !!!` | Hidden | `Happy New Year !!!` |
| `cmi bc !!Hello` | Hidden | `!Hello` |

On 2026-12-15, the maintainer confirmed the console layout in Discord. The announcement appeared in blue inside the code block, with “Posted by Console” and the local time in a smaller white footer. The player layout has passed an offline replay and still needs confirmation in Discord.

## Public join and leave messages

The global `PlayerJoinEvent` uses `Embed.Author.ImageUrl` with `{embedavatarurl}` to put the player head before the ➡️ arrow and name. The green join embed shows world, game mode and Discord account above a full-width grey player count. Keep `MinecraftPlayerJoinMessage.Enabled` disabled in DiscordSRV's `messages.yml` to avoid duplicate regular joins.

The first-time welcome and departure are built into DiscordSRV. For recovery, keep both enabled in `messages.yml` with `Embed.Author.ImageUrl` set to `%embedavatarurl%` and these values from 12 December 2026.

| Message | Embed.Color | Embed.Author.Name |
|---|---|---|
| `MinecraftPlayerFirstJoinMessage` | `#3BA55D` | `➡️ %username% joined the server for the first time` |
| `MinecraftPlayerLeaveMessage` | `#E89138` | `⬅️ %username% left the server` |

## Fishing alerts

These three classic embeds use 🎣 and a grey line with the time in each reader's time zone. The tournaments show the date and time. Rare catches show only the time to keep the player and fish prominent. Discord highlights the timestamp.

| Recipe | Build | Installed | Layout |
|---|---|---|---|
| [Tournament start](../../staging/pyrofishingpro/tournament-start.yml) | `005` | 2026-12-25 | Green border, tournament name and a short invitation |
| [Tournament results](../../staging/pyrofishingpro/tournament-results.yml) | `005` | 2026-12-25 | Green border, tournament name and a medal row with all three player names in inline code |
| [Rare fish catch](../../staging/pyrofishingpro/rare-fish-catch.yml) | `004` | 2026-12-25 | Aqua border and a large “🎣 `Player` caught Fish!” title. Tier, optional Hotspot bonus and local time sit below. |

These layout changes only require `/discord reload` when the results relay is already installed. The [offline checks](../../test-harness/README.md#fishing-results-regression-check) compare all three Alerts with their Recipes. The podium seen in Discord on 2026-12-12 used the previous three-field layout.

## Fishing-results installation

The [results guide](../../docs/pyrofishingpro-tournament-results.md) covers the timing tests and recovery steps.

The 2026-10-14 fishing-results correction was written to the live server files at the maintainer's request: DiscordSRV `config.yml`, DiscordSRV `alerts.yml`, and PyroFishingPro `tournaments.yml`. The live fishing-results Alert matches the definition in this profile. The new Alert replaces the old end-event Alert, which read the previous tournament's winner placeholders. The maintainer subsequently ran `discord reload` and restarted the server; startup completed at 08:37 Europe/Amsterdam on 2026-10-14.

The October post-restart check confirmed that all three files remained intact, all four Pyro end commands were in order, and exactly one captured-results Alert targeted `global`. DiscordSRV registered 38 Alerts at that time. The `onemb` provider registered successfully and the three static fishing placeholders were enabled without duplicate keys. The bot had permission to view and send in `#logs-debug` and send embeds in public `#server-chat`.

The October installation used `live-1mb-3.14.1-mc-26.3`. Its original files were backed up under `backups/codex-fishing-results-20261014T062947416015Z/` within that runtime, preserving the `plugins/` paths. The configuration below records the installed edits for recovery.

Use the existing `#logs-debug` channel for helper messages. Replace `LOGS_DEBUG_ID` in both examples with that channel's numeric ID. See [the test harness default](../../src/testHarness.ts) for the recorded value. Append the following entry to the `Channels:` section in DiscordSRV's `config.yml`, preserving `global`, the other mappings and their order.

```yaml
  pfp-results: 'LOGS_DEBUG_ID'
```

`pfp-results` is the configuration key used by the Alert to recognize helper messages. It points to the existing `#logs-debug` channel; no new Discord channel is needed. The podium embed keeps `Channel: global`, which sends it to public `#server-chat`.

In PyroFishingPro's `tournaments.yml`, append this final entry under `Settings.Commands.StopCommands`, after the three existing `_placeholders set fishing pfp_*` commands. Preserve other end commands:

```yaml
      - 'discordsrv broadcast #LOGS_DEBUG_ID [PFP-PLACEHOLDERS-v1]|%name%|%onemb_pfp_first%|%onemb_pfp_second%|%onemb_pfp_third%'
```

For future recovery, reload DiscordSRV from the server console after restoring its mapping and Alerts.

```text
discord reload
```

Keep the three existing placeholders and their update commands. A change to `tournaments.yml` takes effect at the next planned server restart. The maintainer reported that `fish reload` did not load this edit. Podium announcements pause if DiscordSRV loads the replacement Alert before Pyro loads the final command.
