import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parse } from "yaml";
import { defaultServer, pluginJar, root, runCheck } from "./offline-check.mjs";

const server = resolve(process.argv[2] ?? defaultServer);
const { CustomAlias } = parse(readFileSync(resolve(root, "docs/examples/mcmmo-skill-profile.yml"), "utf8"));
assert.deepEqual(CustomAlias["mcmmo discord"].Cmds, ["asPlayer! mcstats discord"]);
const commands = CustomAlias["mcstats discord"].Cmds;
assert.equal(commands.length, 1, "The alias should only send the private confirmation");
const prefix = "cooldown:60?#! asConsole! ";
assert.ok(commands[0].startsWith(prefix));
const raw = commands[0].slice(prefix.length);
assert.ok(raw.startsWith("minecraft:tellraw [playerName] "));
const message = JSON.parse(raw.split(" ").slice(2).join(" "));
assert.equal(message.hover_event.action, "show_text");
assert.equal(message.hover_event.value.split(" · ").length, 20);
assert.doesNotMatch(raw, /%mcmmo_rank_|\$\d|discordsrv broadcast/i);

runCheck(server, "VerifyMcMmoProfile", [pluginJar(server, /^mcMMO(?:-.*)?\.jar$/i, "mcMMO")], [
  resolve(root, "staging/mcmmo/skill-profile.yml"), raw
]);
