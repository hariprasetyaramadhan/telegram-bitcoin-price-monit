import { InlineKeyboard } from "grammy";
import { safeReply } from "../lib/telegramSend.js";

export default function register(bot) {
  bot.command("start", async (ctx) => {
    const kb = new InlineKeyboard()
      .text("Price", "act:price")
      .text("Set Alert", "act:setalert")
      .row()
      .text("My Alerts", "act:alerts")
      .text("Watch", "act:watch");

    const msg = [
      "Welcome. I can show you the current Bitcoin (BTC) price, and notify you when it crosses levels you care about.",
      "",
      "Quick actions:",
      "Tap a button below, or use /help for examples.",
      "",
      "Disclaimer: data is informational only and not financial advice.",
    ].join("\n");

    await safeReply(ctx, msg, { reply_markup: kb });
  });
}
