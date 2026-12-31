import type { CatalogRecord } from "../../src/types.js";

export function buildSelection(catalog: CatalogRecord[], selectedIds: ReadonlySet<string>) {
  // Filter the full, ordered catalog so search results never change the exported selection.
  const recipes = catalog.filter((recipe) => selectedIds.has(recipe.id));
  const entries = recipes.map((recipe) => recipe.entryYaml).join("");
  return {
    count: recipes.length,
    channels: [...new Set(recipes.map((recipe) => recipe.channel))],
    requiredPlugins: [...new Set(recipes.flatMap((recipe) => recipe.requiredPlugins))],
    entries,
    file: entries ? `Alerts:\n${entries}` : ""
  };
}

export function copyYaml(
  yaml: string, preview: HTMLTextAreaElement, status: HTMLElement, confirmation: string
): Promise<void> {
  return copyText(yaml, preview, status, confirmation, "YAML");
}

export async function copyText(
  value: string, preview: HTMLTextAreaElement | HTMLInputElement, status: HTMLElement,
  confirmation: string, label: string
): Promise<void> {
  if (!value) return;
  preview.value = value;
  status.textContent = "";
  try {
    await navigator.clipboard.writeText(value);
    if (preview.value === value) status.textContent = confirmation;
  } catch {
    if (preview.value !== value || !preview.isConnected) return;
    preview.hidden = false;
    preview.focus();
    preview.select();
    status.textContent = `${label} selected. Use Ctrl+C, ⌘C or your device’s Copy command.`;
  }
}

export function yamlDownloadUrl(yaml: string): string {
  return `data:application/yaml;charset=utf-8,${encodeURIComponent(yaml)}`;
}
