// Local illustrations only. Never evaluate Recipe expressions, fetch avatars or
// substitute data from a server, search query or shared link.
export interface SimulatedEmbed {
  color: string;
  author?: string;
  title?: string;
  thumbnail?: boolean;
  body?: string;
  fields?: [string, string][];
  caption?: string;
  footer?: string;
  broadcast?: { command: string; message: string };
}

const time = "Today at 14:30";

function broadcast(input: string): SimulatedEmbed {
  const compact = input.startsWith("!");
  return {
    color: "#F2C14E",
    ...(compact ? {} : { author: "📢 Server announcement" }),
    broadcast: { command: `bc ${input}`, message: compact ? input.slice(1) : input },
    footer: `Posted by Console · ${time}`
  };
}

export function simulatedEmbeds(id: string): SimulatedEmbed[] {
  switch (id) {
    case "cmi/broadcast-console-command":
      return [broadcast("Hello!"), broadcast("!Hello!")];
    case "cmi/afk-enter":
    case "cmi/afk-leave": {
      const entering = id === "cmi/afk-enter";
      return [{
        color: entering ? "#E89138" : "#3BA55D",
        title: entering ? "💤 Alex is AFK" : "👋 Alex is back after 4m 12s",
        thumbnail: true,
        fields: [["AFK reason", "Manual · Lunch"], ["World", "Survival"]]
      }];
    }
    case "mcmmo/xp-rate-start":
      return [{ color: "#9B7BEA", title: "⚡ 2× mcMMO XP activated!", caption: "/mcstats · /mcrank · /mctop" }];
    case "mcmmo/xp-rate-stop":
      return [{ color: "#E89138", title: "⏳ mcMMO XP is back to normal", caption: "Booster ended · 14:30" }];
    case "cmi/staff-message":
      return [{ color: "#5a5aff", author: "Staff chat", body: "Alex: The event area is ready.", footer: time }];
    case "cmi/player-mute":
      return [{
        color: "#e06666", author: "Player muted", footer: time,
        fields: [["Staff", "Console"], ["Player", "ExamplePlayer"], ["Duration", "10m"], ["Reason", "Spam"]]
      }];
    case "cmi/player-unmute":
      return [{ color: "#93c47d", author: "Player unmuted", body: "Console unmuted ExamplePlayer.", footer: time }];
    case "cmi/player-ban":
      return [{
        color: "#ff0000", author: "Player banned", footer: time,
        body: "Console permanently banned ExamplePlayer (example UUID).", fields: [["Reason", "Griefing"]]
      }];
    case "cmi/player-tempban":
      return [{
        color: "#ff8800", author: "CMI temporary ban", title: "ExamplePlayer was temporarily banned",
        thumbnail: true, fields: [
          ["Player", "ExamplePlayer"], ["By", "Console"], ["Started", "Today at 14:30"],
          ["Ends", "Today at 15:30"], ["Duration", "in an hour"], ["Reason", "Griefing"]
        ], footer: time
      }];
    case "cmi/player-unban":
      return [{ color: "#4dd77a", author: "Player unbanned", body: "Console unbanned ExamplePlayer.", footer: time }];
    default:
      return [];
  }
}
