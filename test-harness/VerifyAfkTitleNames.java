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
    // The expression pattern used by DiscordSRV 1.30.5 NamedValueFormatter.
    private static final Pattern EXPRESSIONS = Pattern.compile("\\\\([^\\\\])|\\$\\{(.+?)}");

    public static class Player {
        private final String displayName;
        public Player(String displayName) { this.displayName = displayName; }
        public String getDisplayName() { return displayName; }
    }

    public static class LeaveEvent {
        public long getTime() { return 4_367_000L; }
    }

    private static boolean italic(Component component) {
        return component.decoration(TextDecoration.ITALIC) == TextDecoration.State.TRUE
            || component.children().stream().anyMatch(VerifyAfkTitleNames::italic);
    }

    private static String formatTitle(String template, String name) {
        // Paper's server thread cannot resolve plugin-private classes through SpEL T(...).
        // Player objects remain accessible through variables, and JDK classes remain visible.
        Thread thread = Thread.currentThread();
        ClassLoader originalLoader = thread.getContextClassLoader();
        try {
            thread.setContextClassLoader(ClassLoader.getPlatformClassLoader());
            String expanded = NamedValueFormatter.format(template, EXPRESSIONS, expression ->
                new SpELExpressionBuilder(expression).withVariable("player", new Player(name))
                    .withVariable("event", new LeaveEvent()).evaluate(null));
            return NamedValueFormatter.format(expanded, key ->
                key.equals("displayname") ? MessageUtil.strip(name) : "{" + key + "}");
        } finally {
            thread.setContextClassLoader(originalLoader);
        }
    }

    public static void main(String[] args) throws Exception {
        Component baseline = MessageUtil.reserializeToMinecraft("_superman_");
        if (!italic(baseline)) throw new AssertionError("Markdown parser did not reproduce the reported italics");

        List<String> names = List.of("_superman_", "S2_Lizzie_S2", "__superman__", "_a_b_", "mrfloris",
            "§a_superman_§r", "&a_superman_&r", "$5_superman_", "O'Brien_superman_", ".Long_Player_Name");
        int failures = 0;
        for (String file : args) {
            Map<?, ?> document = new Yaml(new SafeConstructor()).load(Files.readString(Path.of(file)));
            Map<?, ?> alert = (Map<?, ?>) ((List<?>) document.get("Alerts")).getFirst();
            Map<?, ?> embed = (Map<?, ?>) alert.get("Embed");
            String title = (String) ((Map<?, ?>) embed.get("Title")).get("Text");
            boolean entering = "com.Zrips.CMI.events.CMIAfkEnterEvent".equals(alert.get("Trigger"));
            for (String name : names) {
                String payload = formatTitle(title, name);
                Component rendered = MessageUtil.reserializeToMinecraft(payload);
                String visible = PlainTextComponentSerializer.plainText().serialize(rendered);
                String expected = entering ? "💤 " + MessageUtil.strip(name) + " is AFK"
                    : "👋 " + MessageUtil.strip(name) + " is back after\u00a01h\u00a012m\u00a047s";
                if (!visible.equals(expected) || italic(rendered)) {
                    failures++;
                    System.err.println("FAIL " + file + ": " + expected + " -> " + visible + "; italic=" + italic(rendered));
                }
            }
        }
        if (failures != 0) throw new AssertionError(failures + " AFK title-name cases failed");
        System.out.println("PASS: " + (args.length * names.size()) + " AFK title-name cases through DiscordSRV formatting and Markdown parsing");
    }
}
