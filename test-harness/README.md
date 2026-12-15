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

The maintainer defaults are `servers/Paper-26.2/plugins/DiscordSRV/alerts.yml` and debug channel `1266102649825001543`. Other contributors can set `DISCORDSRV_TEST_ALERTS_PATH` and `DISCORDSRV_TEST_CHANNEL_ID` without editing tracked files. Run `npm run test:restore` to restore the one-time backup, then reload DiscordSRV.

When editing a test bundle by hand, keep numeric channel IDs quoted. DiscordSRV 1.30.5 skips an unquoted numeric `Channel` value with only an Alerts debug message. The generator already writes string IDs. See the [confirmed PyroFishingPro channel comparison](../docs/pyrofishingpro.md#channel-ids-must-be-strings).

A full restart is normally unnecessary. Restart when dependency changes, Paper/DiscordSRV upgrades, or an exception leaves state that a reload cannot cleanly reset.

## Offline checks

Run `npm ci` once for the Node dependencies. Each command below uses the exact Paper API from [collection.yml](../collection.yml), even if other API builds are present. It checks DiscordSRV's `plugin.yml` and manifest against the collection version and the build in [dependencies.yml](./dependencies.yml). The December checks used DiscordSRV 1.30.5 build 49.

The [launcher](./offline-check.mjs) finds installed Oracle JDKs on each run using `/usr/libexec/java_home -F -v 25` and `-v 27` on macOS. On other systems or to select specific installations, set `ONE_MB_BUILD_JAVA_HOME` and `ONE_MB_TEST_JAVA_HOME` to the respective JDK homes. It checks the vendor and major versions, compiles each fixture in a fresh temporary directory with `javac --release 25`, verifies class version 69 and runs it on Oracle Java 27. It never downloads JDKs. These offline checks are separate from `npm run check` and do not send Discord messages.

### AFK title-name regression check

Run `node test-harness/verify-afk-title-names.mjs`. An optional argument selects another initialized Paper test-server directory. The check reads the two canonical AFK Recipes and uses the local DiscordSRV JAR and Paper libraries.

It checks complete titles such as `💤 Alex is AFK` and `👋 Alex is back after 1h 12m 47s` through both DiscordSRV formatting passes and the bundled Discord Markdown parser. The AFK reason field shows `Automatic`, `Manual`, or `Manual · <reason>`. The title check covers long names, surrounding and repeated underscores, Minecraft-colored nicknames, apostrophes, and dollar signs. It verifies that underscores remain visible and names do not become italic. A restricted context class loader reproduces server-thread visibility so JDK types resolve through `T(...)` while plugin-private classes remain unavailable.

### AFK duration regression check

Run `node test-harness/verify-afk-durations.mjs`. An optional first argument selects another initialized Paper test-server directory. Further arguments replace the default pair of files, the canonical AFK return Recipe and Live Profile. This uses CMI events, DiscordSRV's expression evaluator and both formatting passes.

Durations omit zero units, so 76 minutes and 15 seconds becomes `1h 16m 15s`, exactly one day becomes `1d`, and anything under one second displays as `0s`. Nonbreaking spaces (U+00A0) keep `after` and the duration together when the title wraps. The check covers sub-second truncation, unit boundaries, multi-day absences, and the separators. Existing Screenshot Examples predate the compact titles. Confirm wrapping in Discord when capturing updated examples.

### mcMMO booster regression check

Run `node test-harness/verify-mcmmo-boosters.mjs` to replay mcMMO's English broadcast messages. An optional first argument selects the Test Server directory and a second selects the profile YAML. The fixture uses Paper broadcast events, a simulated mcMMO XP event flag and DiscordSRV's expression evaluator and embed builder.

The console and player cases share the same broadcast input. The replay checks the multiplier, progress commands, end title and localized time, including fractional rates and manual resets. Silent restores and unrelated messages should produce no embed. The fixture runs no commands and sends no messages. See the [Live Profile](../profiles/1moreblock/README.md#mcmmo-boosters) for the status of actual Discord delivery.

### Fishing-results regression check

Run `node test-harness/verify-pyrofishingpro.mjs /path/to/PyroFishingPro.jar` with the initialized Test Server. An optional second argument selects another server directory. The local JAR is `servers/Paper-26.2/plugins/PyroFishingPro-4.9.32.jar`. Its internal version is 4.9.31.

The same command accepts a PyroFishingPro 4.9.35 JAR. That version's tournament end event takes a leaderboard argument. The fixture supplies an empty map because the podium uses the winners captured in the private message.

The check compares the rare catch, tournament start and results Recipes with `profiles/1moreblock/alerts.yml`. It checks the compact layouts, localized timestamps, tier filter, optional Hotspot label and names with underscores or Bedrock prefixes.

The [recorded tournament event order](../docs/pyrofishingpro-tournament-results.md) is replayed against both copies of the results Alert. At the end event the placeholders still hold previous winners. A successful private message then carries the current winners. One case overwrites the placeholders again before rendering. Each completed case must produce exactly one correct podium. Empty standings and a no-rewards stop must produce none. The replay uses real event classes and DiscordSRV expressions with static placeholders. It cannot verify live scheduling or network delivery.

## Safety boundary

Never copy bot configuration, tokens, accounts, logs, databases, worlds, player data, JARs, or other generated state into this directory. Document dependencies by name, version and official source where available.
