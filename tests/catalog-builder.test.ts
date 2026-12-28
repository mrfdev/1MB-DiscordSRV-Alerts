import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { buildSelection, copyYaml, yamlDownloadUrl } from "../site/src/yaml.js";
import { catalogRecords, generateMergedAlerts } from "../src/generate.js";
import { loadRecipes } from "../src/recipes.js";

const { recipes } = await loadRecipes();
const catalog = catalogRecords(recipes);

describe("Catalog Site YAML builder", () => {
  it("only offers verified Recipes and produces no output for an empty or unknown selection", () => {
    const verified = recipes.filter((recipe) => recipe.metadata.status === "verified");
    expect(catalog.map((record) => record.id).sort()).toEqual(verified.map((recipe) => recipe.metadata.alertId).sort());
    const candidates = recipes.filter((recipe) => recipe.metadata.status === "candidate");
    const unknown = new Set(["profiles/1moreblock", ...candidates.map((recipe) => recipe.metadata.alertId)]);
    for (const ids of [new Set<string>(), unknown]) {
      expect(buildSelection(catalog, ids)).toEqual({ count: 0, entries: "", file: "", requiredPlugins: [], channels: [] });
    }
  });

  it("keeps each full Recipe and provides one credited entry that appends without a second Alerts key", () => {
    for (const record of catalog) {
      const original = recipes.find((recipe) => recipe.metadata.alertId === record.id)!;
      expect(record.yaml).toBe(original.raw);
      const selection = buildSelection(catalog, new Set([record.id]));
      expect(selection.entries).toBe(record.entryYaml);
      expect(record.entryYaml).toContain(original.listBody);
      for (const comment of original.headerLines.filter((line) => line.startsWith("#"))) {
        expect(record.entryYaml).toContain(`  ${comment}\n`);
      }
      const existing = "Alerts:\n  - Trigger: example.ExistingEvent\n";
      expect(parse(existing + record.entryYaml).Alerts).toEqual([{ Trigger: "example.ExistingEvent" }, ...original.alerts]);
      expect(parse(selection.file)).toEqual({ Alerts: original.alerts });
    }
  });

  it("combines a subset in catalog order, reporting only its plugin requirements and destinations", () => {
    const selected = new Set(["cmi/staff-message", "cmi/afk-leave", "cmi/afk-enter", "cmi/afk-leave", "unknown/id"]);
    const selection = buildSelection(catalog, selected);
    expect(selection.count).toBe(3);
    expect(selection.channels).toEqual(["global", "staff"]);
    const plugins = recipes.filter((recipe) => selected.has(recipe.metadata.alertId))
      .flatMap((recipe) => recipe.metadata.requiredPlugins);
    expect([...selection.requiredPlugins].sort()).toEqual([...new Set(plugins)].sort());
    expect(selection.file.match(/^Alerts:$/gm)).toHaveLength(1);
    expect(parse(selection.file).Alerts).toEqual(["cmi/afk-enter", "cmi/afk-leave", "cmi/staff-message"]
      .flatMap((id) => recipes.find((recipe) => recipe.metadata.alertId === id)!.alerts));
  });

  it("matches the Complete Alerts File below the collection header when every Recipe is selected", async () => {
    const selection = buildSelection(catalog, new Set(catalog.map((recipe) => recipe.id)));
    const merged = await generateMergedAlerts(recipes);
    expect(merged.issues).toEqual([]);
    expect(merged.output?.endsWith(`\n${selection.file}`)).toBe(true);
    expect(parse(selection.file).Alerts).toHaveLength(catalog.length);
  });

  it("downloads the exact UTF-8 YAML, including special characters in expressions and credit URLs", async () => {
    const selection = buildSelection(catalog, new Set(catalog.map((recipe) => recipe.id)));
    const download = new URL(yamlDownloadUrl(selection.file));
    expect(download.protocol).toBe("data:");
    const response = await fetch(download);
    expect(response.headers.get("content-type")).toContain("application/yaml");
    expect(await response.text()).toBe(selection.file);
  });

  it("selects just the entries for manual copy when clipboard access is unavailable", async () => {
    const { entries } = buildSelection(catalog, new Set(["cmi/afk-enter", "cmi/afk-leave"]));
    let selected = "";
    const preview = {
      hidden: true, isConnected: true, value: "", focus() {},
      select() { selected = preview.value; }
    };
    const status = { textContent: "" };
    await copyYaml(entries, preview as HTMLTextAreaElement, status as HTMLElement, "Copied");
    expect(preview.hidden).toBe(false);
    expect(selected).toBe(entries);
    expect(status.textContent).toContain("YAML selected");
  });
});
