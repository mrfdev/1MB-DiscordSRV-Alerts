# Public alert style

Use this palette for player-facing DiscordSRV classic embeds. Staff and audit logs have separate layouts.

## Border colors

| Color | `Embed.Color` | When to use it |
|---|---|---|
| Green | `#3BA55D` | Joined, returned, server reopened, purchase completed |
| Orange | `#E89138` | Left, away, maintenance in progress, booster ended |
| Aqua | `#62C6DE` | Rare catches, discoveries, new market listings |
| Purple | `#9B7BEA` | Active XP boosters and special events |
| Gold | `#F2C14E` | Server announcements and achievement milestones |
| Blue | `#5865F2` | Discord account links and nickname changes |
| Red | `#E05252` | Reserved for warnings and failures |

## Compact layout

- Lead with one emoji and a short title such as **⚡ 2× mcMMO XP activated!** or **🛠️ Maintenance in progress**. State the status in words so color is optional.
- For a short update, put the entire message in the title and use one gray line for supporting details. Discord can display gray subtext larger than ordinary description text.
- When a message needs a separate description, keep related details together. For a listing, show quantity, item and price on one line, as in **64× Diamond** · `$12,500`.
- Use the final line for secondary details such as the seller and `/market`. Start that line with `-# ` in `Embed.Description` for gray subtext.
- Use `<t:UNIX_SECONDS:t>` for local time alone or `<t:UNIX_SECONDS:f>` to include the date. Set `Embed.Timestamp` to `false` to avoid a second timestamp.

## Server announcements

Show the avatar and 📢 Server announcement row by default. When a CMI broadcast message starts with `!`, omit that row and remove only the first `!`. Both formats keep the gold border, highlighted message, sender and timestamp.

For [CMI broadcasts](../alerts/cmi/broadcast-console-command.yml), put the message in a fenced `md` code block with a leading `# `. This restores the blue heading seen in the original Discord examples. Discord controls the exact color and font size. Keep attribution outside the block in `Embed.Footer.Text` and use `Embed.Timestamp: true` so the sender and local time share the smaller native footer.

The [Live Profile](../profiles/1moreblock/README.md#public-alert-layouts) shows how the public layouts fit together. For a reusable example, see the [booster end Recipe](../alerts/mcmmo/xp-rate-stop.yml).
