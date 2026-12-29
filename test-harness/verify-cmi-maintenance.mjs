import { resolve } from "node:path";
import { defaultServer, root, runCheck } from "./offline-check.mjs";

const profile = process.argv[3] ?? resolve(root, "profiles/1moreblock/alerts.yml");
const recipes = ["player", "console"].flatMap(sender =>
  ["enabled", "disabled"].map(state => resolve(root, `staging/cmi/maintenance-${state}-${sender}-command.yml`))
);
runCheck(resolve(process.argv[2] ?? defaultServer), "VerifyCmiMaintenance", [], [resolve(profile), ...recipes]);
