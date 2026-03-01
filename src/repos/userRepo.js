import { ObjectId } from "mongodb";
import { safeErr } from "../lib/safeErr.js";

const memUsers = new Map();

function now() {
  return new Date();
}

function userKey(telegramUserId) {
  return String(telegramUserId || "");
}

export async function getOrCreateUser({ db, telegramUserId, defaultCurrency, chatId }) {
  const tid = userKey(telegramUserId);
  if (!tid) return null;

  if (!db) {
    const existing = memUsers.get(tid);
    if (existing) return existing;
    const u = {
      _id: new ObjectId(),
      telegramUserId: tid,
      currency: String(defaultCurrency || "USD"),
      watchEnabled: false,
      watchIntervalMin: null,
      lastWatchSentAt: null,
      createdAt: now(),
      updatedAt: now(),
      chatId: chatId ? String(chatId) : "",
    };
    memUsers.set(tid, u);
    return u;
  }

  try {
    const filter = { telegramUserId: tid };
    await db.collection("users").updateOne(
      filter,
      {
        $setOnInsert: { createdAt: now() },
        $set: {
          telegramUserId: tid,
          updatedAt: now(),
          ...(chatId ? { chatId: String(chatId) } : {}),
        },
      },
      { upsert: true }
    );

    const u = await db.collection("users").findOne(filter);
    if (!u) throw new Error("USER_NOT_FOUND_AFTER_UPSERT");

    if (!u.currency) {
      await db.collection("users").updateOne(
        filter,
        { $set: { currency: String(defaultCurrency || "USD"), updatedAt: now() } },
        { upsert: false }
      );
      u.currency = String(defaultCurrency || "USD");
    }

    return u;
  } catch (e) {
    console.error("[db] users getOrCreateUser failed", { err: safeErr(e) });
    const existing = memUsers.get(tid);
    if (existing) return existing;
    const u = {
      _id: new ObjectId(),
      telegramUserId: tid,
      currency: String(defaultCurrency || "USD"),
      watchEnabled: false,
      watchIntervalMin: null,
      lastWatchSentAt: null,
      updatedAt: now(),
      chatId: chatId ? String(chatId) : "",
    };
    memUsers.set(tid, u);
    return u;
  }
}

export async function setCurrency({ db, telegramUserId, currency }) {
  const tid = userKey(telegramUserId);
  if (!tid) return { ok: false };

  if (!db) {
    const u = memUsers.get(tid) || { telegramUserId: tid };
    u.currency = currency;
    u.updatedAt = now();
    memUsers.set(tid, u);
    return { ok: true, persisted: false };
  }

  try {
    await db.collection("users").updateOne(
      { telegramUserId: tid },
      {
        $setOnInsert: { createdAt: now() },
        $set: { currency, updatedAt: now() },
      },
      { upsert: true }
    );
    return { ok: true, persisted: true };
  } catch (e) {
    console.error("[db] users setCurrency failed", { err: safeErr(e) });
    return { ok: false };
  }
}

export async function setWatch({ db, telegramUserId, enabled, intervalMin }) {
  const tid = userKey(telegramUserId);
  if (!tid) return { ok: false };
  if (!db) return { ok: false, needsDb: true };

  try {
    await db.collection("users").updateOne(
      { telegramUserId: tid },
      {
        $setOnInsert: { },
        $set: {
          watchEnabled: !!enabled,
          watchIntervalMin: intervalMin,
          updatedAt: now(),
        },
      },
      { upsert: true }
    );
    return { ok: true };
  } catch (e) {
    console.error("[db] users setWatch failed", { err: safeErr(e) });
    return { ok: false };
  }
}

export async function updateLastWatchSentAt({ db, telegramUserId, ts }) {
  const tid = userKey(telegramUserId);
  if (!tid || !db) return { ok: false };

  try {
    await db.collection("users").updateOne(
      { telegramUserId: tid },
      { $set: { lastWatchSentAt: ts || now(), updatedAt: now() } },
      { upsert: false }
    );
    return { ok: true };
  } catch (e) {
    console.error("[db] users updateLastWatchSentAt failed", { err: safeErr(e) });
    return { ok: false };
  }
}

export async function listWatchUsers({ db }) {
  if (!db) return [];
  try {
    return await db
      .collection("users")
      .find({ watchEnabled: true })
      .project({ telegramUserId: 1, chatId: 1, currency: 1, watchIntervalMin: 1, lastWatchSentAt: 1 })
      .toArray();
  } catch (e) {
    console.error("[db] users listWatchUsers failed", { err: safeErr(e) });
    return [];
  }
}
