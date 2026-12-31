import type { CatalogRecord } from "../../src/types.js";

const pairs = [
  ["cmi/afk-enter", "cmi/afk-leave"],
  ["mcmmo/xp-rate-start", "mcmmo/xp-rate-stop"],
  ["cmi/player-mute", "cmi/player-unmute"],
  ["cmi/player-ban", "cmi/player-unban"]
] as const;

export function relatedRecipe(catalog: CatalogRecord[], id: string) {
  if (!catalog.some(recipe => recipe.id === id)) return;
  for (const [first, second] of pairs) {
    if (id === first || id === second) {
      return catalog.find(recipe => recipe.id === (id === first ? second : first));
    }
  }
}

// Use the Recipe's own evidence. The collection baseline and the local server's
// dependency inventory say nothing about which versions this Recipe was tested on.
export function testedVersions(recipe: CatalogRecord): string[] {
  return [`DiscordSRV ${recipe.verifiedRuntime.discordSrv}`, ...recipe.requiredPlugins]
    .filter(requirement => /^.+\s+v?\d+(?:\.\d+)*(?:[-+][\w.-]+)?$/.test(requirement));
}

export function selectionIds(catalog: CatalogRecord[], selected: ReadonlySet<string>): string[] {
  return catalog.filter(recipe => selected.has(recipe.id)).map(recipe => recipe.id);
}

export function readSelection(catalog: CatalogRecord[], params: URLSearchParams) {
  const requested = new Set(params.getAll("select").flatMap(value => value.split(",")));
  const ids = selectionIds(catalog, requested);
  return { ids, skipped: ids.length !== requested.size };
}

export function selectionLink(catalog: CatalogRecord[], selected: ReadonlySet<string>, page: URL, night: boolean) {
  const ids = selectionIds(catalog, selected);
  if (!ids.length) return "";
  // Start fresh so search terms, arbitrary parameters and fragments stay local.
  const link = new URL(page.origin);
  link.pathname = page.pathname;
  if (!night) link.searchParams.set("theme", "classic");
  link.searchParams.set("select", ids.join(","));
  return link.href;
}
