import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, it } from "vitest";
import { parse } from "yaml";
import { REPOSITORY_ROOT } from "../src/files.js";
import { loadRecipe } from "../src/recipes.js";

it("includes the console broadcast recipe once alongside the permitted player broadcast", async () => {
  const { recipe, issues } = await loadRecipe(path.join(REPOSITORY_ROOT, "alerts/cmi/broadcast-console-command.yml"));
  expect(issues).toEqual([]);
  const profile = parse(await readFile(path.join(REPOSITORY_ROOT, "profiles/1moreblock/alerts.yml"), "utf8"));
  const alerts: { Channel: string; Trigger: string; Conditions?: string[] }[] = profile.Alerts;
  const broadcasts = alerts.filter(alert =>
    alert.Channel === "global" && alert.Conditions?.some(condition => /\b(?:bc|broadcast)\b/i.test(condition))
  );
  const consoleAlerts = broadcasts.filter(alert => alert.Trigger === "org.bukkit.event.server.ServerCommandEvent");
  expect(consoleAlerts).toEqual(recipe!.alerts);
  expect(consoleAlerts[0]?.Conditions).toEqual(expect.arrayContaining([
    expect.stringMatching(/\bbroadcast\b/i), expect.stringMatching(/\bbc\b/i)
  ]));
  expect(broadcasts).toHaveLength(2);
  expect(broadcasts).toContainEqual(expect.objectContaining({
    Trigger: "org.bukkit.event.player.PlayerCommandPreprocessEvent",
    Conditions: expect.arrayContaining([expect.stringContaining("cmi.command.broadcast")])
  }));
});
