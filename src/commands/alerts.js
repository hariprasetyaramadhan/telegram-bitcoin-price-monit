import { InlineKeyboard } from "grammy";
import { safeReply } from "../lib/telegramSend.js";

function fmtDate(d) {
  try {
    return new Date(d).toISOString().slice(0, 10);
  } catch {
    return "";
  }
}

export default function register(bot, { db, alertRepo }) {
  bot.command("alerts", async (ctx) => {
    const telegramUserId = ctx.from?.id;
    if (!telegramUserId) return safeReply(ctx, "Could not read your Telegram user ID.");

    const r = await alertRepo.listAlerts({ db, telegramUserId });
    if (r.needsDb) {
      return safeReply(ctx, "Alerts require a database. Please set MONGODB_URI and redeploy.");
    }
    if (!r.ok) return safeReply(ctx, "Sorry, I could not load your alerts right now.");

    if (!r.rows.length) {
      const kb = new InlineKeyboard().text("Set Alert", "act:setalert");
      return safeReply(ctx, "You have no active alerts.", { reply_markup: kb });
    }

    const lines = ["Your active alerts:", ""];
    for (const a of r.rows) {
      lines.push(
        `ID: ${String(a._id)}\n` +
          `Direction: ${a.direction}\n` +
          `Threshold: ${a.threshold} ${a.currency}\n` +
          `Status: ${a.active ? "active" : "inactive"}\n` +
          `Created: ${fmtDate(a.createdAt)}\n`
      );
    }

    return safeReply(ctx, lines.join("\n"));
  });
}
