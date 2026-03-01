import { safeReply } from "../lib/telegramSend.js";

function parseCurrency(s) {
  const c = String(s || "").trim().toUpperCase();
  if (!c) return null;
  if (!/^[A-Z]{3}$/.test(c)) return null;
  return c;
}

function parseDirection(s) {
  const d = String(s || "").trim().toLowerCase();
  if (d === "above" || d === "below") return d;
  return null;
}

function parseNumber(s) {
  const x = Number(String(s || "").replace(/,/g, ""));
  return Number.isFinite(x) ? x : null;
}

export default function register(bot, { db, alertRepo, getUserCurrency }) {
  bot.command("setalert", async (ctx) => {
    const text = String(ctx.message?.text || "");
    const parts = text.split(/\s+/).filter(Boolean);

    const direction = parseDirection(parts[1]);
    const threshold = parseNumber(parts[2]);
    const currencyArg = parseCurrency(parts[3]);

    if (!direction || threshold == null) {
      return safeReply(
        ctx,
        "Usage:\n/setalert above 70000 USD\n/setalert below 60000 USD\n\nCurrency is optional; if omitted, your default currency is used."
      );
    }

    const telegramUserId = ctx.from?.id;
    if (!telegramUserId) return safeReply(ctx, "Could not read your Telegram user ID.");

    const userCurrency = await getUserCurrency(ctx);
    const currency = currencyArg || userCurrency;

    const r = await alertRepo.createAlert({ db, telegramUserId, direction, threshold, currency });
    if (r.needsDb) {
      return safeReply(ctx, "Alerts require a database. Please set MONGODB_URI and redeploy, then try again.");
    }
    if (!r.ok) return safeReply(ctx, "Sorry, I could not create that alert right now.");

    return safeReply(ctx, `Alert created. ID: ${r.id}\nBTC ${direction} ${threshold} ${currency} (active)`);
  });
}
