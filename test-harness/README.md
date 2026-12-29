# Test Harness

This directory documents the sanitized, publishable testing workflow. The actual Paper server lives under the ignored `servers/` directory and is never committed.

[dependencies.yml](./dependencies.yml) records the collection baseline and the local plugin inventory. The [1MoreBlock runtime](../profiles/1moreblock/README.md#live-runtime) has its own version history. Recipe headers keep the date and runtime used to verify that particular behavior.

## Normal verification loop

1. Run `npm run test:deploy`. This validates every Recipe, backs up the pre-collection test file once, generates one test bundle, and forces every destination to the internal debug channel.
2. Run `discordsrv reload` from the console or in game.
3. Treat any reload warning, missing event class, expression failure, or formatting exception as a failed test.
4. Trigger every Alert variant.
5. Confirm the expected message in the private Discord debug channel.
6. Capture a deliberate Screenshot Example when it helps explain the output.
7. Before publishing, apply the Sanitization Guard so player-facing output uses `global` and staff/audit output uses `staff` or `logs`.
8. Record the exact tested versions and date in the Recipe header.

The maintainer defaults are `servers/Paper-26.2/plugins/DiscordSRV/alerts.yml` and the [configured debug channel](../src/testHarness.ts). Other contributors can set `DISCORDSRV_TEST_ALERTS_PATH` and `DISCORDSRV_TEST_CHANNEL_ID` without editing tracked files. Run `npm run test:restore` to restore the one-time backup, then reload DiscordSRV.

When editing a test bundle by hand, keep numeric channel IDs quoted. DiscordSRV 1.30.5 skips an unquoted numeric `Channel` value with only an Alerts debug message. The generator already writes string IDs. See the [confirmed PyroFishingPro channel comparison](../docs/pyrofishingpro.md#channel-ids-must-be-strings).

A full restart is normally unnecessary. Restart when dependency changes, Paper/DiscordSRV upgrades, or an exception leaves state that a reload cannot cleanly reset.

## Offline checks

Run `npm ci` once for the Node dependencies. Each command below uses the exact Paper API from [collection.yml](../collection.yml), even if other API builds are present. It checks DiscordSRV's `plugin.yml` and manifest against the collection version and the build in [dependencies.yml](./dependencies.yml). The December checks used DiscordSRV 1.30.5 build 49.

The [launcher](./offline-check.mjs) finds installed Oracle JDKs on each run using `/usr/libexec/java_home -F -v 25` and `-v 27` on macOS. On other systems or to select specific installations, set `ONE_MB_BUILD_JAVA_HOME` and `ONE_MB_TEST_JAVA_HOME` to the respective JDK homes. It checks the vendor and major versions, compiles each fixture in a fresh temporary directory with `javac --release 25`, verifies class version 69 and runs it on Oracle Java 27. It never downloads JDKs. These offline checks are separate from `npm run check` and do not send Discord messages.

### AFK title-name regression check

Run `node test-harness/verify-afk-title-names.mjs`. An optional first argument selects another initialized Paper test-server directory. Further arguments replace the default inputs, which cover AFK entry, return, the staged kick and the Live Profile. To include the generated file after `npm run generate`, run `node test-harness/verify-afk-title-names.mjs servers/Paper-26.2 alerts/cmi/afk-enter.yml alerts/cmi/afk-leave.yml staging/cmi/afk-kick.yml profiles/1moreblock/alerts.yml dist/generated/alerts.yml`.

The check compares each title after both DiscordSRV formatting passes and again after the bundled Markdown parser. Only the name should be in inline code. It verifies the CMI nickname, display name and account name fallback order with null, blank and color-only values. Cases include trailing, surrounding and repeated underscores, colored nicknames, backticks, apostrophes, dollar signs and a Bedrock prefix. A restricted context class loader reproduces server-thread visibility so JDK types resolve through `T(...)` while plugin-private classes remain unavailable.

### AFK duration regression check

Run `node test-harness/verify-afk-durations.mjs`. An optional first argument selects another initialized Paper test-server directory. Further arguments replace the default pair of files, the canonical AFK return Recipe and Live Profile. This uses CMI events, DiscordSRV's expression evaluator and both formatting passes.

Durations omit zero units, so 76 minutes and 15 seconds becomes `1h 16m 15s`, exactly one day becomes `1d`, and anything under one second displays as `0s`. Nonbreaking spaces (U+00A0) keep `after` and the duration together when the title wraps. The check covers sub-second truncation, unit boundaries, multi-day absences, and the separators. Existing Screenshot Examples predate the compact titles. Confirm wrapping in Discord when capturing updated examples.

### CMI maintenance regression check

Run `node test-harness/verify-cmi-maintenance.mjs`. An optional first argument selects the Test Server directory and a second selects a different profile YAML. The replay checks the profile and the four staged Recipes separately. It uses Paper player and console command events, simulated sender permissions and CMI state, and DiscordSRV's expression evaluator and embed builder.

It checks the [maintenance commands](../profiles/1moreblock/README.md#cmi-maintenance) for exactly one orange or green notice. Each message line, including multiline reasons, uses a medium heading above the gray status and local time. Help, cancelled commands, unrelated commands, players without permission and non-console server senders must produce no notices. The replay does not run CMI commands or send Discord messages.

### mcMMO booster regression check

Run `node test-harness/verify-mcmmo-boosters.mjs` to replay mcMMO's English broadcast messages. An optional first argument selects the Test Server directory and a second selects the profile YAML. The fixture uses Paper broadcast events, a simulated mcMMO XP event flag and DiscordSRV's expression evaluator and embed builder.

The console and player cases share the same broadcast input. The replay checks the multiplier, progress commands, end title and localized time, including fractional rates and manual resets. Silent restores and unrelated messages should produce no embed. The fixture runs no commands and sends no messages. See the [Live Profile](../profiles/1moreblock/README.md#mcmmo-boosters) for the status of actual Discord delivery.

### mcMMO profile regression check

Run `node test-harness/verify-mcmmo-profile.mjs` with an optional Test Server directory. The check loads the [CMI aliases](../docs/examples/mcmmo-skill-profile.yml) and [candidate Alert](../staging/mcmmo/skill-profile.yml) locally. It uses mcMMO's skill enum, synthetic levels and ranks, and DiscordSRV's expression and embed formatters. It checks all 19 skills, rank gaps, the top 10 count, names with underscores, the cooldown prefix, and rejection of malformed or unrelated commands. It never connects to a database or Discord.

The forwarder and direct alias share a 60-second cooldown. The private `minecraft:tellraw` confirmation carries the player's levels in its hover text. DiscordSRV sees the console command as `tellraw` and reads ranks once in the background. The matching text, skill order and custom emoji names are part of the example. Keep the two files in sync when adapting them. A server without those emoji can substitute Unicode in the embed.

The check simulates command delivery. End-to-end verification still needs CMI, PlaceholderAPI, and a private Discord destination. Use a single copy of each alias and replace the old broadcast list to avoid duplicates.

### Jobs profile regression check

Run `node test-harness/verify-jobs-profile.mjs` with an optional Test Server directory. The check loads the [CMI alias](../docs/examples/jobs-player-profile.yml) and [Jobs profile Alert](../staging/jobs/player-profile.yml). It replays the private confirmation using synthetic Jobs data and DiscordSRV's expression and embed formatters.

The check covers zero through twelve jobs, individual caps, whole points, player names with underscores and a Bedrock prefix. It verifies the short list for up to three jobs and the order and balance of both columns from four jobs onward. Unrelated commands, including the mcMMO confirmation, and missing profiles must produce no embed. The alias keeps its 60-second cooldown and only issues one command. A live delivery check still needs CMI, Jobs Reborn and DiscordSRV.

`npm run check` also matches the Jobs, balance, account and fishing confirmations to their respective Live Profile entries. It requires a single private command per alias and checks all seven fishing hover labels and placeholders in order. The comparisons account for the [documented currency and color differences](../profiles/1moreblock/README.md#balance-account-and-fishing-reports).

### Fishing-results regression check

Run `node test-harness/verify-pyrofishingpro.mjs /path/to/PyroFishingPro.jar` with the initialized Test Server. An optional second argument selects another server directory. The local JAR is `servers/Paper-26.2/plugins/PyroFishingPro-4.9.32.jar`. Its internal version is 4.9.31.

The same command accepts PyroFishingPro 4.9.35 and 4.9.36 JARs. Their tournament end event takes a leaderboard argument. The fixture supplies an empty map because the podium uses the winners captured in the private message.

The check compares the rare catch, tournament start and results Recipes with `profiles/1moreblock/alerts.yml`. It checks the compact layouts, localized timestamps, tier filter, optional Hotspot label and names with underscores or Bedrock prefixes. It reads DiscordSRV's version from the loaded JAR to exercise the [formatter differences](../docs/pyrofishingpro-tournament-results.md#offline-checks-2026-12-25) for styled fish and tournament names.

The [recorded tournament event order](../docs/pyrofishingpro-tournament-results.md) is replayed against both copies of the results Alert. At the end event the placeholders still hold previous winners. A successful private message then carries the current winners. One case overwrites the placeholders again before rendering. Each completed case must produce exactly one correct podium. Empty standings and a no-rewards stop must produce none. The replay uses real event classes and DiscordSRV expressions with static placeholders. It cannot verify live scheduling or network delivery.

## Safety boundary

Never copy bot configuration, tokens, accounts, logs, databases, worlds, player data, JARs, or other generated state into this directory. Document dependencies by name, version and official source where available.
