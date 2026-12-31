# 1MB DiscordSRV Alerts

A curated, tested collection of DiscordSRV Alerts for modern Paper servers, including Alerts developed, evaluated, or used on the [1MoreBlock.com](https://1moreblock.com/) Minecraft server.

The collection turns years of standalone snippets, live-server configurations, community contributions, and experiments into consistent Alert Recipes that are searchable, credited, versioned, and tested.

## Browse the collection

- [Search the Alert catalog](https://mrfdev.github.io/1MB-DiscordSRV-Alerts/) in the default Night view or [open Classic view](https://mrfdev.github.io/1MB-DiscordSRV-Alerts/?theme=classic)
- Browse verified Recipes under [`alerts/`](./alerts/)
- Reuse the [public alert colors and compact layouts](./docs/public-alert-style.md)
- Download the latest release ZIP or generated `alerts.yml` from [Releases](https://github.com/mrfdev/1MB-DiscordSRV-Alerts/releases)

The catalog follows verified Recipes on `main`. Release downloads are snapshots and can lag behind the catalog.

**Simulated Discord previews** use fictional examples. For console broadcasts, compare `bc Hello!` and `bc !Hello!` to see how the leading `!` removes the announcement header while keeping the message and footer. Screenshots from earlier tests are labeled separately.

## Tested versions

The [collection baseline](./collection.yml) records the runtime used for the initial release.

- Paper 26.2 build 120
- Java 25
- DiscordSRV 1.30.5 Alerts v1

Check each Recipe's header for its tested Paper build, Java and DiscordSRV versions, required plugins and verification date. See the [Test Server dependencies](./test-harness/dependencies.yml) for local checks and the [1MoreBlock runtime](./profiles/1moreblock/README.md#live-runtime) for the deployed versions. Installing a newer plugin does not reverify every Recipe.

Choose a plugin version under **All tested versions** to find exact matches in the Recipe records. Compatibility with other versions is unknown.

## Install one Alert Recipe

1. Back up `plugins/DiscordSRV/alerts.yml`.
2. Open a Recipe in the [catalog](https://mrfdev.github.io/1MB-DiscordSRV-Alerts/) and check its required plugins and tested versions.
3. Use **Copy entry** and paste at the end of your existing `Alerts:` list, matching the indentation. If you're working from `alerts/<plugin>/`, copy the single list entry below `Alerts:`. **Copy full YAML** and **Download Recipe** include the top-level key for a standalone file.
4. Map the Recipe's logical `global`, `staff`, or `logs` channel in DiscordSRV's `config.yml`, or deliberately change the Recipe for your server.
5. Run `discordsrv reload` and check the console for errors.
6. Trigger the event and confirm the Discord output before relying on it.

Alert conditions and expressions are trusted executable configuration. Review imported or modified expressions instead of installing unfamiliar files blindly.

## Build your own alerts.yml

Select verified Recipes in the catalog and choose **Build alerts.yml**. Use **Add both to builder** for pairs such as AFK enter and leave. The builder keeps your selection as you search or change filters. Review the plugin versions tested for each Recipe and map `staff` and `logs` to private Discord channels.

- **Existing file** copies the selected entries with their credits and indentation. Paste them into your existing `Alerts:` list.
- **New file** previews the selected Recipes under one `Alerts:` key. Use **Copy full YAML** or **Download alerts.yml**. The download always contains a standalone file.
- **Copy selection link** shares public Recipe IDs and the chosen view. Opening a link loads the current Recipes in catalog order. The builder skips unavailable IDs and shows a warning. Keep a downloaded file if you need the exact YAML from today.

The builder runs in your browser and never needs your server configuration. If clipboard access is blocked, copy the selected text manually. Back up your file before editing, then reload and test each alert as above.

## Install the complete collection

Each GitHub release provides:

- A ZIP containing every verified Recipe under its plugin directory.
- A generated `alerts.yml` containing the reusable collection merged beneath one top-level `Alerts:` key.

The complete file excludes the exact 1MoreBlock Live Profile and player-IP reporting. It is a convenience download, not a recommended preset for every server: review its events, channels, permissions, plugin requirements, message volume, and performance before use.

## 1MoreBlock Live Profile

[`profiles/1moreblock/alerts.yml`](./profiles/1moreblock/alerts.yml) is the exact recovery-ready file maintained for the 1MoreBlock.com live server. It intentionally contains server-specific Discord channel IDs and tailored behavior. It is public for versioning and recovery, but it is not a general-purpose configuration and is never included in collection downloads.

No bot configuration, token, account links, server logs, worlds, databases, JARs, or other runtime data belong in this repository.

## Repository layout

```text
alerts/                  verified current Alert Recipes
staging/                 candidates awaiting runtime verification
research/sources.yml     link-only external discoveries
profiles/1moreblock/     exact public 1MoreBlock alerts.yml and recovery notes
screenshots/             real tested Discord output examples
test-harness/            sanitized testing documentation and helpers
site/                    static catalog source
servers/                 private local test runtime, always ignored
```

## Contributing

Bug reports, Alert requests, and migration work are tracked in [GitHub Issues](https://github.com/mrfdev/1MB-DiscordSRV-Alerts/issues). Pull requests are welcome for new Recipes, fixes, credits, screenshots, and documentation.

Read [CONTRIBUTING.md](./CONTRIBUTING.md) before submitting an Alert. Every Recipe must preserve its origin and credits, use the standardized metadata header, target DiscordSRV 1.30.5 Alerts v1, and include honest test status.

## Reporting security or privacy problems

Do not open a public issue containing credentials, tokens, webhooks, account links, player IP addresses, or other private data. Follow [SECURITY.md](./SECURITY.md).

## License

Project-owned Alert Recipes, tooling, and documentation are licensed under GPL-3.0-or-later unless a file records a different compatible origin license. Per-Recipe credits and origin notices must remain intact. See [`LICENSE`](./LICENSE).
