import { MongoClient } from "mongodb";
import { safeErr } from "./safeErr.js";

let _client = null;
let _db = null;
let _dbEnabled = false;

export function isDbEnabled() {
  return _dbEnabled;
}

export async function getDb(mongoUri) {
  if (!mongoUri) {
    _dbEnabled = false;
    return null;
  }
  if (_db) {
    _dbEnabled = true;
    return _db;
  }

  try {
    _client = new MongoClient(mongoUri, {
      maxPoolSize: 5,
      ignoreUndefined: true,
    });
    await _client.connect();
    _db = _client.db();
    _dbEnabled = true;
    return _db;
  } catch (e) {
    _dbEnabled = false;
    console.error("[db] connect failed", { err: safeErr(e) });
    return null;
  }
}

export async function closeDb() {
  try {
    if (_client) await _client.close();
  } catch (e) {
    console.error("[db] close failed", { err: safeErr(e) });
  } finally {
    _client = null;
    _db = null;
    _dbEnabled = false;
  }
}

export async function ensureIndexes(db) {
  if (!db) return;
  try {
    await db.collection("users").createIndex({ telegramUserId: 1 }, { unique: true });
    await db.collection("alerts").createIndex({ telegramUserId: 1, active: 1 });
    await db.collection("alerts").createIndex({ active: 1, currency: 1 });
    await db.collection("users").createIndex({ watchEnabled: 1 });
  } catch (e) {
    console.error("[db] ensureIndexes failed", { err: safeErr(e) });
  }
}
