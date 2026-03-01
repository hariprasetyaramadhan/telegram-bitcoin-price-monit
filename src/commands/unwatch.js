import { safeReply } from "../lib/telegramSend.js";

export default function register(bot, { db, userRepo }) {
  bot.command("unwatch", async (ctx) => {
    const telegramUserId = ctx.from?.id;
    if (!telegramUserId) return safeReply(ctx, "Could not read your Telegram user ID.");

    const r = await userRepo.setWatch({ db, telegramUserId, enabled: false, intervalMin: null });
    if (r.needsDb) {
      return safeReply(ctx, "Watch notifications require a database. Please set MONGODB_URI and redeploy.");
    }
    if (!r.ok) return safeReply(ctx, "Sorry, I could not disable watch right now.");

    return safeReply(ctx, "Watch disabled.");
  });
}
