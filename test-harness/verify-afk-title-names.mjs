import { resolve } from "node:path";
import { defaultServer, root, runCheck } from "./offline-check.mjs";

runCheck(resolve(process.argv[2] ?? defaultServer), "VerifyAfkTitleNames", [], [
  resolve(root, "alerts/cmi/afk-enter.yml"),
  resolve(root, "alerts/cmi/afk-leave.yml")
]);
