import { safeReply } from "../lib/telegramSend.js";

function clampInterval(min) {
  const x = Number(min);
  if (!Number.isFinite(x)) return null;
  return Math.max(5, Math.min(1440, Math.round(x)));
}

export default function register(bot, { db, userRepo, cfg }) {
  bot.command("watch", async (ctx) => {
    const telegramUserId = ctx.from?.id;
    if (!telegramUserId) return safeReply(ctx, "Could not read your Telegram user ID.");

    const text = String(ctx.message?.text || "");
    const parts = text.split(/\s+/).filter(Boolean);
    const rawMin = parts[1] ?? cfg.DEFAULT_WATCH_INTERVAL_MIN ?? 60;

    const intervalMin = clampInterval(rawMin);
    if (intervalMin == null) {
      return safeReply(ctx, "Usage: /watch 30\nMinutes must be a number between 5 and 1440.");
    }

    if (Number(rawMin) !== intervalMin && parts[1] != null) {
      if (Number(rawMin) < 5 || Number(rawMin) > 1440) {
        return safeReply(ctx, "Watch interval must be between 5 and 1440 minutes.");
      }
    }

    const r = await userRepo.setWatch({ db, telegramUserId, enabled: true, intervalMin });
    if (r.needsDb) {
      return safeReply(ctx, "Watch notifications require a database. Please set MONGODB_URI and redeploy.");
    }
    if (!r.ok) return safeReply(ctx, "Sorry, I could not enable watch right now.");

    return safeReply(ctx, `Watch enabled. I will send you BTC updates every ${intervalMin} minutes.`);
  });
}
