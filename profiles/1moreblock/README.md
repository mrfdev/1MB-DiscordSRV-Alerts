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

For recovery, restore the matching private copies of `plugins/CMI/Settings/ChatFilter.yml`, `plugins/CMI/CustomAlias/1MB-cfban.yml` and `plugins/CMI/CustomAlias/1MB-cfreview.yml` alongside this profile. Keep the aliases console-only. Recheck the silent-rule exclusion in `/cfbanstaff` if its ChatFilter pattern changes. After reloading CMI and DiscordSRV, verify that all 41 Alerts register.

Local Paper tests used synthetic players for chat, private messages, bans and mute handling. Separate test posts verified the Discord layouts without punishing a live player.

## Public alert layouts

The [public alert style guide](../../docs/public-alert-style.md) records the shared colors, compact titles and gray subtext used in the player-facing embeds.

- Player and console broadcasts share a gold border and the 📢 Server announcement header. A fenced `md` block highlights the message. The smaller native footer shows the sender and local time.
- Maintenance shows the CMI reason while joining is paused and a green welcome when the server reopens.
- XP boosters put the multiplier or “mcMMO XP is back to normal” in the title. The gray line lists progress commands at the start and the reader's local time at the end.
- The mcMMO power-level Alert shows three leading skills every 25 levels. Every 100 levels it adds the full profile. Every 1,000 it also replaces the trophy with a crown. These are variations of a single Alert. The standalone skill-level Recipe uses a different trigger condition.
- Public market messages keep the quantity, item and price together. A custom item still shows its base material. The subtext identifies the seller or both trading partners.
- Discord links and nickname changes use blue with the player's head and the new account mention or nickname.

## mcMMO boosters

1MB Library Boosters handles both console and player `/rate start mcmmo 1m 2` commands. It dispatches `xprate` internally, so DiscordSRV's command triggers miss that step. The Live Profile listens for mcMMO's [Paper broadcast events](https://jd.papermc.io/paper/26.3/org/bukkit/event/server/BroadcastMessageEvent.html). Keep the standalone `/xprate` [start](../../alerts/mcmmo/xp-rate-start.yml) and [stop](../../alerts/mcmmo/xp-rate-stop.yml) Recipes out of this profile to avoid duplicate posts.

The start and end Alerts match the English messages `Global XP Rate is now 2x` (with a variable multiplier) and `mcMMO Event Over!`. Keep mcMMO event broadcasts and `mcmmo.announce-on-rate-start` enabled. The synchronous checks read mcMMO's XP event flag before reset clears it. Silent restores, unrelated broadcasts and individual skill rate messages are excluded. Recheck the text and flag timing after changing mcMMO versions or language files.

On 2026-12-15, the maintainer confirmed that a one-minute console boost produced both the start and expiry messages in `#server-chat`. That test preceded the two-line layout. The [offline replay](../../test-harness/README.md#mcmmo-booster-regression-check) checks the current start and end embeds. The new layout and delivery after an in-game command still need confirmation in Discord.

## AFK and broadcasts

The [AFK entry](../../alerts/cmi/afk-enter.yml) uses orange (`#E89138`) and a short title like “💤 Alex is AFK”. The [return](../../alerts/cmi/afk-leave.yml) uses green (`#3BA55D`) and “👋 Alex is back after 1h 12m 47s”. The reason field distinguishes automatic AFK from manual AFK and includes a custom reason when given. The embedded AFK headers retain the September test versions.

The [console broadcast](../../alerts/cmi/broadcast-console-command.yml) listens for `ServerCommandEvent` from the server console. Both `cmi broadcast <message>` and `bc <message>` reached Discord on 2026-12-12. The [player Alert](../../staging/cmi/broadcast-player-command.yml) uses `PlayerCommandPreprocessEvent` and checks `cmi.command.broadcast` separately.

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
| [Tournament start](../../staging/pyrofishingpro/tournament-start.yml) | `004` | 2026-12-14 | Green border, tournament name and a short invitation |
| [Tournament results](../../staging/pyrofishingpro/tournament-results.yml) | `004` | 2026-12-14 | Green border, tournament name and a medal row with the winner in bold |
| [Rare fish catch](../../staging/pyrofishingpro/rare-fish-catch.yml) | `003` | 2026-12-15 | Aqua border and a large “🎣 Player caught Fish!” title. Tier, optional Hotspot bonus and local time sit below. |

These layout changes only require `/discord reload` when the results relay is already installed. The [offline checks](../../test-harness/README.md#fishing-results-regression-check) compare all three Alerts with their Recipes. The podium seen in Discord on 2026-12-12 used the previous three-field layout.

## Fishing-results installation

The [results guide](../../docs/pyrofishingpro-tournament-results.md) covers the timing tests and recovery steps.

The 2026-10-14 fishing-results correction was written to the live server files at the maintainer's request: DiscordSRV `config.yml`, DiscordSRV `alerts.yml`, and PyroFishingPro `tournaments.yml`. The live fishing-results Alert matches the definition in this profile. The new Alert replaces the old end-event Alert, which read the previous tournament's winner placeholders. The maintainer subsequently ran `discord reload` and restarted the server; startup completed at 08:37 Europe/Amsterdam on 2026-10-14.

The October post-restart check confirmed that all three files remained intact, all four Pyro end commands were in order, and exactly one captured-results Alert targeted `global`. DiscordSRV registered 38 Alerts at that time. The `onemb` provider registered successfully and the three static fishing placeholders were enabled without duplicate keys. The bot had permission to view and send in `#logs-debug` and send embeds in public `#server-chat`.

The October installation used `live-1mb-3.14.1-mc-26.3`. Its original files were backed up under `backups/codex-fishing-results-20261014T062947416015Z/` within that runtime, preserving the `plugins/` paths. The configuration below records the installed edits for recovery.

Use the existing `#logs-debug` channel (`1266102649825001543`) for helper messages. Append this entry at the end of DiscordSRV's existing `Channels:` section in `config.yml`, preserving `global`, all other mappings, and their order:

```yaml
  pfp-results: '1266102649825001543'
```

`pfp-results` is the configuration key used by the Alert to recognize helper messages. It points to the existing `#logs-debug` channel; no new Discord channel is needed. The podium embed keeps `Channel: global`, which sends it to public `#server-chat`.

In PyroFishingPro's `tournaments.yml`, append this final entry under `Settings.Commands.StopCommands`, after the three existing `_placeholders set fishing pfp_*` commands. Preserve other end commands:

```yaml
      - 'discordsrv broadcast #1266102649825001543 [PFP-PLACEHOLDERS-v1]|%name%|%onemb_pfp_first%|%onemb_pfp_second%|%onemb_pfp_third%'
```

For future recovery, reload DiscordSRV from the server console after restoring its mapping and Alerts.

```text
discord reload
```

Keep the three existing placeholders and their update commands. A change to `tournaments.yml` takes effect at the next planned server restart. The maintainer reported that `fish reload` did not load this edit. Podium announcements pause if DiscordSRV loads the replacement Alert before Pyro loads the final command.
