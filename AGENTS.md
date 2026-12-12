## Agent skills

### Issue tracker

Issues and project specifications are tracked in GitHub Issues for `mrfdev/1MB-DiscordSRV-Alerts`. See `docs/agents/issue-tracker.md`.

### Domain docs

This is a single-context repository with one root glossary and system-wide ADR directory. See `docs/agents/domain.md`.

### Offline verification

Run `npm run check` for the collection. Run the relevant [offline checks](test-harness/README.md#offline-checks) when changing AFK or tournament expressions. Use the shared launcher to resolve installed Oracle JDKs dynamically, compile with JDK 25 and `--release 25`, and run the fixtures on JDK 27. Use `ONE_MB_BUILD_JAVA_HOME` and `ONE_MB_TEST_JAVA_HOME` for explicit installations. Keep the local dependency inventory separate from live versions and dated Recipe verification records.
