import { safeReply } from "../lib/telegramSend.js";

export default function register(bot, { db, alertRepo }) {
  bot.command("removealert", async (ctx) => {
    const text = String(ctx.message?.text || "");
    const parts = text.split(/\s+/).filter(Boolean);
    const id = parts[1];

    if (!id) return safeReply(ctx, "Usage: /removealert <id>");

    const telegramUserId = ctx.from?.id;
    if (!telegramUserId) return safeReply(ctx, "Could not read your Telegram user ID.");

    const r = await alertRepo.removeAlert({ db, telegramUserId, id });
    if (r.needsDb) {
      return safeReply(ctx, "Alerts require a database. Please set MONGODB_URI and redeploy.");
    }
    if (!r.ok) return safeReply(ctx, "Sorry, I could not remove that alert.");
    if (!r.matched) return safeReply(ctx, "No alert found with that ID (or it is not yours).");

    return safeReply(ctx, "Alert removed.");
  });
}
