import { readFile } from "node:fs/promises";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { expect, it } from "vitest";
import { parse } from "yaml";
import { REPOSITORY_ROOT } from "../src/files.js";
import { loadRecipe } from "../src/recipes.js";

type Alert = { Channel: string; Trigger: string | string[]; Embed: Record<string, unknown> };
const { Alerts }: { Alerts: Alert[] } = parse(await readFile(path.join(REPOSITORY_ROOT, "profiles/1moreblock/alerts.yml"), "utf8"));
const publicAlerts = Alerts.filter(a => a.Channel === "global");

it.each([
  ["alerts/cmi/broadcast-console-command", 1],
  ["staging/cmi/broadcast-player-command", 1],
  ["staging/cmi/maintenance-enabled-player-command", 1],
  ["staging/cmi/maintenance-disabled-player-command", 1],
  ["staging/cmi/nick-change", 1],
  ["staging/discordsrv/account-linked", 1]
] as const)("keeps the %s embed in sync with public alerts", async (file, count) => {
  const { recipe, issues } = await loadRecipe(path.join(REPOSITORY_ROOT, file + ".yml"));
  expect(issues).toEqual([]);
  const { Trigger, Embed } = recipe!.alerts[0]!;
  const matches = publicAlerts.filter(a =>
    [a.Trigger].flat().includes(String(Trigger)) &&
    // The profile can use DiscordSRV's default for Enabled.
    isDeepStrictEqual({ Enabled: true, ...a.Embed }, Embed)
  );
  expect(matches).toHaveLength(count);
});

it("routes announced mcMMO starts and stops once, without parallel command alerts", async () => {
  const boosters = publicAlerts.filter(a => a.Trigger === "org.bukkit.event.server.BroadcastMessageEvent");
  expect(boosters).toHaveLength(2);
  expect(publicAlerts.flatMap(a => a.Trigger)).not.toContain("/xprate");
  expect(publicAlerts.flatMap(a => a.Trigger)).not.toContain("/rate");
  for (const phase of ["start", "stop"]) {
    const file = path.join(REPOSITORY_ROOT, "alerts/mcmmo/xp-rate-" + phase + ".yml");
    const { recipe, issues } = await loadRecipe(file);
    expect(issues).toEqual([]);
    const template = recipe!.alerts[0]!.Embed as Record<string, unknown>;
    const live = boosters.filter(a => a.Embed.Color === template.Color);
    expect(live).toHaveLength(1);
    expect(live[0]).toMatchObject({ Async: false, IgnoreCancelled: true });
    expect(live[0]!.Embed.Description).toBe(template.Description);
  }
});
