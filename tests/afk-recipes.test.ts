import path from "node:path";
import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { REPOSITORY_ROOT } from "../src/files.js";
import { loadRecipe } from "../src/recipes.js";

async function loadAfkRecipe(name: "enter" | "leave") {
  const file = path.join(REPOSITORY_ROOT, "alerts", "cmi", `afk-${name}.yml`);
  const result = await loadRecipe(file);
  expect(result.issues).toEqual([]);
  expect(result.recipe).toBeDefined();
  return result.recipe!;
}

function outputStrings(alert: Record<string, unknown>): string[] {
  const embed = alert.Embed as Record<string, unknown>;
  const title = embed.Title as Record<string, unknown> | undefined;
  return [
    alert.Content,
    embed.Description,
    title?.Text,
    ...(Array.isArray(embed.Fields) ? embed.Fields : [])
  ].filter((value): value is string => typeof value === "string");
}

describe("CMI AFK Recipes", () => {
  it.each(["enter", "leave"] as const)("does not depend on state-gated AFK placeholders for %s", async (name) => {
    const recipe = await loadAfkRecipe(name);
    const strings = outputStrings(recipe.alerts[0]!);
    const withBlankPlaceholder = strings.map((value) => value.replaceAll("%cmi_user_afk_msg%", ""));

    expect(withBlankPlaceholder.join("\n")).not.toMatch(/(?:AFK )?reason:\s*;;/i);
    expect(strings.join("\n")).not.toContain("%cmi_user_afk_");
    expect(recipe.metadata.requiredPlugins).toEqual(["CMI 9.8.9.9"]);
  });

  it.each(["enter", "leave"] as const)("uses bracket access for DiscordSRV's plugin map in %s", async (name) => {
    const alert = (await loadAfkRecipe(name)).alerts[0]!;
    const serialized = JSON.stringify(alert);

    expect(serialized).toContain("#plugins['CMI']");
    expect(serialized).not.toContain("#plugins.CMI");
  });

  it.each(["enter", "leave"] as const)("omits Discord's embed timestamp footer in %s", async (name) => {
    const alert = (await loadAfkRecipe(name)).alerts[0]!;
    const embed = alert.Embed as Record<string, unknown>;

    expect(embed.Timestamp).toBe(false);
  });

  it("uses CMI's enter event type and pre-seeded manual reason with explicit fallbacks", async () => {
    const alert = (await loadAfkRecipe("enter")).alerts[0]!;
    const output = outputStrings(alert).join("\n");

    expect(alert.Async).toBe(false);
    expect(alert.IgnoreCancelled).toBe(true);
    expect(output).toContain("#event.getType().toString() == 'auto'");
    expect(output).toContain("#plugins['CMI'].getPlayerManager().getUser(#player).getAfkReason()");
    expect(output).toContain("getAfkReason().trim().isEmpty()");
  });

  it("uses the leave event's durable duration and reason while reading mode synchronously", async () => {
    const alert = (await loadAfkRecipe("leave")).alerts[0]!;
    const output = outputStrings(alert).join("\n");

    expect(alert.Async).toBe(false);
    expect(output).toContain("getAfkInfo().getType().toString() == 'auto'");
    expect(output).toContain("#event.getTime()");
    expect(output).toContain("#event.getReason()");
    expect(output).toContain("getReason().trim().isEmpty()");
  });

  it.each(["enter", "leave"] as const)("keeps the %s header and output in sync with the live profile", async (name) => {
    const recipe = await loadAfkRecipe(name);
    const alert = recipe.alerts[0]!;
    const raw = await readFile(path.join(REPOSITORY_ROOT, "profiles/1moreblock/alerts.yml"), "utf8");
    const profile = parse(raw);
    const liveAlerts = profile.Alerts.filter((entry: Record<string, unknown>) => entry.Trigger === alert.Trigger);
    const embed = alert.Embed as Record<string, unknown>;

    expect(raw).toContain(recipe.headerLines.join("\n").trimEnd());
    expect(liveAlerts).toEqual([alert]);
    expect(embed.Color).toBe(name === "enter" ? "#E89138" : "#3BA55D");
  });

  it.each(["enter", "leave"] as const)("keeps %s titles short and shows the mode with the reason", async (name) => {
    const alert = (await loadAfkRecipe(name)).alerts[0]!;
    const embed = alert.Embed as { Title: { Text: string }; Fields: string[] };
    const title = embed.Title.Text.replace(/\$\{[^}]+\}/g, "{}");

    expect(title).toBe(name === "enter" ? "💤 `{}` is AFK" : "👋 `{}` is back after\u00a0{}");
    expect(embed.Title.Text).toContain("#plugins['CMI'].getPlayerManager().getUser(#player)");
    expect(embed.Title.Text).not.toContain(".replace('_'");
    expect(embed.Fields[0]).toContain("'Automatic'");
    expect(embed.Fields[0]).toContain("'Manual'");
    expect(embed.Fields[0]).toContain("'Manual · '");
    expect(embed.Fields[1]).toBe("World:;`{world}`;true");
  });
});
