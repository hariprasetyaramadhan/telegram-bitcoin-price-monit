import { safeErr } from "./safeErr.js";

export async function safeReply(ctx, text, extra) {
  try {
    return await ctx.reply(text, extra);
  } catch (e) {
    console.error("[tg] reply failed", { err: safeErr(e) });
    try {
      return await ctx.reply("Sorry, I hit a Telegram error sending that message.");
    } catch (e2) {
      console.error("[tg] fallback reply failed", { err: safeErr(e2) });
      return null;
    }
  }
}

export async function safeSendMessage(api, chatId, text, extra) {
  try {
    return await api.sendMessage(chatId, text, extra);
  } catch (e) {
    console.error("[tg] sendMessage failed", { chatId: String(chatId), err: safeErr(e) });
    try {
      return await api.sendMessage(chatId, "Sorry, I hit a Telegram error sending that message.");
    } catch (e2) {
      console.error("[tg] fallback sendMessage failed", { chatId: String(chatId), err: safeErr(e2) });
      return null;
    }
  }
}
