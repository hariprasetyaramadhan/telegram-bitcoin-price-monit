import { Bot, InlineKeyboard } from "grammy";
import { safeErr } from "./lib/safeErr.js";
import { safeReply } from "./lib/telegramSend.js";
import { buildBotProfile } from "./lib/botProfile.js";
import priceCmd, { buildPriceMessage } from "./commands/price.js";
import setCurrencyCmd from "./commands/setcurrency.js";
import setAlertCmd from "./commands/setalert.js";
import alertsCmd from "./commands/alerts.js";
import removeAlertCmd from "./commands/removealert.js";
import watchCmd from "./commands/watch.js";
import unwatchCmd from "./commands/unwatch.js";

export function createBot(token, deps) {
  const bot = new Bot(token);

  const { cfg, db, priceService, userRepo, alertRepo } = deps;

  bot.catch((err) => {
    console.error("[bot] error", {
      err: safeErr(err?.error || err),
      updateId: err?.ctx?.update?.update_id,
    });
  });

  async function getUserCurrency(ctx) {
    const telegramUserId = ctx.from?.id;
    const chatId = ctx.chat?.id;
    const u = await userRepo.getOrCreateUser({
      db,
      telegramUserId,
      defaultCurrency: cfg.DEFAULT_CURRENCY,
      chatId,
    });
    const c = String(u?.currency || cfg.DEFAULT_CURRENCY || "USD").toUpperCase();
    return /^[A-Z]{3}$/.test(c) ? c : "USD";
  }

  const botProfile = buildBotProfile({ dbEnabled: !!db });
  console.log("[botProfile]", { len: botProfile.length, dbEnabled: !!db });

  // Commands must be registered before any catch-all.
  // /start and /help are provided via src/commands/* loader, but we also wire additional commands here with deps.
  priceCmd(bot, { priceService, getUserCurrency, defaultCurrency: cfg.DEFAULT_CURRENCY });
  setCurrencyCmd(bot, { db, userRepo });
  setAlertCmd(bot, { db, alertRepo, getUserCurrency });
  alertsCmd(bot, { db, alertRepo });
  removeAlertCmd(bot, { db, alertRepo });
  watchCmd(bot, { db, userRepo, cfg });
  unwatchCmd(bot, { db, userRepo });

  bot.on("callback_query:data", async (ctx) => {
    const data = String(ctx.callbackQuery?.data || "");
    try {
      if (data === "act:price" || data === "act:refresh") {
        const currency = await getUserCurrency(ctx);
        const q = await priceService.getBtcQuote(currency, { allowStale: true });
        const kb = new InlineKeyboard().text("Refresh", "act:refresh");
        await ctx.answerCallbackQuery();
        return safeReply(ctx, buildPriceMessage(q), { reply_markup: kb });
      }

      if (data === "act:setalert") {
        await ctx.answerCallbackQuery();
        return safeReply(ctx, "To set an alert, use:\n/setalert above 70000 USD\n/setalert below 60000 USD");
      }

      if (data === "act:alerts") {
        await ctx.answerCallbackQuery();
        return ctx.api.sendMessage(ctx.chat.id, "/alerts");
      }

      if (data === "act:watch") {
        await ctx.answerCallbackQuery();
        return safeReply(ctx, "To enable watch updates, use /watch 60 (minutes). Use /unwatch to stop.");
      }

      await ctx.answerCallbackQuery();
    } catch (e) {
      console.error("[tg] callback handler failed", { err: safeErr(e) });
      try {
        await ctx.answerCallbackQuery();
      } catch {}
    }
  });

  // Catch-all safety: do not swallow slash commands.
  bot.on("message:text", async (ctx, next) => {
    const raw = String(ctx.message?.text || "");
    if (raw.startsWith("/")) return next();

    const msg = [
      "I can help you track BTC price.",
      "Try /price or /help.",
    ].join("\n");

    return safeReply(ctx, msg);
  });

  return bot;
}
