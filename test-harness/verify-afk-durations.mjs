import { resolve } from "node:path";
import { defaultServer, pluginJar, root, runCheck } from "./offline-check.mjs";

const server = resolve(process.argv[2] ?? defaultServer);
const cmi = pluginJar(server, /^CMI(?:[-\d].*)?\.jar$/i, "CMI");
const files = process.argv.length > 3 ? process.argv.slice(3).map((file) => resolve(file)) : [
  resolve(root, "alerts/cmi/afk-leave.yml"),
  resolve(root, "profiles/1moreblock/alerts.yml")
];
runCheck(server, "VerifyAfkDurations", [cmi], files);
