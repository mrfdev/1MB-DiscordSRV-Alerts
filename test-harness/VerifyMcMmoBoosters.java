import github.scarsz.configuralize.DynamicConfig;
import github.scarsz.discordsrv.DiscordSRV;
import github.scarsz.discordsrv.util.MessageFormatResolver;
import github.scarsz.discordsrv.util.NamedValueFormatter;
import github.scarsz.discordsrv.util.SpELExpressionBuilder;
import net.kyori.adventure.text.serializer.legacy.LegacyComponentSerializer;
import org.bukkit.event.server.BroadcastMessageEvent;
import org.yaml.snakeyaml.Yaml;
import org.yaml.snakeyaml.constructor.SafeConstructor;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/** Replay mcMMO's public output, including the two-line start and reset broadcasts. */
public class VerifyMcMmoBoosters {
    private static final String END_TITLE = "⏳ mcMMO XP is back to normal";
    private static final Pattern END_TIME = Pattern.compile("-# Booster ended · <t:([0-9]+):t>");
    private static final Pattern EXPRESSIONS = Pattern.compile("\\\\([^\\\\])|\\$\\{(.+?)}");
    private static final DynamicConfig config = new DynamicConfig();
    private static List<?> alerts;

    public record McMMO(boolean active) {
        public boolean isXPEventEnabled() { return active; }
    }

    private static void replay(String scenario, boolean active, List<String> lines, String... expected) {
        List<String> titles = new ArrayList<>();
        for (String line : lines) {
            var message = LegacyComponentSerializer.legacySection().deserialize(line);
            var event = new BroadcastMessageEvent(false, message, Set.of());
            for (int i = 0; i < alerts.size(); i++) {
                var alert = (Map<?, ?>) alerts.get(i);
                if (!"global".equals(alert.get("Channel")) || !event.getClass().getName().equals(alert.get("Trigger"))) continue;
                var conditions = (List<?>) alert.get("Conditions");
                if (!conditions.stream().allMatch(c -> new SpELExpressionBuilder((String) c)
                    .withVariable("event", event).withVariable("plugins", Map.of("mcMMO", new McMMO(active)))
                    .evaluate(event, Boolean.class))) continue;
                var format = MessageFormatResolver.getMessageFromConfiguration(config, "Alerts." + i);
                long before = System.currentTimeMillis() / 1000;
                var output = DiscordSRV.translateMessage(format, (text, escape) -> {
                    if (text == null) return null;
                    String expanded = NamedValueFormatter.format(text, EXPRESSIONS, expression ->
                        new SpELExpressionBuilder(expression).withVariable("event", event).evaluate(event));
                    return NamedValueFormatter.format(expanded, key -> "{" + key + "}");
                });
                for (var embed : output.getEmbeds()) {
                    titles.add(embed.getTitle());
                    if (embed.getTimestamp() != null || embed.getFooter() != null || !embed.getFields().isEmpty()) {
                        throw new AssertionError(scenario + " unexpected footer, timestamp or fields");
                    }
                    String description = embed.getDescription();
                    if (END_TITLE.equals(embed.getTitle())) {
                        var time = END_TIME.matcher(description);
                        if (!time.matches()) throw new AssertionError(scenario + " incorrect end line: " + description);
                        long seconds = Long.parseLong(time.group(1));
                        if (seconds < before || seconds > System.currentTimeMillis() / 1000) {
                            throw new AssertionError(scenario + " incorrect end time: " + seconds);
                        }
                    } else if (!"-# /mcstats · /mcrank · /mctop".equals(description)) {
                        throw new AssertionError(scenario + " incorrect command line: " + description);
                    }
                }
            }
        }
        if (!titles.equals(List.of(expected))) {
            throw new AssertionError(scenario + " expected " + List.of(expected) + ", got " + titles);
        }
        System.out.println("PASS " + scenario + " -> " + titles);
    }

    public static void main(String[] args) throws Exception {
        var profile = Path.of(args[0]);
        var document = (Map<?, ?>) new Yaml(new SafeConstructor()).load(Files.readString(profile));
        alerts = (List<?>) document.get("Alerts");
        config.addSource(DiscordSRV.class, "alerts", profile.toFile());
        config.loadAll();
        Thread.currentThread().setContextClassLoader(ClassLoader.getPlatformClassLoader());
        var start = List.of("§amcMMO§6 Event!", "§3Global XP Rate is now §62§3x");
        var end = List.of("§amcMMO§3 Event Over!", "§aI hope you had fun!");
        replay("console /rate start mcmmo 1m 2", true, start, "⚡ 2× mcMMO XP activated!");
        replay("timer expiry", true, end, END_TITLE);
        replay("player /rate start mcmmo 1m 2", true, start, "⚡ 2× mcMMO XP activated!");
        replay("manual reset", true, end, END_TITLE);
        replay("fractional rate", true, List.of("Global XP Rate is now 1.5x"), "⚡ 1.5× mcMMO XP activated!");
        replay("silent restore", false, start);
        replay("unrelated broadcasts", true, List.of("mcMMO Event!", "Mining XP Rate is now 2x",
            "Global XP Rate is now unknown", "Booster mcMMO 2x started for 1m by CONSOLE", "mcMMO Event Over! Extra"));
    }
}
