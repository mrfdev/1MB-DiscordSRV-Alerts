import com.Zrips.CMI.events.CMIAfkLeaveEvent;
import github.scarsz.discordsrv.util.NamedValueFormatter;
import github.scarsz.discordsrv.util.SpELExpressionBuilder;
import org.yaml.snakeyaml.Yaml;
import org.yaml.snakeyaml.constructor.SafeConstructor;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/** Exercises AFK duration output through the installed CMI event and DiscordSRV formatters. */
public class VerifyAfkDurations {
    private static final Pattern EXPRESSIONS = Pattern.compile("\\\\([^\\\\])|\\$\\{(.+?)}");
    private record Case(long milliseconds, String expected) {}
    private static final List<Case> CASES = List.of(
        new Case(0, "0s"),
        new Case(1, "0s"),
        new Case(999, "0s"),
        new Case(1000, "1s"),
        new Case(1999, "1s"),
        new Case(2000, "2s"),
        new Case(59000, "59s"),
        new Case(59999, "59s"),
        new Case(60000, "1m"),
        new Case(61000, "1m 1s"),
        new Case(119999, "1m 59s"),
        new Case(120000, "2m"),
        new Case(439000, "7m 19s"),
        new Case(662000, "11m 2s"),
        new Case(2868000, "47m 48s"),
        new Case(3599000, "59m 59s"),
        new Case(3599999, "59m 59s"),
        new Case(3600000, "1h"),
        new Case(3601000, "1h 1s"),
        new Case(3660000, "1h 1m"),
        new Case(3661000, "1h 1m 1s"),
        new Case(4367000, "1h 12m 47s"),
        new Case(4575000, "1h 16m 15s"),
        new Case(7200000, "2h"),
        new Case(86399999, "23h 59m 59s"),
        new Case(86400000, "1d"),
        new Case(86401000, "1d 1s"),
        new Case(90061000, "1d 1h 1m 1s"),
        new Case(172800000, "2d"),
        new Case(176523000, "2d 1h 2m 3s"),
        new Case(2147483647, "24d 20h 31m 23s"),
        new Case(3888000000L, "45d")
    );

    private static String durationTemplate(Map<?, ?> alert, String file) {
        Map<?, ?> embed = (Map<?, ?>) alert.get("Embed");
        String title = (String) ((Map<?, ?>) embed.get("Title")).get("Text");
        String separator = " after\u00a0";
        int boundary = title.indexOf(separator);
        if (boundary < 0) throw new AssertionError("Missing AFK duration boundary in " + file);
        return title.substring(boundary + separator.length());
    }

    private static String format(String template, long milliseconds) {
        CMIAfkLeaveEvent event = new CMIAfkLeaveEvent(null, List.of(), milliseconds, "Fixture reason");
        String expanded = NamedValueFormatter.format(template, EXPRESSIONS, expression ->
            new SpELExpressionBuilder(expression).withVariable("event", event).evaluate(event));
        return NamedValueFormatter.format(expanded, key -> "{" + key + "}");
    }

    public static void main(String[] args) throws Exception {
        if (args.length == 0) throw new IllegalArgumentException("Provide one or more AFK Recipe or Live Profile YAML files.");
        int checks = 0;
        Thread thread = Thread.currentThread();
        ClassLoader originalLoader = thread.getContextClassLoader();
        try {
            // Reproduce the server thread's visibility: JDK classes resolve via T(...), plugin-private classes do not.
            thread.setContextClassLoader(ClassLoader.getPlatformClassLoader());
            for (String file : args) {
                Map<?, ?> document = new Yaml(new SafeConstructor()).load(Files.readString(Path.of(file)));
                int alerts = 0;
                for (Object value : (List<?>) document.get("Alerts")) {
                    Map<?, ?> alert = (Map<?, ?>) value;
                    if (!"com.Zrips.CMI.events.CMIAfkLeaveEvent".equals(alert.get("Trigger"))) continue;
                    alerts++;
                    String template = durationTemplate(alert, file);
                    for (Case test : CASES) {
                        String actual = format(template, test.milliseconds());
                        String expected = test.expected().replace(' ', '\u00a0');
                        if (!expected.equals(actual)) {
                            throw new AssertionError(file + " at " + test.milliseconds() + "ms: expected " + expected + ", got " + actual);
                        }
                        checks++;
                    }
                }
                if (alerts == 0) throw new AssertionError("No CMIAfkLeaveEvent Alert Definition in " + file);
            }
        } finally {
            thread.setContextClassLoader(originalLoader);
        }
        System.out.println("PASS: " + checks + " AFK duration cases through CMI events and DiscordSRV formatting. No server events or Discord messages were sent.");
    }
}
