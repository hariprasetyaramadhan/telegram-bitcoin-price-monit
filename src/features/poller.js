import { safeErr } from "../lib/safeErr.js";
import { safeSendMessage } from "../lib/telegramSend.js";
import { listActiveAlertsAll, updateAlertState } from "../repos/alertRepo.js";
import { listWatchUsers, updateLastWatchSentAt } from "../repos/userRepo.js";
import { formatMoney } from "../services/priceService.js";

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function stateFor(price, threshold) {
  if (price > threshold) return "above";
  if (price < threshold) return "below";
  return "equal";
}

function shouldTriggerCross(direction, prevState, nextState) {
  if (direction === "above") {
    return prevState !== "above" && nextState === "above";
  }
  if (direction === "below") {
    return prevState !== "below" && nextState === "below";
  }
  return false;
}

export function startPoller({ bot, cfg, db, priceService }) {
  const pollSeconds = Math.max(5, Number(cfg.PRICE_POLL_SECONDS || 30));
  const cooldownMs = 10 * 60 * 1000;

  let stopped = false;
  let inFlight = false;
  let cycle = 0;

  console.log("[poll] starting", { pollSeconds });

  async function loop() {
    while (!stopped) {
      const startedAt = Date.now();
      cycle++;

      if (inFlight) {
        console.warn("[poll] skip cycle (previous still running)", { cycle });
        await sleep(pollSeconds * 1000);
        continue;
      }

      inFlight = true;
      try {
        console.log("[poll] cycle start", { cycle });

        const alerts = await listActiveAlertsAll({ db });
        const watches = await listWatchUsers({ db });

        const currencies = new Set();
        for (const a of alerts) currencies.add(String(a.currency || "USD").toUpperCase());
        for (const u of watches) currencies.add(String(u.currency || "USD").toUpperCase());

        const quotes = new Map();
        for (const c of currencies) {
          try {
            const q = await priceService.getBtcQuote(c, { allowStale: true });
            quotes.set(c, q);
          } catch (e) {
            console.warn("[poll] quote failed", { currency: c, err: safeErr(e) });
          }
        }

        const now = new Date();

        for (const a of alerts) {
          const currency = String(a.currency || "USD").toUpperCase();
          const q = quotes.get(currency);
          if (!q) continue;

          const price = Number(q.price);
          const threshold = Number(a.threshold);
          if (!Number.isFinite(price) || !Number.isFinite(threshold)) continue;

          const prevState = a.lastState ?? null;
          const nextState = stateFor(price, threshold);

          const lastTriggeredAt = a.lastTriggeredAt ? new Date(a.lastTriggeredAt).getTime() : 0;
          const cooldownOk = !lastTriggeredAt || Date.now() - lastTriggeredAt >= cooldownMs;

          const crossed = shouldTriggerCross(String(a.direction), prevState, nextState);

          if (crossed && cooldownOk) {
            const chatId = Number(a.telegramUserId);
            const directionText = a.direction === "above" ? "above" : "below";
            const msg = [
              `BTC alert: crossed ${directionText} ${formatMoney(threshold, currency)} (${currency}).`,
              `Current: ${formatMoney(price, currency)} (${currency})`,
              q.changePct24h != null ? `24h: ${q.changePct24h.toFixed(2)}%` : "24h: n/a",
              `Last updated: ${q.updatedAt}`,
              "Data is informational only, not financial advice.",
            ].join("\n");

            await safeSendMessage(bot.api, chatId, msg);

            await updateAlertState({
              db,
              id: a._id,
              lastTriggeredAt: now,
              lastState: nextState,
            });
          } else {
            if (prevState !== nextState) {
              await updateAlertState({ db, id: a._id, lastState: nextState });
            }
          }
        }

        for (const u of watches) {
          const intervalMin = Number(u.watchIntervalMin || cfg.DEFAULT_WATCH_INTERVAL_MIN || 60);
          if (!Number.isFinite(intervalMin) || intervalMin <= 0) continue;

          const lastSent = u.lastWatchSentAt ? new Date(u.lastWatchSentAt).getTime() : 0;
          const due = !lastSent || Date.now() - lastSent >= intervalMin * 60 * 1000;
          if (!due) continue;

          const currency = String(u.currency || "USD").toUpperCase();
          const q = quotes.get(currency);
          if (!q) continue;

          const chatId = Number(u.telegramUserId);
          const msg = [
            `BTC watch (${intervalMin} min): ${formatMoney(q.price, currency)} (${currency})`,
            q.changePct24h != null ? `24h: ${q.changePct24h.toFixed(2)}%` : "24h: n/a",
            `Last updated: ${q.updatedAt}`,
            "Data is informational only, not financial advice.",
          ].join("\n");

          await safeSendMessage(bot.api, chatId, msg);
          await updateLastWatchSentAt({ db, telegramUserId: u.telegramUserId, ts: now });
        }

        const tookMs = Date.now() - startedAt;
        console.log("[poll] cycle end", { cycle, tookMs });
      } catch (e) {
        console.error("[poll] cycle failed", { cycle, err: safeErr(e) });
      } finally {
        inFlight = false;

        if (cycle % 120 === 0) {
          const m = process.memoryUsage();
          console.log("[mem]", {
            rssMB: Math.round(m.rss / 1e6),
            heapUsedMB: Math.round(m.heapUsed / 1e6),
          });
        }

        await sleep(pollSeconds * 1000);
      }
    }
  }

  loop();

  return {
    stop: () => {
      stopped = true;
    },
  };
}
