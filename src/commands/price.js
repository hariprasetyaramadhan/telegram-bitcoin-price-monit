import { InlineKeyboard } from "grammy";
import { safeReply } from "../lib/telegramSend.js";
import { formatMoney } from "../services/priceService.js";

function fmtChange(p) {
  if (p == null || !Number.isFinite(Number(p))) return "n/a";
  const n = Number(p);
  const s = n >= 0 ? "+" : "";
  return `${s}${n.toFixed(2)}%`;
}

export function buildPriceMessage(q) {
  const lines = [];
  lines.push(`BTC spot: ${formatMoney(q.price, q.currency)} (${q.currency})`);
  lines.push(`24h: ${fmtChange(q.changePct24h)}`);

  if (q.high24h != null || q.low24h != null) {
    const hi = q.high24h != null ? formatMoney(q.high24h, q.currency) : "n/a";
    const lo = q.low24h != null ? formatMoney(q.low24h, q.currency) : "n/a";
    lines.push(`24h high/low: ${hi} / ${lo}`);
  } else {
    lines.push("24h high/low: n/a");
  }

  lines.push(`Last updated: ${q.updatedAt}`);
  if (q.stale) lines.push("Note: showing cached price (provider temporarily unavailable). ");
  lines.push("Data is informational only and not financial advice.");
  return lines.join("\n");
}

export default function register(bot, { priceService, getUserCurrency, defaultCurrency }) {
  bot.command("price", async (ctx) => {
    const currency = (await getUserCurrency(ctx)) || defaultCurrency;
    const q = await priceService.getBtcQuote(currency, { allowStale: true });

    const kb = new InlineKeyboard().text("Refresh", "act:refresh");
    await safeReply(ctx, buildPriceMessage(q), { reply_markup: kb });
  });
}
