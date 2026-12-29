import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, it } from "vitest";
import { parse } from "yaml";
import { REPOSITORY_ROOT } from "../src/files.js";

type Embed = { Title?: { Text: string }; Description?: string; Fields?: string[] };
type Alert = { Channel: string; Trigger: string; Embed: Embed };

async function alerts(file: string): Promise<Alert[]> {
  return parse(await readFile(path.join(REPOSITORY_ROOT, file + ".yml"), "utf8")).Alerts;
}

const profile = await alerts("profiles/1moreblock/alerts");

// Ignore expression details while checking the Markdown surrounding the output.
function layout(value = "") {
  return value.replace(/\$\{[^}]+\}|\{displayname\}/g, "{}");
}

it.each([
  ["alerts/cmi/player-ban", "Description", "`{}` permanently banned `{}`"],
  ["alerts/cmi/player-tempban", "Title", "`{}` was temporarily banned"],
  ["alerts/cmi/player-unban", "Description", "`{}` unbanned `{}`"],
  ["alerts/cmi/player-unmute", "Description", "`{}` unmuted `{}`"],
  ["alerts/cmi/staff-message", "Description", "`{}`: {}"],
  ["staging/cmi/afk-kick", "Title", "💤 `{}` was kicked for being AFK too long"],
  ["staging/cmi/player-kick", "Description", "`{}` kicked `{}`"],
  ["staging/discordsrv/account-unlinked", "Description", "Minecraft player `{}` unlinked"],
  ["staging/jobs/level-up", "Title", "💼 `{}` leveled up"],
  ["staging/jobs/level-up", "Description", "`{}` is now level"],
  ["staging/mcmmo/power-level-milestone", "Title", "🏆 `{}` reached a mcMMO milestone"]
] as const)("keeps names in inline code in %s %s", async (file, part, expected) => {
  const { Embed } = (await alerts(file))[0]!;
  expect(layout(part === "Title" ? Embed.Title?.Text : Embed.Description)).toContain(expected);
});

it.each([
  ["CreateItemLotEvent", "-# Listed by `{}` · /market"],
  ["PurchaseItemLotEvent", "-# `{}` bought from `{}` · /market"],
  ["McMMOPlayerLevelUpEvent", "{} `{}` reached power level `%mcmmo_power_level%`!"]
])("protects the public player names in %s", (event, expected) => {
  const matches = profile.filter(a => a.Channel === "global" && String(a.Trigger).endsWith("." + event));
  expect(matches).toHaveLength(1);
  const { Embed } = matches[0]!;
  const text = event === "McMMOPlayerLevelUpEvent" ? Embed.Title?.Text : Embed.Description?.split("\n").at(-1);
  expect(layout(text)).toBe(expected);
  expect(text).not.toContain(".replace('_'");
});

it("keeps both private quit alerts literal without double-escaping the nickname", () => {
  const exits = profile.filter(a => a.Trigger === "org.bukkit.event.player.PlayerQuitEvent");
  expect(exits).toHaveLength(2);
  for (const { Embed } of exits) {
    expect(layout(Embed.Title?.Text)).toBe(":arrow_left: `{}` has left the server");
    const fields = Embed.Fields!;
    expect(fields.map(layout)).toContain("Nickname:;`{}`;true");
    expect(fields.map(layout)).toContain("Quit Message:;`{}`;false");
    expect(fields.join("\n")).not.toContain("{displayname}");
  }
});
