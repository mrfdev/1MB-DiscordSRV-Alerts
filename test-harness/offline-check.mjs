import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join, resolve, sep } from "node:path";
import { unzipSync } from "fflate";
import { parse } from "yaml";

export const root = resolve(import.meta.dirname, "..");
const runtime = parse(readFileSync(join(root, "collection.yml"), "utf8"))["Verified-Runtime"];
const [paper, build] = runtime.Paper.split("-");
export const defaultServer = join(root, "servers", "Paper-" + paper);
const env = { ...process.env };
for (const key of ["JAVA_TOOL_OPTIONS", "_JAVA_OPTIONS", "JDK_JAVA_OPTIONS", "JDK_JAVAC_OPTIONS"]) delete env[key];

function oracleHome(major, key) {
  let home = env[key];
  if (!home && process.platform === "darwin") {
    const found = spawnSync("/usr/libexec/java_home", ["-F", "-v", String(major)], { encoding: "utf8", env });
    if (found.status === 0) home = found.stdout.trim();
  }
  const required = "Set " + key + " to an installed Oracle JDK " + major + " home.";
  if (!home) throw new Error(required);
  const java = resolve(home, "bin", "java");
  const result = spawnSync(java, ["-XshowSettings:properties", "-version"], { encoding: "utf8", env });
  const settings = result.stderr ?? "";
  if (result.status !== 0 || !/^\s*java.vendor = Oracle Corporation\s*$/m.test(settings)
      || settings.match(/java\.specification\.version = (\d+)/)?.[1] !== String(major)) {
    throw new Error(java + " failed the vendor or version check. " + required);
  }
  console.log(key, resolve(home), "Oracle Corporation", settings.match(/java\.version = (\S+)/)?.[1]);
  return resolve(home, "bin");
}

export function pluginJar(server, pattern, name) {
  const plugins = join(server, "plugins");
  const matches = readdirSync(plugins).filter((file) => pattern.test(file));
  if (matches.length !== 1) throw new Error("Expected exactly one " + name + " JAR in " + plugins);
  return join(plugins, matches[0]);
}

function serverLibraries(server) {
  const discord = pluginJar(server, /^DiscordSRV.*\.jar$/i, "DiscordSRV");
  const expected = parse(readFileSync(join(import.meta.dirname, "dependencies.yml"), "utf8"))["Verified-Runtime"].DiscordSRV;
  const manifest = "META-INF/MANIFEST.MF";
  const files = unzipSync(readFileSync(discord), {
    filter: ({ name }) => name === "plugin.yml" || name === manifest
  });
  const version = parse(Buffer.from(files["plugin.yml"]).toString()).version;
  const number = Buffer.from(files[manifest]).toString().match(/^Build-Number: (\d+)/m)?.[1];
  if (version !== runtime.DiscordSRV || number !== expected.Build) {
    throw new Error("Expected DiscordSRV " + runtime.DiscordSRV + " build " + expected.Build + ", found " + version + " build " + number);
  }

  const libraries = join(server, "libraries");
  const api = paper + ".build." + build + "-stable";
  const target = join("io", "papermc", "paper", "paper-api", api, "paper-api-" + api + ".jar");
  const jars = readdirSync(libraries, { recursive: true })
    .filter((name) => name.endsWith(".jar") && (!name.split(sep).includes("paper-api") || name === target))
    .sort();
  if (!jars.includes(target)) throw new Error("Missing Paper API " + runtime.Paper + " in " + libraries);
  console.log("Paper API", runtime.Paper, "DiscordSRV", version, "build", number);
  return [discord, ...jars.map((name) => join(libraries, name))];
}

export function runCheck(server, main, plugins, args) {
  const jars = [...plugins, ...serverLibraries(server)];
  const compiler = join(oracleHome(25, "ONE_MB_BUILD_JAVA_HOME"), "javac");
  const java = join(oracleHome(27, "ONE_MB_TEST_JAVA_HOME"), "java");
  const version = execFileSync(compiler, ["-version"], { encoding: "utf8", env }).trim();
  if (!/^javac 25(?:\.|$)/.test(version)) throw new Error("Expected javac 25, found " + version);
  const classes = mkdtempSync(join(tmpdir(), "discordsrv-check-"));
  const options = { cwd: root, env, stdio: "inherit" };
  try {
    execFileSync(compiler, ["--release", "25", "-encoding", "UTF-8", "-cp", jars.join(delimiter),
      "-d", classes, join(import.meta.dirname, main + ".java")], options);
    const major = readFileSync(join(classes, main + ".class")).readUInt16BE(6);
    if (major !== 69) throw new Error("Expected Java 25 bytecode, found class version " + major);
    console.log(version, "--release 25, class version", major);
    execFileSync(java, ["-cp", [classes, ...jars].join(delimiter), main, ...args], options);
  } finally {
    rmSync(classes, { recursive: true, force: true });
  }
}
