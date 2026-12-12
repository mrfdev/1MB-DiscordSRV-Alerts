import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { unzipSync } from "fflate";
import { defaultServer, root, runCheck } from "./offline-check.mjs";

if (!process.argv[2]) {
  throw new Error("Usage: node test-harness/verify-pyrofishingpro.mjs /path/to/PyroFishingPro.jar [Paper-server-directory]");
}
const pyroJar = resolve(process.argv[2]);
const server = resolve(process.argv[3] ?? defaultServer);

// Fail before compilation when the installed build omits the legacy events.
const required = new Set(["PyroFishCatchEvent", "TournamentStartEvent", "TournamentEndEvent"]
  .map((name) => `me/arsmagica/API/${name}.class`));
const entries = unzipSync(readFileSync(pyroJar), { filter: ({ name }) => required.has(name) });
const missing = [...required].filter((name) => !entries[name]);
if (missing.length) {
  throw new Error(`Missing legacy PyroFishingPro API classes: ${missing.join(", ")}. The inspected 4.9.33 build is incompatible; standalone PyroAPI does not restore these events.`);
}

runCheck(server, "VerifyPyroFishingPro", [pyroJar], [
  pyroJar,
  resolve(root, "staging/pyrofishingpro"),
  resolve(root, "profiles/1moreblock/alerts.yml")
]);
