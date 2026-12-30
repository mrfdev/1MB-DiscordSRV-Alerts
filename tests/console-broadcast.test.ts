import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, it } from "vitest";
import { parse } from "yaml";
import { REPOSITORY_ROOT } from "../src/files.js";
import { loadRecipe } from "../src/recipes.js";

type Alert = {
  Channel: string;
  Trigger: string;
  Conditions: string[];
  Embed: { Author: { Name: string }; Description: string };
};

const { Alerts }: { Alerts: Alert[] } = parse(await readFile(path.join(REPOSITORY_ROOT, "profiles/1moreblock/alerts.yml"), "utf8"));
const broadcasts = Alerts.filter(alert =>
  alert.Channel === "global" && alert.Conditions?.some(condition => /\b(?:bc|broadcast)\b/i.test(condition))
);

it("includes exactly one broadcast for each permitted sender", () => {
  expect(broadcasts).toHaveLength(2);
});

it.each([
  ["alerts/cmi/broadcast-console-command.yml", "org.bukkit.event.server.ServerCommandEvent",
    "#sender == #server.getConsoleSender()", "Console", "{botavatarurl}", false],
  ["staging/cmi/broadcast-player-command.yml", "org.bukkit.event.player.PlayerCommandPreprocessEvent",
    '#player.hasPermission("cmi.command.broadcast")', "${#player.getName()}", "{embedavatarurl}", true]
] as const)("keeps the profile in sync with %s", async (file, trigger, permission, sender, avatar, ignoreCancelled) => {
  const { recipe, issues } = await loadRecipe(path.join(REPOSITORY_ROOT, file));
  expect(issues).toEqual([]);
  const matches = broadcasts.filter(alert => alert.Trigger === trigger);
  expect(matches).toEqual(recipe!.alerts);
  expect(matches[0]!.Conditions).toContain(permission);
  expect(matches[0]).toMatchObject({ IgnoreCancelled: ignoreCancelled });
  expect(matches[0]!.Embed).toMatchObject({
    Color: "#F2C14E",
    Author: { ImageUrl: avatar, Name: expect.stringContaining('? "" : "📢 Server announcement"') },
    Description: expect.stringMatching(/^```md\n# \$\{[^\n]+\}\n```$/),
    Footer: { Text: "Posted by " + sender },
    Timestamp: true
  });
});

// Run the actual YAML regexes with Java's case-insensitive flag and whole-string matches semantics.
function commandPattern(expression: string, method: "matches" | "replaceFirst") {
  const pattern = expression.split(method + '("(?i)')[1]?.split('"')[0];
  if (!pattern) throw new Error("Missing command pattern in " + expression);
  return new RegExp(method === "matches" ? "^(?:" + pattern + ")$" : pattern, "i");
}

it("removes one leading ! only for compact announcements across all CMI aliases", () => {
  for (const { Conditions, Embed } of broadcasts) {
    const accepted = commandPattern(Conditions[0]!, "matches");
    const compact = commandPattern(Embed.Author.Name, "matches");
    const prefix = commandPattern(Embed.Description, "replaceFirst");
    for (const alias of ["bc", "broadcast", "cmi broadcast", "cmi bc", "CMI   Bc"]) {
      for (const [message, hidden, text] of [
        ["hello!", false, "hello!"],
        ["hello !there", false, "hello !there"],
        ["!HAPPY NEW YEAR !!!", true, "HAPPY NEW YEAR !!!"],
        ["!!hello", true, "!hello"],
        ["!  hello  there", true, "hello  there"]
      ] as const) {
        const command = alias + "   " + message;
        expect(accepted.test(command)).toBe(true);
        expect(compact.test(command)).toBe(hidden);
        expect(command.replace(prefix, "")).toBe(text);
      }
    }
    for (const command of ["bc", "cmi broadcast", "bc !", "cmi bc !", "bcx hello", "cmi broadcaster !hello", "say bc !hello"]) {
      expect(accepted.test(command)).toBe(false);
    }
  }
});
