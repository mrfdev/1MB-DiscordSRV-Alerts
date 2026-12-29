import com.gmail.nossr50.datatypes.skills.PrimarySkillType;
import github.scarsz.configuralize.DynamicConfig;
import github.scarsz.discordsrv.DiscordSRV;
import github.scarsz.discordsrv.dependencies.jda.api.entities.MessageEmbed;
import github.scarsz.discordsrv.util.MessageFormatResolver;
import github.scarsz.discordsrv.util.NamedValueFormatter;
import github.scarsz.discordsrv.util.SpELExpressionBuilder;

import java.io.File;
import java.util.Arrays;
import java.util.HashMap;
import java.util.LinkedList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/** Replay the post-cooldown command with synthetic player data. No JDA connection or database. */
public class VerifyMcMmoProfile {
    private static final Pattern EXPRESSIONS = Pattern.compile("\\\\([^\\\\])|\\$\\{(.+?)}");
    private static final DynamicConfig config = new DynamicConfig();
    private static final Map<PrimarySkillType, Integer> ranks = new HashMap<>();
    private static final Set<PrimarySkillType> derived = Set.of(PrimarySkillType.SMELTING, PrimarySkillType.SALVAGE);
    private static final Object console = new Object();
    private static Map<?, ?> alert;
    private static int reads, checks;
    private static String lastName;

    public static class Server {
        public Object getConsoleSender() { return console; }
    }

    public static class McMMO {
        public boolean isEnabled() { return true; }
        public static McMMO getDatabaseManager() { return new McMMO(); }
        public Map<PrimarySkillType, Integer> readRank(String player) {
            reads++;
            lastName = player;
            return ranks;
        }
    }

    private static void check(boolean ok, String message) {
        checks++;
        if (!ok) throw new AssertionError(message);
    }

    // Mirror AlertListener.process. The normalized command and its per-Alert argument list are separate.
    private static MessageEmbed replay(String raw, Object sender, boolean enabled) {
        String command = raw.replaceFirst("^minecraft:", "");
        if (!("/" + command.split(" ", 2)[0]).equals(alert.get("Trigger"))) return null;
        var args = new LinkedList<>(Arrays.asList(command.split(" ")));
        args.removeFirst();
        var variables = Map.<String, Object>of("command", command, "args", args, "sender", sender,
            "server", new Server(), "plugins", enabled ? Map.of("mcMMO", new McMMO()) : Map.of());
        for (Object condition : (List<?>) alert.get("Conditions")) {
            if (!new SpELExpressionBuilder((String) condition).withVariables(variables).evaluate(raw, Boolean.class)) return null;
        }
        var format = MessageFormatResolver.getMessageFromConfiguration(config, "Alerts.0");
        var message = DiscordSRV.translateMessage(format, (text, escape) -> {
            if (text == null) return null;
            var expanded = NamedValueFormatter.format(text, EXPRESSIONS, expression ->
                new SpELExpressionBuilder(expression).withVariables(variables).evaluate(raw));
            return NamedValueFormatter.format(expanded, key -> { throw new AssertionError(key); });
        });
        check(message.getContentRaw().isEmpty() && message.getEmbeds().size() == 1, "Expected one embed only");
        return message.getEmbeds().getFirst();
    }

    private static String label(PrimarySkillType skill) {
        return skill.name().charAt(0) + skill.name().substring(1).toLowerCase(Locale.ROOT);
    }

    private static String level(PrimarySkillType skill) {
        return String.format(Locale.US, "`%,d`", 1000 + skill.ordinal());
    }

    private static void verify(String input, String player) {
        int before = reads;
        var embed = replay(input.replace("[playerName]", player), console, true);
        check(embed != null && reads == before + 1 && player.equals(lastName), "Expected one lookup for " + player);
        check(("⚡ `" + player + "` · mcMMO profile").equals(embed.getTitle()), "Account spelling");
        check(embed.getColorRaw() == 0xF2C14E && embed.getDescription().startsWith("## Power level `41,123`\n"), "Headline");
        check("/mcstats · /mcrank · /mctop".equals(embed.getFooter().getText()), "Command hints");
        check(embed.getFields().size() == 18, "Grid size");
        int ranked = 0, top = 0;
        for (var skill : PrimarySkillType.values()) {
            String name = ":mcmmo" + skill.name().toLowerCase(Locale.ROOT) + ": ";
            if (derived.contains(skill)) {
                check(embed.getDescription().contains(name + "**" + label(skill) + "** " + level(skill)), label(skill));
                continue;
            }
            var field = embed.getFields().stream().filter(f -> (name + label(skill)).equals(f.getName())).findFirst().orElseThrow();
            Integer rank = ranks.get(skill);
            String expected = level(skill);
            if (rank != null && rank > 0) {
                ranked++;
                if (rank <= 10) top++;
                expected += " · #" + rank;
            }
            check(field.isInline() && expected.equals(field.getValue()), field.getName() + " = " + field.getValue());
        }
        check((ranked == 0 ? "No ranks" : "`" + top + "` of 17").equals(embed.getFields().getLast().getValue()), "Top 10");
    }

    public static void main(String[] args) throws Exception {
        config.addSource(DiscordSRV.class, "alerts", new File(args[0]));
        config.loadAll();
        var alerts = config.<List<Map<?, ?>>>getOptional("Alerts").orElseThrow();
        alert = alerts.getFirst();
        check(alerts.size() == 1 && "global".equals(alert.get("Channel")) && "/tellraw".equals(alert.get("Trigger"))
            && Boolean.TRUE.equals(alert.get("Async")) && Boolean.TRUE.equals(alert.get("IgnoreCancelled")), "Routing");
        String input = args[1].replace("%mcmmo_power_level%", "41123");
        ranks.put(null, 1); // Overall rank is separate from all skill ranks.
        for (var skill : PrimarySkillType.values()) {
            input = input.replace("%mcmmo_level_" + skill.name().toLowerCase(Locale.ROOT) + "%", "" + (1000 + skill.ordinal()));
            if (!derived.contains(skill)) ranks.put(skill, skill.ordinal() + 1);
        }
        Thread.currentThread().setContextClassLoader(ClassLoader.getPlatformClassLoader());
        for (String name : List.of("Player_", "_Name__", "___name_", ".Bedrock_2", "A_B_C_D_E_F_G_H_")) verify(input, name);
        ranks.remove(PrimarySkillType.AXES);
        ranks.put(PrimarySkillType.MINING, 0);
        ranks.put(PrimarySkillType.REPAIR, -1);
        verify(input, "Partial");
        ranks.clear();
        verify(input, "NoRank");

        int before = reads;
        String valid = input.replace("[playerName]", "Test_1");
        for (String invalid : List.of("mcmmo discord", "mcstats discord", "minecraft:tellraw Test_1 {}", valid + " extra",
            valid.replace("Test_1", "@a"), valid.replace("Test_1", "Name`_"), valid.replace("41123", "%mcmmo_power_level%"),
            valid.replace("Mining:", "Taming:"), valid.replace("41123", "-1"), valid.replace("41123", "0@everyone"))) {
            check(replay(invalid, console, true) == null, invalid);
        }
        check(replay(valid, new Object(), true) == null, "Non-console sender");
        check(replay(valid, console, false) == null, "Missing mcMMO");
        check(reads == before, "Unexpected lookup");
        System.out.println("mcMMO profile: " + checks + " checks passed, " + reads + " profiles.");
    }
}
