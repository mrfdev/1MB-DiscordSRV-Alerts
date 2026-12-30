// One set of outline icons for the catalog, with a fallback for new recipes.
const paths = {
  moon: "M20.9 13A9 9 0 0 1 11 3a9 9 0 1 0 9.9 10ZM17 2v5m-2.5-2.5h5M21 8v2m-1-1h2",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m0-14-1.5 1.5m-11 11L5 19",
  broadcast: "M3 9v6h5l11 5V4L8 9H3ZM8 9v6l2 6H6l-2-6m17-5v4",
  ban: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM5 5l14 14",
  mute: "M2 9h4l6-5v16l-6-5H2Zm14 0 6 6m0-6-6 6",
  clock: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v6l4 2",
  userCheck: "M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM2 21v-2q0-5 8-5 4 0 5 2m1-5 2 2 4-5",
  volume: "M2 9h4l6-5v16l-6-5H2Zm14-1q4 4 0 8m3-11q6 7 0 14",
  chat: "M5 4h14q3 0 3 3v8q0 3-3 3H9l-6 4V7q0-3 2-3ZM8 9h9m-9 4h5",
  bolt: "M14 2 3 14h8l-1 8 11-12h-8Z",
  stop: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9h6v6H9Z",
  bell: "M3 17q2-3 2-7a7 7 0 0 1 14 0q0 4 2 7ZM10 21h4",
  layers: "m2 7 10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5",
  panels: "M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM3 9h18M10 9v11",
  search: "M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Zm-2 5.5 5 5",
  copy: "M9 10q0-1 1-1h10q1 0 1 1v10q0 1-1 1H10q-1 0-1-1ZM5 15H4q-1 0-1-1V4q0-1 1-1h10q1 0 1 1v1",
  download: "M12 3v12m-5-5 5 5 5-5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4",
  source: "M14 3h7v7m0-7L10 14m0-9H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5",
  code: "m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16",
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 16v-5h-1m1-4v.5",
  image: "M3 5q0-2 2-2h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2ZM3 17l6-6 5 5 3-3 4 4M16 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0",
  check: "m9 4 3-2 3 2h3l1 3 3 2-1 3 1 3-3 2-1 3h-3l-3 2-3-2H6l-1-3-3-2 1-3-1-3 3-2 1-3ZM8 12l3 3 5-6",
  file: "M6 2h8l5 5v15H5V2ZM14 2v6h5M9 13h6m-6 4h4",
  back: "M20 12H4m7-7-7 7 7 7"
};

export function icon(name: keyof typeof paths) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("icon");
  const path = document.createElementNS(svg.namespaceURI, "path");
  path.setAttribute("d", paths[name]);
  svg.append(path);
  return svg;
}

const recipes: Record<string, keyof typeof paths> = {
  "cmi/afk-enter": "moon", "cmi/afk-leave": "sun", "cmi/broadcast-console-command": "broadcast",
  "cmi/player-ban": "ban", "cmi/player-mute": "mute", "cmi/player-tempban": "clock",
  "cmi/player-unban": "userCheck", "cmi/player-unmute": "volume", "cmi/staff-message": "chat",
  "mcmmo/xp-rate-start": "bolt", "mcmmo/xp-rate-stop": "stop"
};

export function recipeIcon(id: string) {
  const name = recipes[id] ?? "bell";
  const mark = document.createElement("span");
  mark.className = "recipe-icon " + name;
  mark.append(icon(name));
  return mark;
}
