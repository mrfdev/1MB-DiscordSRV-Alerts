import github.scarsz.configuralize.DynamicConfig;
import github.scarsz.discordsrv.DiscordSRV;
import github.scarsz.discordsrv.util.MessageFormatResolver;
import github.scarsz.discordsrv.util.NamedValueFormatter;
import github.scarsz.discordsrv.util.SpELExpressionBuilder;
import org.bukkit.Bukkit;
import org.bukkit.Server;
import org.bukkit.command.CommandSender;
import org.bukkit.command.ConsoleCommandSender;
import org.bukkit.entity.Player;
import org.bukkit.event.Cancellable;
import org.bukkit.event.player.PlayerCommandPreprocessEvent;
import org.bukkit.event.server.ServerCommandEvent;
import org.yaml.snakeyaml.Yaml;
import org.yaml.snakeyaml.constructor.SafeConstructor;

import java.io.File;
import java.lang.reflect.Proxy;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Set;
import java.util.jar.JarFile;
import java.util.logging.Logger;
import java.util.regex.Pattern;

/** Replay the command events DiscordSRV sees before CMI handles maintenance. */
public class VerifyCmiMaintenance {
    private static final Pattern EXPRESSIONS = Pattern.compile("\\\\([^\\\\])|\\$\\{(.+?)}");
    private static final String REASON = "Updating 1MB to 3.14.11";
    private static final String SAVED = "Updating 1MB to version 3.14.11";
    private static final String ONLINE = "Maintenance is complete. Come join us!";
    private record Alert(DynamicConfig config, int index, Map<?, ?> definition) {}
    private static final List<Alert> alerts = new ArrayList<>();
    private static Discord discord;
    private static int checks, failures;

    public record Discord(String getVersion) {
        public Discord getPluginMeta() { return this; }
    }

    public record Cmi(boolean isMaintenance) {
        public boolean isEnabled() { return true; }
        public Cmi getConfigManager() { return this; }
        public String getMaintenanceMessage() { return SAVED; }
    }

    private static <T extends CommandSender> T sender(Class<T> type, boolean permitted) {
        return type.cast(Proxy.newProxyInstance(type.getClassLoader(), new Class<?>[]{type}, (proxy, method, args) ->
            switch (method.getName()) {
                case "equals" -> proxy == args[0];
                case "hasPermission" -> "cmi.command".equals(args[0]) ||
                    (permitted && "cmi.command.maintenance".equals(args[0]));
                case "toString", "getName" -> type.getSimpleName();
                default -> throw new AssertionError(method);
            }));
    }

    private static final ConsoleCommandSender console = sender(ConsoleCommandSender.class, false);

    // Paper checks the calling thread when constructing ServerCommandEvent.
    private static void installServer() {
        var server = (Server) Proxy.newProxyInstance(Server.class.getClassLoader(), new Class<?>[]{Server.class},
            (proxy, method, args) -> switch (method.getName()) {
                case "isPrimaryThread" -> true;
                case "getConsoleSender" -> console;
                case "getLogger" -> Logger.getAnonymousLogger();
                case "getName", "getVersion", "getBukkitVersion", "getMinecraftVersion", "toString" -> "Fixture";
                default -> throw new AssertionError(method);
            });
        try {
            Bukkit.setServer(server);
        } catch (NoSuchElementException missingBuildInfo) {
            if (Bukkit.getServer() != server) throw missingBuildInfo;
        }
    }

    private static void replay(CommandSender sender, String input, boolean active, boolean cancelled, String expected) {
        checks++;
        Player player = sender instanceof Player p ? p : null;
        Cancellable event = player == null ? new ServerCommandEvent(sender, input)
            : new PlayerCommandPreprocessEvent(player, input, Set.of());
        event.setCancelled(cancelled);
        String command = event instanceof ServerCommandEvent e ? e.getCommand()
            : ((PlayerCommandPreprocessEvent) event).getMessage().substring(1);
        var words = Arrays.asList(command.split(" "));
        var variables = new HashMap<String, Object>();
        variables.put("event", event);
        variables.put("server", Bukkit.getServer());
        variables.put("discordsrv", discord);
        variables.put("plugins", Map.of("CMI", new Cmi(active)));
        variables.put("sender", sender);
        variables.put("player", player);
        variables.put("command", command);
        variables.put("args", words.subList(1, words.size()));

        var messages = new ArrayList<String>();
        for (var source : alerts) {
            var alert = source.definition();
            if (!"global".equals(alert.get("Channel")) || !event.getClass().getName().equals(alert.get("Trigger"))) continue;
            if (event.isCancelled() && !Boolean.FALSE.equals(alert.get("IgnoreCancelled"))) continue;
            if (!((List<?>) alert.get("Conditions")).stream().allMatch(c ->
                new SpELExpressionBuilder((String) c).withVariables(variables).evaluate(event, Boolean.class))) continue;
            var format = MessageFormatResolver.getMessageFromConfiguration(source.config(), "Alerts." + source.index());
            var output = DiscordSRV.translateMessage(format, (text, escape) -> {
                if (text == null) return null;
                var expanded = NamedValueFormatter.format(text, EXPRESSIONS, expression ->
                    new SpELExpressionBuilder(expression).withVariables(variables).evaluate(event));
                return NamedValueFormatter.format(expanded, key -> "REPLACED").replace("%cmi_maintenance_message%", SAVED);
            });
            for (var embed : output.getEmbeds()) {
                messages.add(embed.getTitle() + " " + Integer.toHexString(embed.getColorRaw()) + "\n"
                    + embed.getDescription().replaceFirst("<t:[0-9]+:t>$", "<time>"));
            }
        }
        var wanted = expected == null ? List.of() : List.of(ONLINE.equals(expected)
            ? "✅ We're back online! 3ba55d\n## " + ONLINE + "\n-# Server reopened · <time>"
            : "🛠️ Maintenance in progress e89138\n## " + expected.replace("\n", "\n## ") + "\n-# Joining paused · <time>");
        if (!messages.equals(wanted)) {
            failures++;
            System.err.println("FAIL " + input + " (active=" + active + ") expected " + wanted + ", got " + messages);
        }
    }

    public static void main(String[] args) throws Exception {
        installServer();
        var source = NamedValueFormatter.class.getProtectionDomain().getCodeSource().getLocation();
        try (JarFile jar = new JarFile(Path.of(source.toURI()).toFile())) {
            Map<?, ?> plugin = new Yaml(new SafeConstructor()).load(jar.getInputStream(jar.getJarEntry("plugin.yml")));
            discord = new Discord((String) plugin.get("version"));
        }
        verify("Live Profile", List.of(args[0]));
        verify("staged Recipes", Arrays.asList(args).subList(1, args.length));
    }

    private static void verify(String name, List<String> files) throws Exception {
        alerts.clear();
        checks = failures = 0;
        for (var file : files) {
            var config = new DynamicConfig();
            config.addSource(DiscordSRV.class, "alerts", new File(file));
            config.loadAll();
            var definitions = config.<List<Map<?, ?>>>getOptional("Alerts").orElseThrow();
            for (int i = 0; i < definitions.size(); i++) alerts.add(new Alert(config, i, definitions.get(i)));
        }
        var player = sender(Player.class, true);
        Thread.currentThread().setContextClassLoader(ClassLoader.getPlatformClassLoader());
        for (CommandSender sender : List.of(player, console)) {
            String prefix = sender == player ? "/" : "";
            String base = prefix + "cmi maintenance ";
            replay(sender, base + "true Testing 123", false, false, "Testing 123");
            replay(sender, base + "true " + REASON, false, false, REASON);
            replay(sender, base + "false", true, false, ONLINE);
            replay(sender, base + "true", false, false, SAVED);
            replay(sender, base.trim(), false, false, SAVED);
            replay(sender, base.trim(), true, false, ONLINE);
            replay(sender, base + "hi", false, false, "hi");
            replay(sender, base + "hi", true, false, ONLINE);
            replay(sender, base + SAVED, false, false, SAVED);
            replay(sender, base + REASON, false, false, REASON);
            replay(sender, base + REASON, true, false, ONLINE);
            replay(sender, base + "true false", false, false, ONLINE);
            replay(sender, base + "false true New reason", true, false, "New reason");
            replay(sender, prefix + "CMI   Maintenance  TRUE  Check false alarm", true, false, "Check false alarm");
            replay(sender, base + "False with reason", false, false, ONLINE);
            replay(sender, base + "true $5 {name} @here", false, false, "$5 {name} @\u200bhere");
            replay(sender, base + "true Line 1\\nLine 2", false, false, "Line 1\nLine 2");
            replay(sender, base + "true *update* %player_name%", false, false, "\\*update\\* %\u200bplayer\\_name%\u200b");
            replay(sender, base + "true " + REASON, false, true, null);
            replay(sender, base + "false", true, true, null);
            replay(sender, prefix + "cmi maintenance?", false, false, null);
            replay(sender, prefix + "cmi maintenance? 2", true, false, null);
            replay(sender, base + "?", true, false, null);
            replay(sender, base + "true ?", false, false, null);
            replay(sender, base + "true Ready?", false, false, "Ready?");
            replay(sender, prefix + "cmi maintenanceX true", false, false, null);
            replay(sender, prefix + "say cmi maintenance true", false, false, null);
        }
        for (String state : List.of("true", "false")) {
            replay(sender(Player.class, false), "/cmi maintenance " + state, false, false, null);
            replay(sender(CommandSender.class, false), "cmi maintenance " + state, false, false, null);
        }
        if (failures != 0) throw new AssertionError(failures + " incorrect maintenance alerts in " + name);
        System.out.println("PASS " + checks + " player and console maintenance checks for " + name);
    }
}
