import { resolve } from "node:path";
import { defaultServer, root, runCheck } from "./offline-check.mjs";

const files = process.argv.length > 3 ? process.argv.slice(3).map((file) => resolve(file)) : [
  resolve(root, "alerts/cmi/afk-enter.yml"),
  resolve(root, "alerts/cmi/afk-leave.yml"),
  resolve(root, "staging/cmi/afk-kick.yml"),
  resolve(root, "profiles/1moreblock/alerts.yml")
];
runCheck(resolve(process.argv[2] ?? defaultServer), "VerifyAfkTitleNames", [], files);
