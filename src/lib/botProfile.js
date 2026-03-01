export function buildBotProfile({ dbEnabled } = {}) {
  const lines = [];
  lines.push("Purpose: Monitor Bitcoin (BTC) spot price, show on-demand quotes, and notify users via alerts and optional periodic watch updates.");
  lines.push("");
  lines.push("Public commands:");
  lines.push("/start - Welcome and quick buttons");
  lines.push("/help - Usage and examples");
  lines.push("/price - Show current BTC price");
  lines.push("/setcurrency <CODE> - Set your preferred currency (3-letter code)");
  lines.push("/setalert <above|below> <price> [currency] - Create an alert (DB required)");
  lines.push("/alerts - List your alerts (DB required)");
  lines.push("/removealert <id> - Remove an alert (DB required)");
  lines.push("/watch [minutes] - Periodic updates (DB required)");
  lines.push("/unwatch - Stop periodic updates (DB required)");
  lines.push("");
  lines.push("Key rules:");
  lines.push("1) Prices are informational only and not financial advice.");
  lines.push("2) Alerts and watch notifications require MongoDB (MONGODB_URI). Without DB, currency preference is kept in memory for this process only.");
  lines.push("3) Alerts trigger only on crossing events (with a cooldown) to avoid spam.");
  lines.push("");
  lines.push("Runtime:");
  lines.push(`DB enabled: ${dbEnabled ? "true" : "false"}`);
  return lines.join("\n");
}
