import github.scarsz.discordsrv.util.MessageUtil;
import github.scarsz.discordsrv.util.NamedValueFormatter;
import github.scarsz.discordsrv.util.SpELExpressionBuilder;
import github.scarsz.discordsrv.dependencies.kyori.adventure.text.serializer.plain.PlainTextComponentSerializer;
import github.scarsz.discordsrv.api.events.DiscordGuildMessageSentEvent;
import github.scarsz.discordsrv.dependencies.jda.api.JDA;
import github.scarsz.discordsrv.dependencies.jda.api.entities.Message;
import github.scarsz.discordsrv.dependencies.jda.api.entities.Guild;
import github.scarsz.discordsrv.dependencies.jda.api.entities.SelfUser;
import github.scarsz.discordsrv.dependencies.jda.api.entities.TextChannel;
import github.scarsz.discordsrv.dependencies.jda.api.entities.User;
import me.arsmagica.API.PyroFishCatchEvent;
import me.arsmagica.API.TournamentEndEvent;
import me.arsmagica.API.TournamentStartEvent;
import org.bukkit.entity.Player;
import org.bukkit.event.Event;
import org.bukkit.inventory.ItemStack;
import org.bukkit.inventory.meta.ItemMeta;
import org.yaml.snakeyaml.Yaml;
import org.yaml.snakeyaml.constructor.SafeConstructor;

import java.lang.reflect.Proxy;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.jar.JarFile;
import java.util.regex.Pattern;

/** Uses the supplied plugin's real public events and DiscordSRV's actual SpEL/formatters. */
public class VerifyPyroFishingPro {
    private static final Pattern EXPRESSIONS = Pattern.compile("\\\\([^\\\\])|\\$\\{(.+?)}");
    private static int checks;
    private static RelayConfiguration discord;

    private static void check(boolean result, String message) {
        checks++;
        if (!result) throw new AssertionError(message);
    }

    private static Player player(String name) {
        return (Player) Proxy.newProxyInstance(Player.class.getClassLoader(), new Class<?>[]{Player.class},
            (proxy, method, args) -> switch (method.getName()) {
                case "getName", "getDisplayName" -> name;
                case "getUniqueId" -> UUID.fromString("11111111-2222-4333-8444-555555555555");
                case "toString" -> "Test player " + name;
                default -> throw new AssertionError("Unexpected player access: " + method.getName());
            });
    }

    public static class FishItem extends ItemStack {
        private final ItemMeta metadata;
        public FishItem(boolean hasMetadata, String displayName) {
            super();
            metadata = !hasMetadata ? null : (ItemMeta) Proxy.newProxyInstance(
                ItemMeta.class.getClassLoader(), new Class<?>[]{ItemMeta.class}, (proxy, method, args) -> switch (method.getName()) {
                    case "hasDisplayName" -> displayName != null;
                    case "getDisplayName" -> displayName;
                    case "toString" -> "Test fish metadata";
                    default -> throw new AssertionError("Unexpected metadata access: " + method.getName());
                });
        }
        @Override public boolean hasItemMeta() { return metadata != null; }
        @Override public ItemMeta getItemMeta() { return metadata; }
    }

    private static Map<?, ?> recipe(Path directory, String slug) throws Exception {
        Map<?, ?> document = new Yaml(new SafeConstructor()).load(Files.readString(directory.resolve(slug + ".yml")));
        return (Map<?, ?>) ((List<?>) document.get("Alerts")).getFirst();
    }

    private static boolean qualifies(Map<?, ?> alert, Object event) {
        if (!event.getClass().getName().equals(alert.get("Trigger"))) return false;
        for (Object condition : (List<?>) alert.get("Conditions")) {
            var expression = new SpELExpressionBuilder((String) condition).withVariable("event", event);
            if (event instanceof DiscordGuildMessageSentEvent sent) {
                expression.withVariable("discordsrv", discord).withVariable("jda", sent.getJda());
            }
            Boolean result = expression.evaluate(event, Boolean.class);
            check(result != null, "Condition returned null: " + condition);
            if (!result) return false;
        }
        return true;
    }

    private static String description(Map<?, ?> alert, Object event, String playerName) {
        Map<?, ?> embed = (Map<?, ?>) alert.get("Embed");
        String template = (String) embed.get("Description");
        String expanded = NamedValueFormatter.format(template, EXPRESSIONS, expression ->
            new SpELExpressionBuilder(expression).withVariable("event", event).evaluate(event));
        String result = NamedValueFormatter.format(expanded, key -> key.equals("name") ? playerName : "{" + key + "}");
        check(!result.contains("${") && !result.contains("{name}"), "Unresolved output: " + result);
        return result;
    }

    private static String visible(String message) {
        return PlainTextComponentSerializer.plainText().serialize(MessageUtil.reserializeToMinecraft(message));
    }

    public record RelayConfiguration(String getVersion) {
        public RelayConfiguration getPluginMeta() { return this; }
        public Map<String, String> getChannels() { return Map.of("pfp-results", "private-relay"); }
    }

    private static <T> T fake(Class<T> type, Map<String, Object> methods) {
        return type.cast(Proxy.newProxyInstance(type.getClassLoader(), new Class<?>[]{type}, (proxy, method, args) -> {
            if (method.getName().equals("toString")) return "Fixture " + type.getSimpleName();
            if (!methods.containsKey(method.getName())) throw new AssertionError("Unexpected access: " + method);
            return methods.get(method.getName());
        }));
    }

    private static DiscordGuildMessageSentEvent relay(String content, String channel, String author, boolean hasEmbed) {
        TextChannel textChannel = fake(TextChannel.class, Map.of("getId", channel));
        User user = fake(User.class, Map.of("getId", author));
        SelfUser self = fake(SelfUser.class, Map.of("getId", "test-bot"));
        JDA jda = fake(JDA.class, Map.of("getSelfUser", self));
        Message message = fake(Message.class, Map.of("getTextChannel", textChannel, "getContentRaw", content,
            "getAuthor", user, "getGuild", fake(Guild.class, Map.of()),
            "getTimeCreated", OffsetDateTime.parse("2026-12-12T19:46:00.500+01:00"),
            "getEmbeds", hasEmbed ? java.util.Collections.singletonList(null) : List.of()));
        return new DiscordGuildMessageSentEvent(jda, message);
    }

    private static void checkResults(Map<?, ?> alert) {
        String prefix = "[PFP-PLACEHOLDERS-v1]|";
        String valid = prefix + "Most Fish Caught|_angler_|.bedrock|N/A";
        var event = relay(valid, "private-relay", "test-bot", false);
        check(qualifies(alert, event), "Valid captured winners rejected");
        check(!qualifies(alert, relay(valid, "elsewhere", "test-bot", false)), "Wrong relay channel accepted");
        check(!qualifies(alert, relay(valid, "private-relay", "other-bot", false)), "Wrong author accepted");
        check(!qualifies(alert, relay(valid, "private-relay", "test-bot", true)), "Embed feedback loop allowed");
        for (String content : List.of("ordinary chat", prefix + "Name|one|two", prefix + "Name|one|two|three|four",
                prefix + "Name||two|three", prefix + " |one|two|three", prefix + "Name|one|two| ",
                prefix + "Name|%onemb_pfp_first%|two|three", prefix + "Name|${unsafe}|two|three",
                prefix + "Name|{unsafe}|two|three", prefix + "Name|one;field|two|three", prefix + "Name|one\ntwo|two|three",
                prefix + "Name|one\rtwo|two|three", prefix + "Name|" + "x".repeat(800) + "|two|three")) {
            check(!qualifies(alert, relay(content, "private-relay", "test-bot", false)), "Malformed snapshot accepted: " + content);
        }
    }

    private static List<Map<?, ?>> checkLiveProfile(Path profile, Map<?, ?> start, Map<?, ?> results, Map<?, ?> rare) throws Exception {
        Map<?, ?> document = new Yaml(new SafeConstructor()).load(Files.readString(profile));
        List<Map<?, ?>> catches = new ArrayList<>();
        List<Map<?, ?>> starts = new ArrayList<>();
        List<Map<?, ?>> matches = new ArrayList<>();
        for (Object value : (List<?>) document.get("Alerts")) {
            Map<?, ?> alert = (Map<?, ?>) value;
            Object trigger = alert.get("Trigger");
            if (PyroFishCatchEvent.class.getName().equals(trigger) && "global".equals(alert.get("Channel"))) catches.add(alert);
            if (TournamentStartEvent.class.getName().equals(trigger)) starts.add(alert);
            boolean relay = DiscordGuildMessageSentEvent.class.getName().equals(trigger)
                && alert.get("Conditions") instanceof List<?> conditions
                && conditions.stream().anyMatch(condition -> condition.toString().contains("[PFP-PLACEHOLDERS-v1]"));
            if (relay || TournamentEndEvent.class.getName().equals(trigger)) matches.add(alert);
        }
        check(catches.equals(List.of(rare)), "Expected exactly one global rare catch matching the staged Recipe in " + profile);
        check(starts.equals(List.of(start)), "Expected exactly one start Alert matching the staged Recipe in " + profile);
        check(matches.equals(List.of(results)),
            "Expected only the staged captured-results Alert and no legacy tournament-end Alert in " + profile);
        return matches;
    }

    private static Map<String, String> winnerPlaceholders(List<String> winners) {
        return Map.of("%onemb_pfp_first%", winners.get(0), "%onemb_pfp_second%", winners.get(1),
            "%onemb_pfp_third%", winners.get(2));
    }

    private static String replayText(String template, Object event, Map<String, String> placeholders) {
        String expressions = NamedValueFormatter.format(template, EXPRESSIONS,
            expression -> new SpELExpressionBuilder(expression).withVariable("event", event)
                .withVariable("discordsrv", discord).evaluate(event));
        String result = NamedValueFormatter.format(expressions, key -> "{" + key + "}");
        // Explicit static PlaceholderAPI fixture values, not a live provider or scheduler.
        for (var placeholder : placeholders.entrySet()) result = result.replace(placeholder.getKey(), placeholder.getValue());
        check(!result.contains("${") && !result.contains("%onemb_pfp_"), "Unresolved replay output: " + result);
        return result;
    }

    private static void checkRareCatch(Map<?, ?> alert, PyroFishCatchEvent event, String fish) {
        Map<?, ?> embed = (Map<?, ?>) alert.get("Embed");
        String title = replayText((String) ((Map<?, ?>) embed.get("Title")).get("Text"), event, Map.of());
        String player = event.getPlayer().getName();
        String expected = "🎣 " + player + " caught " + fish + "!";
        check(title.equals("🎣 `" + player + "` caught " + fish.replace("_", "\\_") + "!"), "Incorrect rare catch title: " + title);
        check(visible(title).equals(expected), "Discord-visible catch changed: " + title);

        long before = System.currentTimeMillis() / 1000;
        String output = description(alert, event, player);
        String subtext = "-# " + event.getTier() + " tier · " + (event.isHotspot() ? "Hotspot bonus · " : "");
        var time = Pattern.compile(Pattern.quote(subtext) + "<t:([0-9]+):t>").matcher(output);
        check(time.matches(), "Incorrect rare catch subtext or local time: " + output);
        long seconds = Long.parseLong(time.group(1));
        check(seconds >= before && seconds <= System.currentTimeMillis() / 1000, "Incorrect catch time: " + seconds);
    }

    private record Podium(String title, String description) {}

    private static void checkPodium(String context, Podium podium, String tournament, List<String> winners) {
        String title = "🎣 " + tournament;
        String row = "🥇\u00a0**`" + winners.get(0) + "`**\u2003🥈\u00a0`" + winners.get(1) + "`\u2003🥉\u00a0`" + winners.get(2) + "`";
        String expected = row + "\n-# Tournament ended · <t:1797101160:f>";
        check(podium.title().equals(title.replace("_", "\\_")), context + " incorrect title: " + podium.title());
        check(visible(podium.title()).equals(title), context + " visible title changed: " + podium.title());
        check(podium.description().equals(expected), context + " expected " + expected + " but rendered " + podium.description());
        check(visible(podium.description().lines().findFirst().orElseThrow()).equals(row.replace("**", "").replace("`", "")),
            context + " Discord-visible names changed: " + podium.description());
    }

    private static void replayEvent(List<Map<?, ?>> alerts, Object event, Map<String, String> placeholders,
                                    List<Podium> output) {
        for (Map<?, ?> alert : alerts) {
            if (!qualifies(alert, event)) continue;
            Map<?, ?> embed = (Map<?, ?>) alert.get("Embed");
            check("#3BA55D".equals(embed.get("Color")), "Results should match the AFK return color");
            check(Boolean.FALSE.equals(embed.get("Timestamp")), "Duplicate native timestamp");
            check(!embed.containsKey("Fields"), "Compact results should not include extra fields");
            String title = (String) ((Map<?, ?>) embed.get("Title")).get("Text");
            output.add(new Podium(replayText(title, event, placeholders),
                replayText((String) embed.get("Description"), event, placeholders)));
        }
    }

    private static TournamentEndEvent tournamentEnd(String name) throws ReflectiveOperationException {
        // 4.9.35 adds a leaderboard argument. The relay reads winners from the captured message.
        try {
            return TournamentEndEvent.class.getConstructor(String.class, Map.class).newInstance(name, Map.of());
        } catch (NoSuchMethodException legacy) {
            return TournamentEndEvent.class.getConstructor(String.class).newInstance(name);
        }
    }

    private static void resultsReplay(String source, List<Map<?, ?>> alerts) throws ReflectiveOperationException {
        List<String> fresh = List.of("Fresh_First", "FreshSecond", ".FreshThird");
        Map<String, String> old = winnerPlaceholders(List.of("OLD_First", "OLD_Second", "OLD_Third"));
        for (String scenario : List.of("three", "one", "overwrite", "underscores", "mixed", "empty", "cancel")) {
            List<Podium> output = new ArrayList<>();
            String tournament = scenario.equals("underscores") ? "_Most_Fish_" : "Most Fish Caught";
            // Replay the ordering established by the recorded 4.9.31 runtime investigation:
            // the end event precedes StopCommands; only completed results produce a relay.
            // These real events and formatters do not establish live scheduling behavior.
            replayEvent(alerts, tournamentEnd(tournament), old, output);
            boolean hasResults = !scenario.equals("empty") && !scenario.equals("cancel");
            List<String> expected = switch (scenario) {
                case "one" -> List.of("Fresh_First", "N/A", "N/A");
                case "underscores" -> List.of("_angler_", ".Bed_rock", "__Third__");
                case "mixed" -> List.of("___name_", "name_name_", "_name__");
                default -> fresh;
            };
            if (hasResults) {
                var captured = relay("[PFP-PLACEHOLDERS-v1]|" + tournament + "|" + String.join("|", expected),
                    "private-relay", "test-bot", false);
                Map<String, String> current = winnerPlaceholders(scenario.equals("overwrite")
                    ? List.of("LATER_TOURNAMENT", "LATER_TOURNAMENT", "LATER_TOURNAMENT") : expected);
                replayEvent(alerts, captured, current, output);
            }
            String context = source + " " + scenario + " replay";
            check(output.size() == (hasResults ? 1 : 0), context + " emitted " + output.size() + " podiums: " + output);
            if (hasResults) checkPodium(context, output.getFirst(), tournament, expected);
        }
        System.out.println("PASS: " + source + " results replay (three, one, overwrite, underscores, mixed, empty, cancel)");
    }

    public static void main(String[] args) throws Exception {
        var source = NamedValueFormatter.class.getProtectionDomain().getCodeSource().getLocation();
        try (JarFile jar = new JarFile(Path.of(source.toURI()).toFile())) {
            Map<?, ?> plugin = new Yaml(new SafeConstructor()).load(jar.getInputStream(jar.getJarEntry("plugin.yml")));
            discord = new RelayConfiguration((String) plugin.get("version"));
        }
        try (JarFile jar = new JarFile(args[0])) {
            Map<?, ?> plugin = new Yaml(new SafeConstructor()).load(jar.getInputStream(jar.getJarEntry("plugin.yml")));
            System.out.println("Inspecting " + plugin.get("name") + " " + plugin.get("version") + " (from plugin.yml)");
        }
        Path directory = Path.of(args[1]);
        Map<?, ?> all = recipe(directory, "custom-fish-catch");
        Map<?, ?> rare = recipe(directory, "rare-fish-catch");
        Map<?, ?> start = recipe(directory, "tournament-start");
        Map<?, ?> end = recipe(directory, "tournament-end");
        Map<?, ?> results = recipe(directory, "tournament-results");
        Player player = player("_angler_");
        Player bedrock = player(".bedrock");
        ItemStack named = new FishItem(true, "§bSea_Queen");
        Map<?, ?> rareEmbed = (Map<?, ?>) rare.get("Embed");
        check("#62C6DE".equals(rareEmbed.get("Color")), "Incorrect rare catch color");
        check(Boolean.FALSE.equals(rareEmbed.get("Timestamp")), "Duplicate rare catch timestamp");
        check(!rareEmbed.containsKey("Fields") && !rareEmbed.containsKey("Footer"), "Unexpected extra catch details");

        // Reproduce server-thread type visibility; only JDK types are available to T(...).
        Thread.currentThread().setContextClassLoader(ClassLoader.getPlatformClassLoader());
        checkRareCatch(rare, new PyroFishCatchEvent(player("Alex"), "Platinum", 7, false,
            new FishItem(true, "Rouge Fish")), "Rouge Fish");
        checkRareCatch(rare, new PyroFishCatchEvent(player("Long_Fisher_Name"), "Divine", 7, true,
            new FishItem(true, "§b🐟 Epic Player Fish - Sea_Lion")), "🐟 Epic Player Fish - Sea_Lion");
        checkRareCatch(rare, new PyroFishCatchEvent(player("___name_"), "Mythical", 7, true,
            new FishItem(true, "§a_Sea_Queen_")), "_Sea_Queen_");
        for (String tier : List.of("Bronze", "Silver", "Gold", "Diamond", "Platinum", "Mythical", "Divine", "mYtHiCaL", "Unknown")) {
            for (boolean hotspot : List.of(false, true)) {
                PyroFishCatchEvent event = new PyroFishCatchEvent(player, tier, 7, hotspot, named);
                check(!event.isAsynchronous(), "Unexpected async legacy catch event");
                check(qualifies(all, event), "Custom catch rejected: " + tier);
                boolean expectedRare = List.of("platinum", "mythical", "divine").contains(tier.toLowerCase(java.util.Locale.ROOT));
                check(qualifies(rare, event) == expectedRare, "Incorrect rare filter for " + tier);
                if (expectedRare) checkRareCatch(rare, event, "Sea_Queen");
                String output = description(all, event, player.getName());
                check(output.contains("`_angler_` caught `Sea_Queen`"), "Fish/player formatting: " + output);
                check(output.contains("**" + (hotspot ? "yes" : "no") + "**"), "Incorrect Hotspot output");
                check(visible(output).contains("_angler_ caught Sea_Queen"), "Discord-visible names changed");
            }
        }
        for (Map<?, ?> alert : List.of(all, rare)) {
            check(!qualifies(alert, new PyroFishCatchEvent(null, "Mythical", 7, false, named)), "Null player accepted");
            check(!qualifies(alert, new PyroFishCatchEvent(player, null, 7, false, named)), "Null tier accepted");
            check(!qualifies(alert, new PyroFishCatchEvent(player, "", 7, false, named)), "Empty tier accepted");
        }
        for (ItemStack missingName : new ItemStack[]{null, new FishItem(false, null), new FishItem(true, null)}) {
            var event = new PyroFishCatchEvent(bedrock, "Mythical", 7, false, missingName);
            checkRareCatch(rare, event, "fish #7");
            check(description(all, event, bedrock.getName()).contains("`.bedrock` caught `fish #7`"),
                "Fish-number fallback or Bedrock prefix failed");
        }
        var colored = new PyroFishCatchEvent(player, "Mythical", 7, false,
            new FishItem(true, "§x§f§f§0§0§a§a&lKing's `Fish`"));
        checkRareCatch(rare, colored, "King's Fish");
        check(description(all, colored, player.getName()).contains("`King's Fish`"), "Hex color/backtick formatting");
        for (Map<?, ?> alert : List.of(start, end)) {
            boolean isStart = alert == start;
            for (String name : new String[]{null, "", "   ", "§6MOST_FISH", "Most Fish Caught"}) {
                Event event = isStart ? new TournamentStartEvent(name) : tournamentEnd(name);
                check(qualifies(alert, event) == (name != null && !name.isBlank()), "Tournament name guard failed");
                check(!qualifies(isStart ? end : start, event), "Tournament routed to the wrong Recipe");
                if (name != null && !name.isBlank()) {
                    long before = System.currentTimeMillis() / 1000;
                    String output = description(alert, event, "");
                    String clean = name.replace("§6", "");
                    if (isStart) {
                        Map<?, ?> embed = (Map<?, ?>) start.get("Embed");
                        String title = replayText((String) ((Map<?, ?>) embed.get("Title")).get("Text"), event, Map.of());
                        check(title.equals("🎣 " + clean.replace("_", "\\_")), "Incorrect start title: " + title);
                        check(visible(title).equals("🎣 " + clean), "Discord-visible start title changed: " + title);
                        check("#3BA55D".equals(embed.get("Color")), "Start should match the results color");
                        check(!embed.containsKey("Fields"), "Compact start should not include extra fields");
                        check(Boolean.FALSE.equals(embed.get("Timestamp")), "Duplicate start timestamp");
                        var time = Pattern.compile("Grab your rod and join in!\n-# Tournament started · <t:([0-9]+):f>").matcher(output);
                        check(time.matches(), "Incorrect start invitation or localized time: " + output);
                        long seconds = Long.parseLong(time.group(1));
                        check(seconds >= before && seconds <= System.currentTimeMillis() / 1000, "Incorrect start time: " + seconds);
                    } else {
                        check(output.contains("`" + clean + "` fishing tournament has ended"), "Tournament output: " + output);
                    }
                }
                check(event.getHandlers() == event.getClass().getMethod("getHandlerList").invoke(null), "Invalid handler list");
            }
        }
        checkResults(results);
        resultsReplay("Staged Recipe", List.of(results));
        resultsReplay("1MoreBlock Live Profile", checkLiveProfile(Path.of(args[2]), start, results, rare));
        System.out.println("PASS: " + checks + " API, condition, fallback, Discord formatting, and recorded-order replay checks. No server events or Discord messages were sent; replay does not verify live scheduling.");
    }
}
