import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';

const DATABASE_NAME = 'inventario.db';
const RECOVERY_RETRY_MS = 30_000;
let databasePromise;

function withTransaction(database, task) {
  if (Platform.OS === 'web') {
    return database.withTransactionAsync(() => task(database));
  }
  return database.withExclusiveTransactionAsync(task);
}

async function openDatabase() {
  const database = await SQLite.openDatabaseAsync(DATABASE_NAME);
  await database.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS local_movements (
      id TEXT PRIMARY KEY NOT NULL,
      business_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      type TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS outbox (
      movement_id TEXT PRIMARY KEY NOT NULL,
      business_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      payload TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'syncing', 'done', 'failed')),
      attempts INTEGER NOT NULL DEFAULT 0,
      next_attempt_at TEXT,
      last_error TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (movement_id) REFERENCES local_movements(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS outbox_ready_idx
      ON outbox (business_id, user_id, status, next_attempt_at, created_at);
    CREATE TABLE IF NOT EXISTS catalog_cache (
      business_id TEXT NOT NULL,
      cache_key TEXT NOT NULL,
      payload TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (business_id, cache_key)
    );
  `);
  await database.runAsync(
    `UPDATE outbox
     SET status = 'pending', attempts = attempts + 1, next_attempt_at = ?, last_error = ?
     WHERE status = 'syncing'`,
    new Date(Date.now() + RECOVERY_RETRY_MS).toISOString(),
    'La app se cerró durante la sincronización; se verificará el mismo UUID.',
  );
  return database;
}

export function getDatabase() {
  if (!databasePromise) {
    databasePromise = openDatabase().catch((error) => {
      databasePromise = null;
      throw error;
    });
  }
  return databasePromise;
}

export async function enqueueMovements(movements, { businessId, userId }) {
  const database = await getDatabase();
  await withTransaction(database, async (transaction) => {
    for (const movement of movements) {
      await transaction.runAsync(
        `INSERT INTO local_movements
          (id, business_id, user_id, product_id, type, quantity, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        movement.id,
        businessId,
        userId,
        movement.productId,
        movement.type,
        movement.quantity,
        movement.createdAt,
      );
      await transaction.runAsync(
        `INSERT INTO outbox
          (movement_id, business_id, user_id, payload, created_at)
         VALUES (?, ?, ?, ?, ?)`,
        movement.id,
        businessId,
        userId,
        JSON.stringify(movement),
        movement.createdAt,
      );
    }
  });
}

export async function claimPendingOutbox(owner, limit = 50) {
  const database = await getDatabase();
  const claimed = [];
  await withTransaction(database, async (transaction) => {
    const now = new Date().toISOString();
    const rows = await transaction.getAllAsync(
      `SELECT movement_id, payload, attempts
       FROM outbox
       WHERE business_id = ? AND user_id = ? AND status = 'pending'
         AND (next_attempt_at IS NULL OR next_attempt_at <= ?)
       ORDER BY created_at
       LIMIT ?`,
      owner.businessId,
      owner.userId,
      now,
      limit,
    );

    for (const row of rows) {
      const result = await transaction.runAsync(
        `UPDATE outbox SET status = 'syncing', attempts = attempts + 1
         WHERE movement_id = ? AND business_id = ? AND user_id = ? AND status = 'pending'`,
        row.movement_id,
        owner.businessId,
        owner.userId,
      );
      if (result.changes) claimed.push({ ...row, movement: JSON.parse(row.payload) });
    }
  });
  return claimed;
}

export async function finishOutboxBatch(owner, accepted, rejected) {
  const database = await getDatabase();
  await withTransaction(database, async (transaction) => {
    for (const id of accepted) {
      await transaction.runAsync(
        `UPDATE outbox SET status = 'done', last_error = NULL, next_attempt_at = NULL
         WHERE movement_id = ? AND business_id = ? AND user_id = ? AND status = 'syncing'`,
        id,
        owner.businessId,
        owner.userId,
      );
    }
    for (const item of rejected) {
      await transaction.runAsync(
        `UPDATE outbox SET status = 'failed', last_error = ?, next_attempt_at = NULL
         WHERE movement_id = ? AND business_id = ? AND user_id = ? AND status = 'syncing'`,
        item.detail,
        item.id,
        owner.businessId,
        owner.userId,
      );
    }
  });
}

export async function retryOutbox(owner, movements, error, delayForAttempt) {
  const database = await getDatabase();
  await withTransaction(database, async (transaction) => {
    for (const item of movements) {
      const nextAttemptAt = new Date(Date.now() + delayForAttempt(item.attempts)).toISOString();
      await transaction.runAsync(
        `UPDATE outbox
         SET status = 'pending', next_attempt_at = ?, last_error = ?
         WHERE movement_id = ? AND business_id = ? AND user_id = ? AND status = 'syncing'`,
        nextAttemptAt,
        error,
        item.movement_id,
        owner.businessId,
        owner.userId,
      );
    }
  });
}

export async function getNextOutboxAttempt(owner) {
  const database = await getDatabase();
  const row = await database.getFirstAsync(
    `SELECT MIN(next_attempt_at) AS next_attempt_at
     FROM outbox
     WHERE business_id = ? AND user_id = ? AND status = 'pending'`,
    owner.businessId,
    owner.userId,
  );
  return row?.next_attempt_at ?? null;
}

export async function getOutboxSummary(owner) {
  const database = await getDatabase();
  const rows = await database.getAllAsync(
    `SELECT status, COUNT(*) AS count
     FROM outbox
     WHERE business_id = ? AND user_id = ? AND status IN ('pending', 'syncing', 'failed')
     GROUP BY status`,
    owner.businessId,
    owner.userId,
  );
  const summary = { pending: 0, syncing: 0, failed: 0, failedItems: [] };
  for (const row of rows) summary[row.status] = row.count;
  if (summary.failed) {
    summary.failedItems = await database.getAllAsync(
      `SELECT movement_id AS id, last_error
       FROM outbox
       WHERE business_id = ? AND user_id = ? AND status = 'failed'
       ORDER BY created_at
       LIMIT 5`,
      owner.businessId,
      owner.userId,
    );
  }
  return summary;
}

export async function getPendingStockAdjustments(businessId) {
  const database = await getDatabase();
  const rows = await database.getAllAsync(
    `SELECT local_movements.product_id, SUM(local_movements.quantity) AS quantity
     FROM local_movements
     JOIN outbox ON outbox.movement_id = local_movements.id
     WHERE local_movements.business_id = ? AND local_movements.type = 'SALIDA'
       AND outbox.status IN ('pending', 'syncing')
     GROUP BY local_movements.product_id`,
    businessId,
  );
  return Object.fromEntries(rows.map((row) => [row.product_id, row.quantity]));
}

export async function getDueOutboxCount(owner) {
  const database = await getDatabase();
  const row = await database.getFirstAsync(
    `SELECT COUNT(*) AS count
     FROM outbox
     WHERE business_id = ? AND user_id = ? AND status = 'pending'
       AND (next_attempt_at IS NULL OR next_attempt_at <= ?)`,
    owner.businessId,
    owner.userId,
    new Date().toISOString(),
  );
  return row?.count ?? 0;
}

export async function makeOutboxDueNow(owner) {
  const database = await getDatabase();
  await database.runAsync(
    `UPDATE outbox SET next_attempt_at = NULL
     WHERE business_id = ? AND user_id = ? AND status = 'pending'`,
    owner.businessId,
    owner.userId,
  );
}

export async function cancelUnsentMovements(owner, ids) {
  if (!ids.length) {
    return { cancelled: [], cancelledMovements: [], syncing: [], uncertain: [], done: [], missing: [] };
  }
  const database = await getDatabase();
  const placeholders = ids.map(() => '?').join(', ');
  let result = {
    cancelled: [], cancelledMovements: [], syncing: [], uncertain: [], done: [], missing: [],
  };
  await withTransaction(database, async (transaction) => {
    const rows = await transaction.getAllAsync(
      `SELECT movement_id, status, attempts FROM outbox
       WHERE business_id = ? AND user_id = ? AND movement_id IN (${placeholders})`,
      owner.businessId,
      owner.userId,
      ...ids,
    );
    result.syncing = rows.filter((row) => row.status === 'syncing').map((row) => row.movement_id);
    result.done = rows.filter((row) => row.status === 'done').map((row) => row.movement_id);
    result.uncertain = rows
      .filter((row) => row.status === 'pending' && row.attempts > 0)
      .map((row) => row.movement_id);
    result.cancelled = rows
      .filter((row) => (row.status === 'pending' && row.attempts === 0) || row.status === 'failed')
      .map((row) => row.movement_id);
    result.cancelledMovements = await transaction.getAllAsync(
      `SELECT payload FROM outbox
       WHERE business_id = ? AND user_id = ? AND status = 'pending' AND attempts = 0
         AND movement_id IN (${placeholders})`,
      owner.businessId,
      owner.userId,
      ...ids,
    ).then((items) => items.map((item) => JSON.parse(item.payload)));
    const knownIds = new Set(rows.map((row) => row.movement_id));
    result.missing = ids.filter((id) => !knownIds.has(id));

    if (result.cancelled.length) {
      const removablePlaceholders = result.cancelled.map(() => '?').join(', ');
      await transaction.runAsync(
        `DELETE FROM outbox
         WHERE business_id = ? AND user_id = ? AND status IN ('pending', 'failed')
           AND movement_id IN (${removablePlaceholders})`,
        owner.businessId,
        owner.userId,
        ...result.cancelled,
      );
      await transaction.runAsync(
        `DELETE FROM local_movements
         WHERE business_id = ? AND user_id = ? AND id IN (${removablePlaceholders})`,
        owner.businessId,
        owner.userId,
        ...result.cancelled,
      );
    }
  });
  return result;
}

export async function saveCatalogSnapshot(businessId, cacheKey, payload) {
  const database = await getDatabase();
  await database.runAsync(
    `INSERT INTO catalog_cache (business_id, cache_key, payload, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT (business_id, cache_key) DO UPDATE SET
       payload = excluded.payload, updated_at = excluded.updated_at`,
    businessId,
    cacheKey,
    JSON.stringify(payload),
    new Date().toISOString(),
  );
}

export async function getCatalogSnapshot(businessId, cacheKey) {
  const database = await getDatabase();
  const row = await database.getFirstAsync(
    'SELECT payload FROM catalog_cache WHERE business_id = ? AND cache_key = ?',
    businessId,
    cacheKey,
  );
  return row ? JSON.parse(row.payload) : null;
}
