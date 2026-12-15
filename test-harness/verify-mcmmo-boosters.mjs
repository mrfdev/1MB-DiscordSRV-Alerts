import { resolve } from "node:path";
import { defaultServer, root, runCheck } from "./offline-check.mjs";

const profile = process.argv[3] ?? resolve(root, "profiles/1moreblock/alerts.yml");
runCheck(resolve(process.argv[2] ?? defaultServer), "VerifyMcMmoBoosters", [], [resolve(profile)]);
