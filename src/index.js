import "dotenv/config";

import { run } from "@grammyjs/runner";

import { cfg } from "./lib/config.js";
import { safeErr } from "./lib/safeErr.js";
import { getDb, ensureIndexes, closeDb, isDbEnabled } from "./lib/db.js";
import { createBot } from "./bot.js";
import { registerCommands } from "./commands/loader.js";
import { PriceService } from "./services/priceService.js";
import * as userRepo from "./repos/userRepo.js";
import * as alertRepo from "./repos/alertRepo.js";
import { startPoller } from "./features/poller.js";

process.on("unhandledRejection", (r) => {
  console.error("UnhandledRejection:", safeErr(r));
  process.exit(1);
});
process.on("uncaughtException", (e) => {
  console.error("UncaughtException:", safeErr(e));
  process.exit(1);
});

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function boot() {
  console.log("[boot] starting", {
    tokenSet: !!cfg.TELEGRAM_BOT_TOKEN,
    mongoSet: !!cfg.MONGODB_URI,
    PRICE_POLL_SECONDS: cfg.PRICE_POLL_SECONDS,
    DEFAULT_CURRENCY: cfg.DEFAULT_CURRENCY,
    DEFAULT_WATCH_INTERVAL_MIN: cfg.DEFAULT_WATCH_INTERVAL_MIN,
  });

  if (!cfg.TELEGRAM_BOT_TOKEN) {
    console.error("TELEGRAM_BOT_TOKEN is required. Add it to your env and redeploy.");
    process.exit(1);
  }

  const db = await getDb(cfg.MONGODB_URI);
  if (db) await ensureIndexes(db);
  console.log("[boot] db", { enabled: isDbEnabled() });

  const priceService = new PriceService({ timeoutMs: 12_000, cacheTtlMs: 20_000 });

  const bot = createBot(cfg.TELEGRAM_BOT_TOKEN, {
    cfg,
    db,
    priceService,
    userRepo,
    alertRepo,
  });

  try {
    await bot.init();
  } catch (e) {
    console.warn("[boot] bot.init failed", { err: safeErr(e) });
  }

  // Register /start and /help modules (and any other command-only modules)
  await registerCommands(bot, { cfg });

  try {
    await bot.api.setMyCommands([
      { command: "start", description: "Welcome and quick actions" },
      { command: "help", description: "How to use the bot" },
      { command: "price", description: "Current BTC price" },
      { command: "setcurrency", description: "Set your currency" },
      { command: "setalert", description: "Create a price alert" },
      { command: "alerts", description: "List your alerts" },
      { command: "removealert", description: "Remove an alert" },
      { command: "watch", description: "Enable periodic updates" },
      { command: "unwatch", description: "Disable periodic updates" },
    ]);
  } catch (e) {
    console.warn("[boot] setMyCommands failed", { err: safeErr(e) });
  }

  // Clear webhook before polling to avoid conflicts
  try {
    await bot.api.deleteWebhook({ drop_pending_updates: true });
  } catch (e) {
    console.warn("[boot] deleteWebhook failed", { err: safeErr(e) });
  }

  const poller = startPoller({ bot, cfg, db, priceService });

  let runner = null;
  let restarting = false;
  let backoffMs = 2000;

  async function startRunner() {
    if (runner || restarting) return;
    restarting = true;
    try {
      console.log("[polling] start", { concurrency: 1 });
      runner = run(bot, { concurrency: 1 });
      backoffMs = 2000;
    } catch (e) {
      console.error("[polling] start failed", { err: safeErr(e) });
      runner = null;
    } finally {
      restarting = false;
    }
  }

  await startRunner();

  // Monitor for runner errors and restart on 409 conflicts
  // @grammyjs/runner emits errors via bot.catch, but 409 can still terminate getUpdates.
  // We do a lightweight restart loop.
  (async () => {
    while (true) {
      await sleep(10_000);
      // No direct runner state; this loop mainly provides periodic memory logs.
      const m = process.memoryUsage();
      console.log("[mem]", { rssMB: Math.round(m.rss / 1e6), heapUsedMB: Math.round(m.heapUsed / 1e6) });
    }
  })();

  const shutdown = async () => {
    console.log("[boot] shutting down");
    try {
      poller.stop();
    } catch {}
    try {
      if (runner) await runner.stop();
    } catch {}
    await closeDb();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  // If a polling conflict happens (typically 409), grammY will throw errors.
  // We retry polling by rebuilding the runner if it stops.
  // Since runner has no reliable "stopped" getter, we keep this simple.
  bot.catch(async (err) => {
    const msg = safeErr(err?.error || err);
    if (String(msg).includes("409") || String(msg).toLowerCase().includes("conflict")) {
      console.warn("[polling] conflict detected, will backoff", { backoffMs });
      try {
        if (runner) await runner.stop();
      } catch {}
      runner = null;
      await sleep(backoffMs);
      backoffMs = Math.min(20_000, Math.round(backoffMs * 1.8));
      await startRunner();
    }
  });

  console.log("[boot] ready");
}

boot().catch((e) => {
  console.error("[boot] fatal", { err: safeErr(e) });
  process.exit(1);
});
