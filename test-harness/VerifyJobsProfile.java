import github.scarsz.configuralize.DynamicConfig;
import github.scarsz.discordsrv.DiscordSRV;
import github.scarsz.discordsrv.dependencies.jda.api.entities.MessageEmbed;
import github.scarsz.discordsrv.util.MessageFormatResolver;
import github.scarsz.discordsrv.util.NamedValueFormatter;
import github.scarsz.discordsrv.util.SpELExpressionBuilder;

import java.io.File;
import java.util.Arrays;
import java.util.LinkedList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;

/** Replay the post-cooldown command with synthetic player data. No JDA connection or database. */
public class VerifyJobsProfile {
    private static final Pattern EXPRESSIONS = Pattern.compile("\\\\([^\\\\])|\\$\\{(.+?)}");
    private static final DynamicConfig config = new DynamicConfig();

    private static final Object console = new Object();
    private static final UUID id = UUID.fromString("11111111-2222-4333-8444-555555555555");
    private static Map<?, ?> alert;
    private static Player online;
    private static Profile profile;
    private static int reads, checks;

    public static class Server {
        public Object getConsoleSender() { return console; }
        public Player getPlayerExact(String name) {
            return online != null && online.getName().equalsIgnoreCase(name) ? online : null;
        }
    }

    public record Player(String getName) {
        public UUID getUniqueId() { return id; }
    }

    public static class Jobs {
        public boolean isEnabled() { return true; }
        public static Jobs getPlayerManager() { return new Jobs(); }
        public Profile getJobsPlayer(UUID uuid) {
            check(id.equals(uuid), "Lookup must use the online player's UUID");
            reads++;
            return profile;
        }
        public int getMaxJobs(Profile player) { return player.limit(); }
    }

    public record Job(String getJobFullName, int cap) {
        public String getName() { return getJobFullName.toLowerCase(Locale.ROOT); }
    }

    public record Progress(Job getJob, int getLevel) {}
    public record Points(double getCurrentPoints) {}
    public record Profile(List<Progress> getJobProgression, int limit, Points getPointsData) {
        public int getTotalLevels() { return getJobProgression.stream().mapToInt(Progress::getLevel).sum(); }
        public int getMaxJobLevelAllowed(Job job) { return job.cap(); }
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
            "server", new Server(), "plugins", enabled ? Map.of("Jobs", new Jobs()) : Map.of());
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

    private static MessageEmbed share(String input, String name) {
        online = new Player(name);
        int before = reads;
        var embed = replay(input.replace("[playerName]", name), console, true);
        check(embed != null && reads == before + 1, "Expected one Jobs lookup");
        check(("💼 `" + name + "` · Jobs profile").equals(embed.getTitle()), "Account spelling");
        check(embed.getColorRaw() == 0xF2C14E, "Gold profile");
        check("/jobs stats · /jobs browse · /jobs top".equals(embed.getFooter().getText()), "Command hints");
        check(embed.getFields().size() == 2 && embed.getFields().stream().allMatch(f -> f.isInline()), "Two inline fields");
        return embed;
    }

    private static void field(MessageEmbed embed, int index, String label, String value) {
        var field = embed.getFields().get(index);
        check(label.equals(field.getName()), "Field " + index + " = " + field.getName());
        check(value.equals(field.getValue()), label + " = " + field.getValue());
    }

    public static void main(String[] args) throws Exception {
        config.addSource(DiscordSRV.class, "alerts", new File(args[0]));
        config.loadAll();
        var alerts = config.<List<Map<?, ?>>>getOptional("Alerts").orElseThrow();
        alert = alerts.getFirst();
        check(alerts.size() == 1 && "global".equals(alert.get("Channel")) && "/tellraw".equals(alert.get("Trigger"))
            && Boolean.FALSE.equals(alert.get("Async")) && Boolean.TRUE.equals(alert.get("IgnoreCancelled")), "Routing");
        Thread.currentThread().setContextClassLoader(ClassLoader.getPlatformClassLoader());
        String input = args[1];
        var miner = new Progress(new Job("Miner", 200), 200);
        profile = new Profile(List.of(miner, new Progress(new Job("Woodcutter", 200), 158),
            new Progress(new Job("Farmer", 200), 112), new Progress(new Job("Builder", 200), 74)), 4, new Points(12843.95));
        for (String name : List.of("Player_", "_Name__", "___name_", ".Bedrock_2", "A_B_C_D_E_F_G_H_")) {
            var embed = share(input, name);
            check(("## Total levels `544`\n**Joined** `4/4`  ·  **Points** `12,843`  ·  **Maxed** `1`")
                .equals(embed.getDescription()), embed.getDescription());
            field(embed, 0, "⛏️ Miner `200/200` 🏆", "🪓 **Woodcutter** `158/200`");
            field(embed, 1, "🌾 Farmer `112/200`", "🧱 **Builder** `74/200`");
        }
        profile = new Profile(List.of(), 4, new Points(0));
        var empty = share(input, "NewPlayer");
        check("## Total levels `0`\nNo jobs yet. Try `/jobs browse` in game.".equals(empty.getDescription()), "Empty profile");
        field(empty, 0, "Jobs joined", "`0/4` · `0` maxed");
        field(empty, 1, "Jobs points", "`0`");
        profile = new Profile(List.of(new Progress(new Job("Explorer", 250), 200)), 6, new Points(9.99));
        var partial = share(input, "Explorer");
        check(partial.getDescription().endsWith("🧭 **Explorer** `200/250`"), "Player-specific cap");
        field(partial, 0, "Jobs joined", "`1/6` · `0` maxed");
        field(partial, 1, "Jobs points", "`9`");
        var jobs = Arrays.stream("Fisherman Miner Builder Farmer Digger Enchanter Hunter Brewer Crafter Explorer Woodcutter Weaponsmith".split(" "))
            .map(name -> new Progress(new Job(name, 200), 50)).toList();
        for (int count = 2; count <= jobs.size(); count++) {
            profile = new Profile(jobs.subList(0, count), 12, new Points(735902));
            var sample = share(input, "Example");
            if (count < 4) {
                check(sample.getDescription().lines().count() == count + 1, "Short list");
                field(sample, 0, "Jobs joined", "`" + count + "/12` · `0` maxed");
                continue;
            }
            int next = 0;
            for (var column : sample.getFields()) {
                var rows = (column.getName() + "\n" + column.getValue()).split("\n");
                check(rows.length == (next == 0 ? (count + 1) / 2 : count / 2), "Balanced columns");
                for (String row : rows) {
                    check(row.contains(jobs.get(next++).getJob().getJobFullName()), "Job order at " + count);
                }
            }
            check(next == count, "All joined jobs");
        }
        profile = new Profile(List.of(miner, new Progress(new Job("Hunter", 200), 200),
            new Progress(new Job("Digger", 200), 200), new Progress(new Job("Fisherman", 200), 200),
            new Progress(new Job("Sea_Diver", 0), 201)), -1, new Points(1000));
        var extra = share(input, "More");
        check(("## Total levels `1,001`\n**Joined** `5/∞`  ·  **Points** `1,000`  ·  **Maxed** `4`")
            .equals(extra.getDescription()), extra.getDescription());
        field(extra, 1, "🎣 Fisherman `200/200` 🏆", "🔹 **Sea_Diver** `201/∞`");

        String valid = input.replace("[playerName]", "More");
        int before = reads;
        for (String invalid : List.of("jobs discord", "minecraft:tellraw More {}", valid + " extra", input,
            valid.replace("Jobs", "mcMMO"), valid.replace("More", "@a"), valid.replace("More", "MORE"),
            valid.replace("More", "Name`_"), valid.replace("More", "Offline"))) {
            check(replay(invalid, console, true) == null, invalid);
        }
        check(replay(valid, new Object(), true) == null, "Non-console sender");
        check(replay(valid, console, false) == null, "Missing Jobs");
        check(reads == before, "Unexpected lookup");
        profile = null;
        check(replay(valid, console, true) == null, "Unloaded profile");
        profile = new Profile(List.of(), 4, null);
        check(replay(valid, console, true) == null, "Unloaded points");
        System.out.println("Jobs profile: " + checks + " checks passed.");
    }
}
