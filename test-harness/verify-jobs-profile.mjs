import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parse } from "yaml";
import { defaultServer, root, runCheck } from "./offline-check.mjs";

const server = resolve(process.argv[2] ?? defaultServer);
const { CustomAlias } = parse(readFileSync(resolve(root, "docs/examples/jobs-player-profile.yml"), "utf8"));
const commands = CustomAlias["jobs discord"].Cmds;
assert.equal(commands.length, 1, "The alias should only send the private confirmation");
const prefix = "cooldown:60?#! asConsole! ";
assert.ok(commands[0].startsWith(prefix));
const raw = commands[0].slice(prefix.length);
assert.ok(raw.startsWith("minecraft:tellraw [playerName] "));
assert.deepEqual(JSON.parse(raw.split(" ").slice(2).join(" ")), {
  text: "Sharing your Jobs profile on Discord.", color: "gold"
});
runCheck(server, "VerifyJobsProfile", [], [resolve(root, "staging/jobs/player-profile.yml"), raw]);
