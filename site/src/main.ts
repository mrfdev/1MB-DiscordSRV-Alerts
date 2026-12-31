import "./styles.css";
import "./night.css";
import type { CatalogRecord as CatalogRecipe, CollectionConfig, LogicalChannel } from "../../src/types.js";
import { readSelection, relatedRecipe, selectionIds, selectionLink, testedVersions } from "./catalog.js";
import { icon, recipeIcon } from "./icons.js";
import { simulatedEmbeds } from "./previews.js";
import { yamlViewer } from "./viewer.js";
import { buildSelection, copyText, copyYaml, yamlDownloadUrl } from "./yaml.js";

interface CatalogData {
  collection: CollectionConfig;
  recipes: CatalogRecipe[];
}

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing #${id}`);
  return found as T;
}

function node<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const value = document.createElement(tag);
  if (className) value.className = className;
  if (text !== undefined) value.textContent = text;
  return value;
}

const searchInput = element<HTMLInputElement>("search-input");
const pluginFilter = element<HTMLSelectElement>("plugin-filter");
const channelFilter = element<HTMLSelectElement>("channel-filter");
const versionFilter = element<HTMLSelectElement>("version-filter");
const catalogNotice = element("catalog-notice");
const recipeList = element<HTMLDivElement>("recipe-list");
const detail = element<HTMLElement>("recipe-detail");
const emptyState = element<HTMLDivElement>("empty-state");
const resultCount = element<HTMLParagraphElement>("result-count");
const releaseLine = element<HTMLDivElement>("release-line");
const clearFilters = element<HTMLButtonElement>("clear-filters");
const builder = element<HTMLDialogElement>("builder");
const openBuilder = element<HTMLButtonElement>("open-builder");
const clearSelection = element<HTMLButtonElement>("clear-selection");
const existingFile = element<HTMLButtonElement>("existing-file");
const newFile = element<HTMLButtonElement>("new-file");
const preview = element<HTMLTextAreaElement>("builder-yaml");
const copySelection = element<HTMLButtonElement>("copy-selection");
const shareSelection = element<HTMLButtonElement>("share-selection");
const linkFallback = element<HTMLInputElement>("selection-link");
const selectionNotice = element("selection-notice");
const installGuide = element<HTMLTemplateElement>("install-guide");
const downloadSelection = element<HTMLAnchorElement>("download-selection");
const builderStatus = element("builder-status");
const switchView = element<HTMLButtonElement>("switch-view");
const classicPlaceholder = searchInput.placeholder;
let night = document.documentElement.dataset.theme === "night";

let catalog: CatalogData | undefined;
let activeRecipeId = "";
const selectedIds = new Set<string>();
let useNewFile = false;

function updateUrl(): void {
  const params = new URLSearchParams();
  if (!night) params.set("theme", "classic");
  const query = searchInput.value.trim();
  if (query) params.set("q", query);
  if (pluginFilter.value) params.set("plugin", pluginFilter.value);
  if (channelFilter.value) params.set("channel", channelFilter.value);
  if (versionFilter.value) params.set("tested", versionFilter.value);
  if (activeRecipeId) params.set("recipe", activeRecipeId);
  if (catalog && selectedIds.size) params.set("select", selectionIds(catalog.recipes, selectedIds).join(","));
  const search = params.toString();
  window.history.replaceState(null, "", `${window.location.pathname}${search ? `?${search}` : ""}`);
}

function applyView(): void {
  document.documentElement.dataset.theme = night ? "night" : "classic";
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = night ? "#10121b" : "#0b1017";
  document.querySelector<HTMLAnchorElement>(".brand")!.href = night ? "./" : "./?theme=classic";
  searchInput.placeholder = night ? "Search recipes…" : classicPlaceholder;
  const label = night ? "Classic view" : "Night view";
  switchView.replaceChildren(icon(night ? "panels" : "moon"), node("span", undefined, label));
  switchView.setAttribute("aria-label", "Switch to " + label);
  switchView.title = label;
  switchView.hidden = false;
}

for (const [selector, name] of [
  ["#open-builder", "layers"], [".search-control", "search"], [".catalog-meta a", "download"]
] as const) {
  const graphic = icon(name);
  graphic.classList.add("night-only");
  document.querySelector(selector)!.prepend(graphic);
}
applyView();
switchView.addEventListener("click", () => {
  night = !night;
  applyView();
  if (catalog) render();
  else {
    const url = new URL(window.location.href);
    url.searchParams.set("theme", night ? "night" : "classic");
    window.history.replaceState(null, "", url);
  }
});

function searchableText(recipe: CatalogRecipe): string {
  return [
    recipe.id,
    recipe.description,
    recipe.plugin,
    recipe.channel,
    recipe.audience,
    ...recipe.triggers,
    ...recipe.authors,
    ...recipe.credits,
    ...recipe.requiredPlugins
  ].join(" ").toLowerCase();
}

function filteredRecipes(query = searchInput.value): CatalogRecipe[] {
  if (!catalog) return [];
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return catalog.recipes.filter((recipe) => {
    if (pluginFilter.value && recipe.plugin !== pluginFilter.value) return false;
    if (channelFilter.value && recipe.channel !== channelFilter.value) return false;
    if (versionFilter.value && !testedVersions(recipe).includes(versionFilter.value)) return false;
    const haystack = searchableText(recipe);
    return terms.every((term) => haystack.includes(term));
  });
}

function badge(text: string, variant = ""): HTMLSpanElement {
  return node("span", `badge ${variant}`.trim(), text);
}

function recipeName(recipe: CatalogRecipe): string {
  const slug = recipe.id.split("/").at(-1) ?? recipe.id;
  return slug.replaceAll("-", " ").replace(/\b(afk|xp)\b/g, (token) => token.toUpperCase());
}

function selectionCheckbox(recipe: CatalogRecipe): HTMLInputElement {
  const checkbox = node("input", "recipe-check");
  checkbox.type = "checkbox";
  checkbox.value = recipe.id;
  checkbox.checked = selectedIds.has(recipe.id);
  checkbox.setAttribute("aria-label", `Include ${recipe.id} in alerts.yml`);
  checkbox.addEventListener("change", () => {
    if (checkbox.checked) selectedIds.add(recipe.id);
    else selectedIds.delete(recipe.id);
    selectionChanged();
  });
  return checkbox;
}

function setupBuilder(recipes: CatalogRecipe[]): void {
  document.querySelector(".builder-output")!.append(installGuide.content.cloneNode(true));
  const groups: Record<LogicalChannel, string> = { global: "Public", staff: "Staff only", logs: "Moderation logs" };
  for (const [channel, name] of Object.entries(groups)) {
    const matches = recipes.filter((recipe) => recipe.channel === channel);
    if (!matches.length) continue;
    const fieldset = node("fieldset");
    const legend = node("legend", undefined, name);
    legend.append(badge(channel, `channel-${channel}`));
    fieldset.append(legend);
    for (const recipe of matches) {
      const label = node("label", "builder-option");
      label.append(selectionCheckbox(recipe), node("span", "recipe-name", recipeName(recipe)), badge(recipe.plugin));
      fieldset.append(label);
    }
    element("builder-groups").append(fieldset);
  }
  openBuilder.disabled = !recipes.length;
  openBuilder.addEventListener("click", () => {
    builderStatus.textContent = "";
    linkFallback.hidden = true;
    linkFallback.value = "";
    builder.showModal();
  });
  element("show-preview").addEventListener("click", () => {
    (useNewFile ? newFile : existingFile).focus({ preventScroll: true });
    element("builder-count").scrollIntoView({ block: "start" });
  });
  clearSelection.addEventListener("click", () => {
    selectedIds.clear();
    selectionChanged();
  });
  existingFile.addEventListener("click", () => {
    useNewFile = false;
    renderBuilder();
  });
  newFile.addEventListener("click", () => {
    useNewFile = true;
    renderBuilder();
  });
  copySelection.addEventListener("click", () => {
    linkFallback.hidden = true;
    linkFallback.value = "";
    return copyYaml(preview.value, preview, builderStatus,
      useNewFile ? "Copied the complete file." : "Copied for your existing Alerts: list.");
  });
  shareSelection.addEventListener("click", () => {
    const link = selectionLink(recipes, selectedIds, new URL(window.location.href), night);
    return copyText(link, linkFallback, builderStatus, "Selection link copied.", "Link");
  });
}

function selectionChanged(): void {
  selectionNotice.hidden = true;
  catalogNotice.hidden = true;
  renderBuilder();
  updateUrl();
}

function renderBuilder(): void {
  if (!catalog) return;
  const { count, entries, file, requiredPlugins, channels } = buildSelection(catalog.recipes, selectedIds);
  for (const checkbox of document.querySelectorAll<HTMLInputElement>(".recipe-check")) {
    checkbox.checked = selectedIds.has(checkbox.value);
  }
  const pairButton = detail.querySelector<HTMLButtonElement>(".add-pair");
  if (pairButton) updatePairButton(pairButton);
  const counter = element("selection-count");
  counter.hidden = !count;
  counter.textContent = String(count);
  element("show-preview").textContent = count ? `Preview (${count})` : "Preview";
  element("builder-count").textContent = `${count} Recipe${count === 1 ? "" : "s"} selected`;
  clearSelection.disabled = !count;
  element("builder-requirements").hidden = !count;
  element("builder-plugins").textContent = requiredPlugins.join(" · ") || "Paper + DiscordSRV only";
  element("builder-channels").replaceChildren(...channels.map((channel) =>
    badge(channel === "global" ? channel : `${channel} · private`, `channel-${channel}`)
  ));
  existingFile.setAttribute("aria-pressed", String(!useNewFile));
  newFile.setAttribute("aria-pressed", String(useNewFile));
  element("builder-hint").textContent = useNewFile
    ? "A complete alerts.yml with one Alerts: list."
    : "Paste at the end of your Alerts: list. Match the existing indentation.";
  preview.value = useNewFile ? file : entries;
  preview.scrollTop = preview.scrollLeft = 0;
  copySelection.textContent = useNewFile ? "Copy full YAML" : count === 1 ? "Copy entry" : "Copy entries";
  copySelection.disabled = !count;
  shareSelection.disabled = !count;
  linkFallback.hidden = true;
  linkFallback.value = "";
  downloadSelection.setAttribute("aria-disabled", String(!count));
  if (file) downloadSelection.href = yamlDownloadUrl(file);
  else downloadSelection.removeAttribute("href");
  builderStatus.textContent = "";
}

function renderList(recipes: CatalogRecipe[]): void {
  recipeList.replaceChildren();
  emptyState.hidden = recipes.length > 0;
  resultCount.textContent = `${recipes.length} ${night ? "recipe" : "verified Recipe"}${recipes.length === 1 ? "" : "s"}`;

  for (const recipe of recipes) {
    const item = node("div", "recipe-item");
    const select = node("label", "select-recipe");
    select.append(selectionCheckbox(recipe));
    const button = node("button", "recipe-row");
    button.type = "button";
    button.dataset.recipeId = recipe.id;
    button.setAttribute("aria-pressed", String(recipe.id === activeRecipeId));
    if (recipe.id === activeRecipeId) button.classList.add("active");

    const top = node("span", "recipe-row-top");
    top.append(node("strong", "recipe-name", recipeName(recipe)));
    if (night) button.append(recipeIcon(recipe.id));
    top.append(badge(recipe.plugin));
    top.append(badge(recipe.channel, `channel-${recipe.channel}`));
    button.append(top, node("span", "recipe-description", recipe.description));

    const trigger = node("code", "recipe-trigger", recipe.triggers.join(", "));
    button.append(trigger);
    button.addEventListener("click", () => {
      catalogNotice.hidden = true;
      activeRecipeId = recipe.id;
      for (const row of recipeList.querySelectorAll(".recipe-row")) {
        row.classList.toggle("active", row === button);
        row.setAttribute("aria-pressed", String(row === button));
      }
      renderDetail(recipe);
      updateUrl();
      if (window.matchMedia("(max-width: 899px)").matches) {
        detail.focus({ preventScroll: true });
        detail.scrollIntoView({ block: "start" });
      } else if (night && detail.getBoundingClientRect().top < 60) {
        detail.scrollIntoView({ block: "start" });
      }
    });
    if (night) item.append(button, select);
    else item.append(select, button);
    recipeList.append(item);
  }
}

function definitionList(entries: Array<[string, string]>): HTMLDListElement {
  const list = node("dl", "facts");
  for (const [term, value] of entries) {
    list.append(node("dt", undefined, term), node("dd", undefined, value));
  }
  return list;
}

function externalLink(label: string, href: string, className?: string): HTMLAnchorElement {
  const link = node("a", className, label);
  link.href = href;
  link.target = "_blank";
  link.rel = "noreferrer";
  return link;
}

function simulatedPreview(recipe: CatalogRecipe): HTMLElement {
  const section = node("section", "simulated-preview");
  const samples = simulatedEmbeds(recipe.id);
  section.hidden = !samples.length;
  const heading = node("h3", undefined, "Simulated Discord preview");
  heading.append(node("span", undefined, "Sample data · #" + recipe.channel));
  const cards = node("div", "embed-cards");
  for (const sample of samples) {
    const example = node("div", "embed-example");
    const embed = node("div", "discord-embed");
    embed.style.borderLeftColor = sample.color;
    if (sample.thumbnail) embed.append(node("span", "sample-avatar"));
    if (sample.author) {
      const author = node("div", "embed-author", sample.author);
      author.prepend(node("span", "sample-avatar"));
      embed.append(author);
    }
    if (sample.title) embed.append(node("strong", "embed-title", sample.title));
    if (sample.broadcast) {
      const command = node("div", "embed-command", sample.author ? "Full" : "Compact");
      command.append(node("code", undefined, sample.broadcast.command));
      example.append(command);
      embed.append(node("code", "embed-message", "# " + sample.broadcast.message));
    }
    if (sample.body) embed.append(node("div", undefined, sample.body));
    if (sample.fields) {
      const fields = node("dl", "embed-fields");
      for (const [label, value] of sample.fields) {
        const field = node("div");
        field.append(node("dt", undefined, label + ":"), node("dd", undefined, value));
        fields.append(field);
      }
      embed.append(fields);
    }
    if (sample.caption) embed.append(node("small", undefined, sample.caption));
    if (sample.footer) embed.append(node("div", "embed-footer", sample.footer));
    example.append(embed);
    cards.append(example);
  }
  section.append(heading, cards);
  return section;
}

function updatePairButton(button: HTMLButtonElement): void {
  const both = selectedIds.has(activeRecipeId) && selectedIds.has(button.value);
  button.disabled = both;
  button.textContent = both ? "Both selected" : "Add both to builder";
}

function recipeTools(recipe: CatalogRecipe): HTMLElement {
  const tools = node("div", "recipe-tools");
  // A text search for "enter" can hide "leave". Still respect version and destination filters.
  const other = relatedRecipe(filteredRecipes(""), recipe.id);
  if (other) {
    const pair = node("div", "related-recipe", "Pairs with");
    const show = node("button", "recipe-name", recipeName(other));
    show.addEventListener("click", () => {
      catalogNotice.hidden = true;
      if (!filteredRecipes().includes(other)) searchInput.value = "";
      activeRecipeId = other.id;
      render();
      detail.focus({ preventScroll: true });
    });
    const add = node("button", "add-pair");
    add.value = other.id;
    updatePairButton(add);
    add.addEventListener("click", () => {
      selectedIds.add(recipe.id);
      selectedIds.add(other.id);
      selectionChanged();
    });
    pair.append(show, add);
    tools.append(pair);
  }
  tools.append(installGuide.content.cloneNode(true));
  return tools;
}

function renderDetail(recipe: CatalogRecipe | undefined): void {
  detail.replaceChildren();
  detail.tabIndex = -1;
  if (!recipe) {
    detail.append(node("div", "detail-placeholder", "Choose a Recipe to inspect its trigger and YAML."));
    return;
  }

  const heading = node("div", "detail-heading");
  const titleGroup = node("div");
  titleGroup.append(node("div", "eyebrow", recipe.id), node("h2", undefined, recipe.description));
  heading.append(titleGroup, badge(`v${recipe.version} · b${recipe.build}`, "version-badge"));

  const actions = node("div", "detail-actions");
  const copyEntry = node("button", "action primary-action", "Copy entry");
  const copyFile = node("button", "action", "Copy full YAML");
  const download = node("a", "action", "Download Recipe");
  download.download = recipe.relativePath.split("/").at(-1) ?? "alerts.yml";
  download.href = yamlDownloadUrl(recipe.yaml);
  const copyStatus = node("p", "copy-status");
  copyStatus.setAttribute("role", "status");
  const manualCopy = node("textarea", "yaml-preview");
  manualCopy.hidden = true;
  manualCopy.readOnly = true;
  manualCopy.wrap = "off";
  manualCopy.rows = 6;
  manualCopy.setAttribute("aria-label", "Selected YAML for manual copying");
  copyEntry.addEventListener("click", () => copyYaml(
    recipe.entryYaml, manualCopy, copyStatus, "Entry copied. Paste at the end of your Alerts: list."
  ));
  copyFile.addEventListener("click", () => copyYaml(
    recipe.yaml, manualCopy, copyStatus, "Full Recipe copied with its own Alerts: key."
  ));
  const sourceLink = externalLink("View source", `https://github.com/mrfdev/1MB-DiscordSRV-Alerts/blob/main/${recipe.relativePath}`);
  actions.append(copyEntry, copyFile, download, sourceLink);
  const hint = node("p", "install-note", "Use Copy entry for an existing Alerts: list. Full YAML includes its own Alerts: key.");

  const triggerBlock = node("section", "detail-section");
  triggerBlock.append(node("h3", undefined, "Trigger"));
  for (const trigger of recipe.triggers) triggerBlock.append(node("code", "trigger-block", trigger));

  const facts = definitionList([
    ["Plugin", recipe.plugin],
    ["Destination", recipe.channel],
    ["Audience", recipe.audience],
    ["Authors", recipe.authors.join(", ")],
    ["Credits", recipe.credits.join(", ") || "Original author only"],
    ["Tested", `${recipe.verifiedRuntime.paper} · Java ${recipe.verifiedRuntime.java} · DiscordSRV ${recipe.verifiedRuntime.discordSrv}`],
    ["Verified", recipe.verifiedRuntime.date]
  ]);

  const requirements = node("section", "detail-section");
  requirements.append(node("h3", undefined, "Required plugins"));
  const requiredList = node("ul", "inline-list");
  for (const requirement of recipe.requiredPlugins.length ? recipe.requiredPlugins : ["Paper + DiscordSRV only"]) {
    requiredList.append(node("li", undefined, requirement));
  }
  requirements.append(requiredList);

  const origins = node("section", "detail-section");
  origins.append(node("h3", undefined, "Origins"));
  const originList = node("ul", "origin-list");
  recipe.originUrls.forEach((url, index) => {
    const item = node("li");
    item.append(externalLink(`Origin ${index + 1}`, url));
    originList.append(item);
  });
  origins.append(originList);

  const gallery = node("section", "detail-section screenshot-gallery");

  if (recipe.screenshots.length > 0) {
    gallery.append(node("h3", undefined, "Screenshots from earlier tests"));
    gallery.append(node("p", undefined, "Screenshots show earlier tests. The current Recipe may use different wording, colors or timestamps."));
    for (const screenshot of recipe.screenshots) {
      const image = node("img");
      image.src = `${import.meta.env.BASE_URL}generated/${screenshot}`;
      image.alt = `Discord output example for ${recipe.id}`;
      image.loading = "lazy";
      gallery.append(image);
    }
  }

  if (!night) {
    const codeSection = node("section", "code-section");
    const pre = node("pre");
    pre.append(node("code", undefined, recipe.yaml));
    codeSection.append(node("h3", undefined, "Full Recipe YAML"), pre);
    detail.append(heading, actions, hint, copyStatus, manualCopy, simulatedPreview(recipe), recipeTools(recipe),
      triggerBlock, facts, requirements, origins);
    if (recipe.screenshots.length) detail.append(gallery);
    detail.append(codeSection);
    return;
  }

  const back = node("button", "back-to-results", "Back to recipes");
  back.prepend(icon("back"));
  back.addEventListener("click", () => {
    recipeList.querySelector<HTMLButtonElement>(".active")?.focus({ preventScroll: true });
    document.querySelector(".catalog")!.scrollIntoView({ block: "start" });
  });
  const title = node("h2", "recipe-name", recipeName(recipe));
  const verified = node("span", "verified", "Verified");
  verified.prepend(icon("check"));
  title.append(verified);
  titleGroup.replaceChildren(title, node("div", "recipe-meta",
    `${recipe.plugin}  ·  #${recipe.channel}  ·  v${recipe.version}  ·  b${recipe.build}`));
  copyEntry.prepend(icon("copy"));
  copyEntry.title = "Copy one entry for an existing Alerts: list";
  copyFile.prepend(icon("copy"));
  download.replaceChildren(icon("download"));
  download.title = "Download Recipe";
  download.setAttribute("aria-label", download.title);
  actions.replaceChildren(copyEntry, download);
  heading.replaceChildren(recipeIcon(recipe.id), titleGroup, actions);
  sourceLink.append(icon("source"));

  const summary = node("section", "recipe-info");
  summary.append(triggerBlock, requirements, facts);
  if (recipe.originUrls.length) summary.append(origins);
  const panels = [
    { title: "YAML", mark: icon("code"), content: yamlViewer(recipe.yaml, download.download, copyFile) },
    { title: "Details", mark: icon("info"), content: summary }
  ];
  if (recipe.screenshots.length) {
    panels.push({ title: `Examples (${recipe.screenshots.length})`, mark: icon("image"), content: gallery });
  }
  const modes = node("div", "recipe-modes");
  modes.setAttribute("role", "group");
  modes.setAttribute("aria-label", "Recipe view");
  const buttons = panels.map(({ title, mark, content }, index) => {
    const button = node("button", undefined, title);
    button.prepend(mark);
    button.setAttribute("aria-pressed", String(index === 0));
    content.hidden = index !== 0;
    button.addEventListener("click", () => {
      panels.forEach((panel, i) => {
        panel.content.hidden = index !== i;
        buttons[i]!.setAttribute("aria-pressed", String(index === i));
      });
    });
    return button;
  });
  modes.append(...buttons, sourceLink);
  detail.append(back, heading, node("p", "summary", recipe.description), copyStatus, manualCopy,
    simulatedPreview(recipe), recipeTools(recipe), modes, ...panels.map(panel => panel.content), hint);
}

function render(): void {
  const recipes = filteredRecipes();
  element("version-help").hidden = !versionFilter.value;
  if (!recipes.some((recipe) => recipe.id === activeRecipeId)) activeRecipeId = recipes[0]?.id ?? "";
  renderList(recipes);
  renderDetail(recipes.find((recipe) => recipe.id === activeRecipeId));
  updateUrl();
}

function hydrateFromUrl(): void {
  if (!catalog) return;
  const params = new URLSearchParams(window.location.search);
  night = params.get("theme") !== "classic";
  applyView();
  searchInput.value = params.get("q") ?? "";
  pluginFilter.value = params.get("plugin") ?? "";
  channelFilter.value = params.get("channel") ?? "";
  const tested = params.get("tested") ?? "";
  versionFilter.value = tested;
  if (tested && !versionFilter.value) versionFilter.value = "unrecorded";

  const { ids, skipped } = readSelection(catalog.recipes, params);
  selectedIds.clear();
  for (const id of ids) selectedIds.add(id);
  activeRecipeId = params.get("recipe") ?? ids[0] ?? "";
  const missing = activeRecipeId && !catalog.recipes.some(recipe => recipe.id === activeRecipeId);
  const warning = "Unavailable Recipe IDs were skipped. Check your selection before copying.";
  selectionNotice.textContent = skipped ? warning : "";
  selectionNotice.hidden = !skipped;
  catalogNotice.textContent = missing ? "The linked Recipe is unavailable in this catalog." : selectionNotice.textContent;
  catalogNotice.hidden = !catalogNotice.textContent;
  renderBuilder();
  const selectionOnly = params.has("select") && !["recipe", "q", "tested", "channel", "plugin"].some(key => params.has(key));
  if (selectionOnly) {
    if (!builder.open) builder.showModal();
  } else if (builder.open) builder.close();
}

async function loadCatalog(): Promise<void> {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}generated/catalog.json`, { cache: "no-cache" });
    if (!response.ok) throw new Error(`Catalog request failed (${response.status})`);
    const data = await response.json() as CatalogData;
    if (data.recipes.some((recipe) => !recipe.entryYaml)) throw new Error("Catalog is out of date. Reload to try again.");
    catalog = data;

    const plugins = [...new Set(catalog.recipes.map((recipe) => recipe.plugin))].sort();
    for (const plugin of plugins) {
      const option = node("option", undefined, plugin);
      option.value = plugin;
      pluginFilter.append(option);
    }
    const versions = [...new Set(catalog.recipes.flatMap(testedVersions))];
    for (const version of versions.sort((a, b) => a.localeCompare(b, "en", { numeric: true }))) {
      versionFilter.append(new Option(version, version));
    }
    const unrecorded = new Option("No test record", "unrecorded");
    unrecorded.hidden = true;
    versionFilter.append(unrecorded);

    const { paper, java, discordSrv } = catalog.collection.verifiedRuntime;
    element("collection-runtime").textContent = `Baseline · Paper ${paper} · Java ${java} · DiscordSRV ${discordSrv}`;
    releaseLine.textContent = `Collection v${catalog.collection.version}, build ${catalog.collection.build} · ${catalog.recipes.length} verified Recipe${catalog.recipes.length === 1 ? "" : "s"}`;
    setupBuilder(catalog.recipes);
    hydrateFromUrl();
    render();
  } catch (error) {
    releaseLine.textContent = "Catalog unavailable";
    resultCount.textContent = error instanceof Error ? error.message : "Could not load catalog.";
    emptyState.hidden = false;
  }
}

for (const control of [searchInput, pluginFilter, channelFilter, versionFilter]) {
  control.addEventListener(control === searchInput ? "input" : "change", () => {
    catalogNotice.hidden = true;
    render();
  });
}

clearFilters.addEventListener("click", () => {
  searchInput.value = "";
  pluginFilter.value = "";
  channelFilter.value = "";
  versionFilter.value = "";
  catalogNotice.hidden = true;
  searchInput.focus();
  render();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "/" && !builder.open && document.activeElement !== searchInput) {
    event.preventDefault();
    searchInput.focus();
  }
});

window.addEventListener("popstate", () => {
  hydrateFromUrl();
  render();
});

await loadCatalog();
