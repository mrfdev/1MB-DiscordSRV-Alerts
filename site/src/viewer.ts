import { icon } from "./icons.js";

// Only decorate the display. Copy and download always use the source string.
export function yamlViewer(yaml: string, filename: string, copy: HTMLButtonElement) {
  const section = document.createElement("section");
  section.className = "viewer";
  const bar = document.createElement("div");
  bar.className = "viewer-bar";
  bar.append(icon("file"), filename, copy);
  const pre = document.createElement("pre");
  pre.tabIndex = 0;
  pre.setAttribute("aria-label", filename);
  const lines = yaml.trimEnd().split("\n");
  const start = lines.indexOf("Alerts:");
  const header = document.createElement("details");
  const fold = document.createElement("summary");
  fold.textContent = "Recipe metadata and credits";
  header.append(fold);
  if (start > 0) pre.append(header);
  for (const [index, line] of lines.entries()) {
    const row = document.createElement("code");
    row.dataset.line = String(index + 1);
    const match = /^(\s*(?:- )?)([\w-]+:)(.*)$/.exec(line);
    if (match) {
      const key = document.createElement("span");
      key.textContent = match[2]!;
      const value = document.createElement("span");
      value.textContent = match[3]!;
      value.className = /^ (true|false)$/.test(match[3]!) ? "boolean" : "value";
      row.append(match[1]!, key, value);
    } else {
      row.className = line.trimStart().startsWith("#") ? "comment" : "value";
      row.textContent = line;
    }
    (index < start ? header : pre).append(row);
  }
  section.append(bar, pre);
  return section;
}
