import { readFile } from "node:fs/promises";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { expect, it } from "vitest";
import { parse } from "yaml";
import { REPOSITORY_ROOT } from "../src/files.js";
import { loadRecipe } from "../src/recipes.js";

type Alert = { Channel: string; Trigger: string | string[]; Conditions?: string[]; Embed: Record<string, unknown> };
const { Alerts }: { Alerts: Alert[] } = parse(await readFile(path.join(REPOSITORY_ROOT, "profiles/1moreblock/alerts.yml"), "utf8"));
const publicAlerts = Alerts.filter(a => a.Channel === "global");

it.each([
  ["alerts/cmi/broadcast-console-command", 1],
  ["staging/cmi/broadcast-player-command", 1],
  ["staging/cmi/nick-change", 1],
  ["staging/discordsrv/account-linked", 1],
  ["staging/mcmmo/skill-profile", 1]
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

it.each([
  ["jobs discord", "jobs/player-profile", "jobs-player-profile", false],
  ["baltop discord", "cmi/balance-leaderboard", "discord-profiles", false],
  ["account discord", "cmi/account-balances", "discord-profiles", false],
  ["fish discord", "pyrofishingpro/fishing-profile", "discord-profiles", true]
] as const)("pairs /%s with exactly one public profile", async (name, id, example, asyncLookup) => {
  const { recipe, issues } = await loadRecipe(path.join(REPOSITORY_ROOT, "staging", id + ".yml"));
  expect(issues).toEqual([]);
  const aliases = parse(await readFile(path.join(REPOSITORY_ROOT, "docs/examples", example + ".yml"), "utf8"));
  const commands: string[] = aliases.CustomAlias[name].Cmds;
  expect(commands).toHaveLength(1);
  const prefix = "cooldown:60?#! asConsole! minecraft:tellraw [playerName] ";
  expect(commands[0]!.startsWith(prefix)).toBe(true);
  const raw = commands[0]!.slice(prefix.length);
  const confirmation = JSON.parse(raw);
  let marker = "\\Q" + raw + "\\E";
  if (name === "fish discord") {
    const stats = [
      "Level: %pyrofishingpro_level%", "Caught: %pyrofishingpro_totalfishcaught%",
      "Entropy: %pyrofishingpro_entropy%", "Wins: %pyrofishingpro_tournamentswon%",
      "mcMMO: %mcmmo_level_fishing%", "Fisherman: %jobsr_user_jlevel_Fisherman%", "Cap: %jobsr_user_jmaxlvl_Fisherman%"
    ].join(" · ");
    expect(confirmation.hover_event).toEqual({ action: "show_text", value: stats });
    // The Java regex quotes the static JSON, then expects seven numbers in the hover text.
    const numeric = stats.replace(/%\w+%/g, "[0-9]{1,10}");
    marker = "\\Q" + raw.slice(0, raw.indexOf(stats)) + "\\E" + numeric + '"\\}\\}';
    expect(raw.endsWith(stats + '"}}')).toBe(true);
  }
  const matches = publicAlerts.filter(a => a.Trigger === "/tellraw" && a.Conditions?.some(c => c.includes(marker)));
  expect(matches).toHaveLength(1);
  expect(matches[0]).toMatchObject({ Async: asyncLookup, IgnoreCancelled: true, Content: "", Webhook: { Enabled: false } });

  // The recovery copy retains its installed colors and 1.30.6-only currency templates.
  const expected = structuredClone(matches[0]!);
  if (id === "cmi/account-balances" || id === "cmi/balance-leaderboard") {
    expect(expected.Embed.Description).toContain("${#args[1]}");
    expected.Embed.Description = String(expected.Embed.Description).replace(
      "${#args[1]}", "${T(java.util.regex.Matcher).quoteReplacement(#args[1])}"
    );
  }
  if (id === "cmi/account-balances") {
    expect(expected.Embed.Color).toBe("#43B581");
    expected.Embed.Color = "#3BA55D";
  }
  if (id === "pyrofishingpro/fishing-profile") {
    expect(expected.Embed.Color).toBe("#48BDE0");
    expected.Embed.Color = "#62C6DE";
  }
  expect(recipe!.alerts).toEqual([expected]);
});

it.each(["player", "console"])("keeps both %s maintenance alerts in sync with their recipes", async sender => {
  for (const state of ["enabled", "disabled"]) {
    const file = path.join(REPOSITORY_ROOT, `staging/cmi/maintenance-${state}-${sender}-command.yml`);
    const { recipe, issues } = await loadRecipe(file);
    expect(issues).toEqual([]);
    const alert = recipe!.alerts[0]!;
    expect(alert).toMatchObject({
      Trigger: sender === "player" ? "org.bukkit.event.player.PlayerCommandPreprocessEvent" : "org.bukkit.event.server.ServerCommandEvent",
      Async: false, IgnoreCancelled: true, Channel: "global",
      Embed: { Description: expect.stringMatching(/^## .+\n-# (Joining paused|Server reopened) · <t:.+:t>$/) }
    });
    const matches = publicAlerts.filter(a => a.Trigger === alert.Trigger &&
      isDeepStrictEqual(a.Embed.Title, (alert.Embed as Record<string, unknown>).Title));
    expect(matches).toHaveLength(1);
    const expected = structuredClone(matches[0]!);
    if (state === "enabled") {
      // Only the candidate adapts the final regex escaping to the loaded DiscordSRV version.
      const escape = String.raw`.replaceAll('([\\$])', #discordsrv.getPluginMeta().getVersion() == '1.30.5' ? '\\$1' : '$1')`;
      expected.Embed.Description = String(expected.Embed.Description)
        .replace("T(java.util.regex.Matcher).quoteReplacement(", "")
        .replace(")}\n-#", () => escape + "}\n-#");
    }
    expect(alert).toEqual(expected);
  }
});

it.each(["CreateItemLotEvent", "PurchaseItemLotEvent"])("uses a small heading for the public %s item and price", event => {
  const matches = publicAlerts.filter(a => a.Trigger === "net.brcdev.playershopgui.event." + event);
  expect(matches).toHaveLength(1);
  expect(matches[0]!.Embed.Description).toMatch(/^### .+getPrice\(\).*\n-# .+ · \/market$/);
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
