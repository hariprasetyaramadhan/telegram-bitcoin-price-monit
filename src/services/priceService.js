import { safeErr } from "../lib/safeErr.js";

function clampUpper(code) {
  const c = String(code || "").trim().toUpperCase();
  return /^[A-Z]{3}$/.test(c) ? c : "USD";
}

function withTimeout(ms) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  return { signal: ctrl.signal, clear: () => clearTimeout(t) };
}

function toIso(ts) {
  try {
    return new Date(ts).toISOString();
  } catch {
    return new Date().toISOString();
  }
}

function pick(obj, ...keys) {
  for (const k of keys) {
    if (obj && obj[k] != null) return obj[k];
  }
  return undefined;
}

export function formatMoney(value, currency) {
  const c = clampUpper(currency);
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: c,
      maximumFractionDigits: n >= 1000 ? 0 : 2,
    }).format(n);
  } catch {
    return `${n.toFixed(2)} ${c}`;
  }
}

export class PriceService {
  constructor({ timeoutMs = 12_000, cacheTtlMs = 20_000 } = {}) {
    this.timeoutMs = timeoutMs;
    this.cacheTtlMs = cacheTtlMs;
    this.cache = new Map();
  }

  getCached(currency) {
    const c = clampUpper(currency);
    const v = this.cache.get(c);
    if (!v) return null;
    if (Date.now() - v.cachedAt > this.cacheTtlMs) return null;
    return v.quote;
  }

  setCached(currency, quote) {
    const c = clampUpper(currency);
    this.cache.set(c, { cachedAt: Date.now(), quote });
  }

  async getBtcQuote(currency, { allowStale = true } = {}) {
    const c = clampUpper(currency);

    const cached = this.getCached(c);
    if (cached) return { ...cached, currency: c, cached: true };

    console.log("[price] fetch start", { provider: "coingecko", currency: c });
    try {
      const q = await this.#fromCoinGecko(c);
      this.setCached(c, q);
      console.log("[price] fetch success", { provider: "coingecko", currency: c });
      return { ...q, cached: false };
    } catch (e1) {
      console.warn("[price] fetch failed", { provider: "coingecko", currency: c, err: safeErr(e1) });
      console.log("[price] fetch start", { provider: "cryptocompare", currency: c });
      try {
        const q = await this.#fromCryptoCompare(c);
        this.setCached(c, q);
        console.log("[price] fetch success", { provider: "cryptocompare", currency: c });
        return { ...q, cached: false };
      } catch (e2) {
        console.warn("[price] fetch failed", { provider: "cryptocompare", currency: c, err: safeErr(e2) });

        if (allowStale) {
          const last = this.cache.get(c);
          if (last?.quote) {
            return { ...last.quote, cached: true, stale: true, staleReason: "provider_failed" };
          }
        }

        const msg = `Failed to fetch BTC price for ${c}.`;
        const err = new Error(msg);
        err.cause = { coingecko: safeErr(e1), cryptocompare: safeErr(e2) };
        throw err;
      }
    }
  }

  async #fromCoinGecko(currency) {
    const cLower = String(currency).toLowerCase();
    const url = `https://api.coingecko.com/api/v3/coins/bitcoin?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false&sparkline=false`;

    const { signal, clear } = withTimeout(this.timeoutMs);
    try {
      const r = await fetch(url, { signal, headers: { "accept": "application/json" } });
      const text = await r.text();
      let json;
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
      if (!r.ok) {
        const msg = json?.error || json?.message || text || `HTTP_${r.status}`;
        throw new Error(msg);
      }

      const md = json?.market_data || {};
      const price = pick(md?.current_price, cLower);
      const changePct24h = pick(md?.price_change_percentage_24h_in_currency, cLower);
      const high24h = pick(md?.high_24h, cLower);
      const low24h = pick(md?.low_24h, cLower);
      const updatedAt = md?.last_updated || json?.last_updated || new Date().toISOString();

      if (!Number.isFinite(Number(price))) throw new Error("Missing price in CoinGecko response");

      return {
        provider: "coingecko",
        currency: currency,
        price: Number(price),
        changePct24h: Number.isFinite(Number(changePct24h)) ? Number(changePct24h) : null,
        high24h: Number.isFinite(Number(high24h)) ? Number(high24h) : null,
        low24h: Number.isFinite(Number(low24h)) ? Number(low24h) : null,
        updatedAt: toIso(updatedAt),
      };
    } finally {
      clear();
    }
  }

  async #fromCryptoCompare(currency) {
    const c = clampUpper(currency);
    const url = `https://min-api.cryptocompare.com/data/pricemultifull?fsyms=BTC&tsyms=${encodeURIComponent(c)}`;

    const { signal, clear } = withTimeout(this.timeoutMs);
    try {
      const r = await fetch(url, { signal, headers: { "accept": "application/json" } });
      const text = await r.text();
      let json;
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
      if (!r.ok) {
        const msg = json?.Message || json?.message || text || `HTTP_${r.status}`;
        throw new Error(msg);
      }

      const raw = json?.RAW?.BTC?.[c] || null;
      if (!raw) throw new Error("Missing RAW.BTC.<CURRENCY> in CryptoCompare response");

      const price = raw.PRICE;
      const changePct24h = raw.CHANGEPCT24HOUR;
      const high24h = raw.HIGH24HOUR;
      const low24h = raw.LOW24HOUR;
      const updatedAt = raw.LASTUPDATE ? new Date(raw.LASTUPDATE * 1000).toISOString() : new Date().toISOString();

      if (!Number.isFinite(Number(price))) throw new Error("Missing price in CryptoCompare response");

      return {
        provider: "cryptocompare",
        currency: c,
        price: Number(price),
        changePct24h: Number.isFinite(Number(changePct24h)) ? Number(changePct24h) : null,
        high24h: Number.isFinite(Number(high24h)) ? Number(high24h) : null,
        low24h: Number.isFinite(Number(low24h)) ? Number(low24h) : null,
        updatedAt,
      };
    } finally {
      clear();
    }
  }
}
