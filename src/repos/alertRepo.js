import { ObjectId } from "mongodb";
import { safeErr } from "../lib/safeErr.js";

function now() {
  return new Date();
}

function uid(telegramUserId) {
  return String(telegramUserId || "");
}

export async function createAlert({ db, telegramUserId, direction, threshold, currency }) {
  const tid = uid(telegramUserId);
  if (!tid) return { ok: false };
  if (!db) return { ok: false, needsDb: true };

  const doc = {
    telegramUserId: tid,
    direction,
    threshold,
    currency,
    active: true,
    lastTriggeredAt: null,
    lastState: null,
    createdAt: now(),
    updatedAt: now(),
  };

  try {
    const r = await db.collection("alerts").insertOne(doc);
    return { ok: true, id: String(r.insertedId) };
  } catch (e) {
    console.error("[db] alerts createAlert failed", { err: safeErr(e) });
    return { ok: false };
  }
}

export async function listAlerts({ db, telegramUserId }) {
  if (!db) return { ok: false, needsDb: true, rows: [] };
  try {
    const rows = await db
      .collection("alerts")
      .find({ telegramUserId: uid(telegramUserId), active: true })
      .sort({ createdAt: -1 })
      .toArray();
    return { ok: true, rows };
  } catch (e) {
    console.error("[db] alerts listAlerts failed", { err: safeErr(e) });
    return { ok: false, rows: [] };
  }
}

export async function removeAlert({ db, telegramUserId, id }) {
  if (!db) return { ok: false, needsDb: true };
  try {
    const _id = new ObjectId(String(id || ""));
    const r = await db.collection("alerts").updateOne(
      { _id, telegramUserId: uid(telegramUserId) },
      { $set: { active: false, updatedAt: now() } },
      { upsert: false }
    );
    return { ok: true, matched: r.matchedCount, modified: r.modifiedCount };
  } catch (e) {
    console.error("[db] alerts removeAlert failed", { err: safeErr(e) });
    return { ok: false };
  }
}

export async function listActiveAlertsAll({ db }) {
  if (!db) return [];
  try {
    return await db
      .collection("alerts")
      .find({ active: true })
      .project({ telegramUserId: 1, direction: 1, threshold: 1, currency: 1, lastTriggeredAt: 1, lastState: 1, createdAt: 1 })
      .toArray();
  } catch (e) {
    console.error("[db] alerts listActiveAlertsAll failed", { err: safeErr(e) });
    return [];
  }
}

export async function updateAlertState({ db, id, lastTriggeredAt, lastState }) {
  if (!db) return { ok: false };
  try {
    const _id = new ObjectId(String(id || ""));
    const set = { updatedAt: now() };
    if (lastTriggeredAt) set.lastTriggeredAt = lastTriggeredAt;
    if (lastState !== undefined) set.lastState = lastState;

    await db.collection("alerts").updateOne(
      { _id },
      { $set: set },
      { upsert: false }
    );
    return { ok: true };
  } catch (e) {
    console.error("[db] alerts updateAlertState failed", { err: safeErr(e) });
    return { ok: false };
  }
}
