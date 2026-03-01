const n = (v, fallback) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : fallback;
};

const s = (v, fallback = "") => String(v || fallback);

export const cfg = {
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
  MONGODB_URI: s(process.env.MONGODB_URI, ""),

  PRICE_POLL_SECONDS: n(process.env.PRICE_POLL_SECONDS, 30),
  DEFAULT_CURRENCY: s(process.env.DEFAULT_CURRENCY, "USD").toUpperCase() || "USD",
  DEFAULT_WATCH_INTERVAL_MIN: n(process.env.DEFAULT_WATCH_INTERVAL_MIN, 60),
};
