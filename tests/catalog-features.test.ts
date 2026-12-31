import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { readSelection, relatedRecipe, selectionLink, testedVersions } from "../site/src/catalog.js";
import { simulatedEmbeds } from "../site/src/previews.js";
import { buildSelection } from "../site/src/yaml.js";
import { catalogRecords } from "../src/generate.js";
import { loadRecipes } from "../src/recipes.js";

const { recipes } = await loadRecipes();
const catalog = catalogRecords(recipes);
const unavailable = ["profiles/1moreblock", "unknown/id", ...recipes
  .filter(recipe => recipe.metadata.status === "candidate").map(recipe => recipe.metadata.alertId)];

describe("Simulated Discord previews", () => {
  it("uses local examples consistent with the verified embeds", () => {
    for (const recipe of catalog) {
      const { Embed } = parse(recipe.yaml).Alerts[0];
      const examples = simulatedEmbeds(recipe.id);
      expect(examples.length, recipe.id).toBeGreaterThan(0);
      for (const sample of examples) {
        expect(sample.color).toBe(Embed.Color);
        expect(Boolean(sample.footer)).toBe(Embed.Timestamp);
        expect(Boolean(sample.thumbnail)).toBe(Boolean(Embed.ThumbnailUrl));
        if (sample.author) expect(Embed.Author.Name).toContain(sample.author);
        if (Embed.Fields) {
          expect(sample.fields?.map(([label]) => label)).toEqual(
            Embed.Fields.map((field: string) => field.split(":;")[0]));
        }
        expect(JSON.stringify(sample)).not.toMatch(/https?:|\$\{|@|\b\d{17,20}\b/);
      }
    }
    for (const id of unavailable) expect(simulatedEmbeds(id)).toEqual([]);
  });

  it("omits the author for compact broadcasts and retains the message punctuation and footer", () => {
    const [full, compact] = simulatedEmbeds("cmi/broadcast-console-command");
    expect(full).toMatchObject({
      author: "📢 Server announcement", broadcast: { command: "bc Hello!", message: "Hello!" }
    });
    expect(compact?.author).toBeUndefined();
    expect(compact?.broadcast).toEqual({ command: "bc !Hello!", message: "Hello!" });
    expect(compact?.footer).toBe(full?.footer);
    expect(full?.footer).toContain("Posted by Console");
  });
});

describe("Recipe discovery", () => {
  it.each([
    ["cmi/afk-enter", "cmi/afk-leave"],
    ["mcmmo/xp-rate-start", "mcmmo/xp-rate-stop"],
    ["cmi/player-mute", "cmi/player-unmute"],
    ["cmi/player-ban", "cmi/player-unban"]
  ])("suggests %s and %s in both directions only when available", (first, second) => {
    expect(relatedRecipe(catalog, first)?.id).toBe(second);
    expect(relatedRecipe(catalog, second)?.id).toBe(first);
    expect(relatedRecipe(catalog.filter(recipe => recipe.id !== second), first)).toBeUndefined();
    expect(relatedRecipe(catalog.filter(recipe => recipe.id !== first), first)).toBeUndefined();
    expect(relatedRecipe(catalog, "unknown/id")).toBeUndefined();
  });

  it("uses exact per-Recipe plugin evidence and skips requirements without a recorded version", () => {
    const broadcast = catalog.find(recipe => recipe.id === "cmi/broadcast-console-command")!;
    expect(testedVersions(broadcast)).toContain("CMILib 1.6.1.4");
    expect(testedVersions(broadcast)).toContain("CMI 9.8.12.1");
    expect(testedVersions(broadcast)).not.toContain("CMI 9.8.9.9");
    const synthetic = {
      ...broadcast, requiredPlugins: ["CMI", "Test unknown", "Test 3.x", "Test 1.0+", "Example 1.2.3-beta"],
      verifiedRuntime: { ...broadcast.verifiedRuntime, discordSrv: "2.0.0" }
    };
    expect(testedVersions(synthetic)).toEqual(["DiscordSRV 2.0.0", "Example 1.2.3-beta"]);
  });
});

describe("Builder links", () => {
  const page = new URL("http://127.0.0.1/1MB-DiscordSRV-Alerts/?q=private&channel=staff&recipe=unknown#unrelated");
  it.each([true, false])("restores only public IDs in catalog order, Night = %s", night => {
    const selected = new Set(["mcmmo/xp-rate-stop", ...unavailable, "cmi/afk-leave", "cmi/afk-enter"]);
    const link = new URL(selectionLink(catalog, selected, page, night));
    expect(link.pathname).toBe(page.pathname);
    expect(link.hash).toBe("");
    expect([...link.searchParams.keys()]).toEqual(night ? ["select"] : ["theme", "select"]);
    expect(link.searchParams.get("theme")).toBe(night ? null : "classic");
    const restored = readSelection(catalog, link.searchParams);
    expect(restored).toEqual({ ids: ["cmi/afk-enter", "cmi/afk-leave", "mcmmo/xp-rate-stop"], skipped: false });
    expect(buildSelection(catalog, new Set(restored.ids))).toEqual(buildSelection(catalog, selected));
  });

  it("deduplicates and flags malformed, private and unavailable IDs without echoing them", () => {
    const params = new URLSearchParams("select=%ZZ,,<script>,cmi/afk-enter&select=cmi/afk-enter");
    params.append("select", unavailable.join(","));
    expect(readSelection(catalog, params)).toEqual({ ids: ["cmi/afk-enter"], skipped: true });
    expect(readSelection(catalog, new URLSearchParams())).toEqual({ ids: [], skipped: false });
    expect(selectionLink(catalog, new Set(unavailable), page, true)).toBe("");
  });
});
