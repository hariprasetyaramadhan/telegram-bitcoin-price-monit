import { safeReply } from "../lib/telegramSend.js";

export default function register(bot) {
  bot.command("help", async (ctx) => {
    const msg = [
      "Commands:",
      "/price",
      "/setcurrency USD",
      "/setalert above 70000 USD",
      "/setalert below 60000 USD",
      "/alerts",
      "/removealert <id>",
      "/watch 30",
      "/unwatch",
      "",
      "Notes:",
      "Alerts and watch require MongoDB (MONGODB_URI).",
      "Prices are informational only and not financial advice.",
    ].join("\n");

    await safeReply(ctx, msg);
  });
}
