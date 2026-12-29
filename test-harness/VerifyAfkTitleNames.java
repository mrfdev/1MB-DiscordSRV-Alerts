import github.scarsz.discordsrv.dependencies.kyori.adventure.text.Component;
import github.scarsz.discordsrv.dependencies.kyori.adventure.text.format.TextDecoration;
import github.scarsz.discordsrv.dependencies.kyori.adventure.text.serializer.plain.PlainTextComponentSerializer;
import github.scarsz.discordsrv.util.MessageUtil;
import github.scarsz.discordsrv.util.NamedValueFormatter;
import github.scarsz.discordsrv.util.SpELExpressionBuilder;
import org.yaml.snakeyaml.Yaml;
import org.yaml.snakeyaml.constructor.SafeConstructor;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/** Runs the real DiscordSRV formatter and bundled Discord Markdown parser without a server. */
public class VerifyAfkTitleNames {
    // The expression pattern used by DiscordSRV's NamedValueFormatter.
    private static final Pattern EXPRESSIONS = Pattern.compile("\\\\([^\\\\])|\\$\\{(.+?)}");

    public record Player(String getName, String getDisplayName) {}
    public record CmiUser(String getNickName) {}
    public record Cmi(CmiUser user) {
        public Cmi getPlayerManager() { return this; }
        public CmiUser getUser(Player player) { return user; }
    }
    private record Case(String nickname, String display, String account, String expected) {}

    public static class LeaveEvent {
        public long getTime() { return 4_367_000L; }
    }

    private static boolean italic(Component component) {
        return component.decoration(TextDecoration.ITALIC) == TextDecoration.State.TRUE
            || component.children().stream().anyMatch(VerifyAfkTitleNames::italic);
    }

    private static String formatTitle(String template, Case test) {
        // Paper's server thread cannot resolve plugin-private classes through SpEL T(...).
        // Player objects remain accessible through variables, and JDK classes remain visible.
        Thread thread = Thread.currentThread();
        ClassLoader originalLoader = thread.getContextClassLoader();
        try {
            thread.setContextClassLoader(ClassLoader.getPlatformClassLoader());
            Player player = new Player(test.account(), test.display());
            Cmi cmi = new Cmi(new CmiUser(test.nickname()));
            LeaveEvent event = new LeaveEvent();
            String expanded = NamedValueFormatter.format(template, EXPRESSIONS, expression ->
                new SpELExpressionBuilder(expression).withVariable("player", player)
                    .withVariable("plugins", Map.of("CMI", cmi))
                    .withVariable("event", event).evaluate(event));
            return NamedValueFormatter.format(expanded, key ->
                key.equals("displayname") ? MessageUtil.strip(player.getDisplayName()) : "{" + key + "}");
        } finally {
            thread.setContextClassLoader(originalLoader);
        }
    }

    public static void main(String[] args) throws Exception {
        Component baseline = MessageUtil.reserializeToMinecraft("_superman_");
        if (!italic(baseline)) throw new AssertionError("Markdown parser did not reproduce the reported italics");

        List<Case> names = List.of(
            new Case("Fox_", "Display", "Fox", "Fox_"),
            new Case("§x§a§b§1§2§3§4Fox§b_§c_", "Display", "Fox_", "Fox__"),
            new Case("_superman_", "Display", "Account", "_superman_"),
            new Case("S2_Lizzie_S2", "Display", "Account", "S2_Lizzie_S2"),
            new Case("__superman__", "Display", "Account", "__superman__"),
            new Case("_a_b_", "Display", "Account", "_a_b_"),
            new Case("§a_superman_§r", "Display", "Account", "_superman_"),
            new Case("&a_superman_&r", "Display", "Account", "_superman_"),
            new Case("$5_superman_", "Display", "Account", "$5_superman_"),
            new Case("O'Brien_superman_", "Display", "Account", "O'Brien_superman_"),
            new Case("Bad`_Nick`", "Display", "Account", "Bad_Nick"),
            new Case("``\r\n", "No_Formatting", "Account", "No_Formatting"),
            new Case(null, "§aDisplay_§r", "Account", "Display_"),
            new Case("", "mrfloris", "Account", "mrfloris"),
            new Case(" §c ", "_Display_", "Account", "_Display_"),
            new Case("   ", "§r", "Account_", "Account_"),
            new Case(null, null, ".Long_Player_Name", ".Long_Player_Name"),
            new Case(null, "", "________________", "________________")
        );
        int failures = 0, checks = 0;
        for (String file : args) {
            Map<?, ?> document = new Yaml(new SafeConstructor()).load(Files.readString(Path.of(file)));
            int before = checks;
            for (Object value : (List<?>) document.get("Alerts")) {
                Map<?, ?> alert = (Map<?, ?>) value;
                String suffix = switch (String.valueOf(alert.get("Trigger"))) {
                    case "com.Zrips.CMI.events.CMIAfkEnterEvent" -> " is AFK";
                    case "com.Zrips.CMI.events.CMIAfkLeaveEvent" -> " is back after\u00a01h\u00a012m\u00a047s";
                    case "com.Zrips.CMI.events.CMIAfkKickEvent" -> " was kicked for being AFK too long.";
                    default -> null;
                };
                if (suffix == null) continue;
                Map<?, ?> embed = (Map<?, ?>) alert.get("Embed");
                String title = (String) ((Map<?, ?>) embed.get("Title")).get("Text");
                String prefix = "com.Zrips.CMI.events.CMIAfkLeaveEvent".equals(alert.get("Trigger")) ? "👋 " : "💤 ";
                for (Case test : names) {
                    String payload = formatTitle(title, test);
                    Component rendered = MessageUtil.reserializeToMinecraft(payload);
                    String visible = PlainTextComponentSerializer.plainText().serialize(rendered);
                    String expected = prefix + "`" + test.expected() + "`" + suffix;
                    if (!payload.equals(expected) || !visible.equals(prefix + test.expected() + suffix) || italic(rendered)) {
                        failures++;
                        System.err.println("FAIL " + file + ": expected " + expected + ", got " + payload + ", rendered " + visible);
                    }
                    checks++;
                }
            }
            if (checks == before) throw new AssertionError("No AFK titles in " + file);
        }
        if (failures != 0) throw new AssertionError(failures + " AFK title-name cases failed");
        System.out.println("PASS: " + checks + " AFK title-name cases through DiscordSRV formatting and Markdown parsing");
    }
}
