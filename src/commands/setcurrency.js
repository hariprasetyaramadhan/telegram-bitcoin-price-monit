import { safeReply } from "../lib/telegramSend.js";

function parseCurrency(arg) {
  const c = String(arg || "").trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(c)) return null;
  return c;
}

export default function register(bot, { db, userRepo }) {
  bot.command("setcurrency", async (ctx) => {
    const text = String(ctx.message?.text || "");
    const parts = text.split(/\s+/).filter(Boolean);
    const code = parseCurrency(parts[1]);

    if (!code) {
      return safeReply(ctx, "Usage: /setcurrency USD\nCurrency must be a 3-letter code like USD, EUR, GBP.");
    }

    const telegramUserId = ctx.from?.id;
    if (!telegramUserId) return safeReply(ctx, "Could not read your Telegram user ID.");

    const r = await userRepo.setCurrency({ db, telegramUserId, currency: code });
    if (!r.ok) return safeReply(ctx, "Sorry, I could not save that right now.");

    if (r.persisted) {
      return safeReply(ctx, `Saved. Your default currency is now ${code}.`);
    }

    return safeReply(ctx, `Saved for now. Your default currency is now ${code}.\nNote: to persist this across restarts, set MONGODB_URI.`);
  });
}
