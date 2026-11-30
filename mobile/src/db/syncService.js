import NetInfo from '@react-native-community/netinfo';
import { ajustarStockEnCache, invalidarInventario } from '../api/queryClient';
import { saveBatch } from '../api/movements';
import { mensajeDeError } from '../api/errors';
import { useSession } from '../store/session';
import {
  claimPendingOutbox,
  finishOutboxBatch,
  getDueOutboxCount,
  getNextOutboxAttempt,
  getOutboxSummary,
  makeOutboxDueNow,
  retryOutbox,
} from './sqlite';
import { useOfflineSync } from '../store/offlineSync';

const BATCH_SIZE = 50;
const RETRY_BASE_MS = 30_000;
const RETRY_MAX_MS = 30 * 60_000;

let activeSync = null;
let retryTimer = null;
let retryOwnerKey = null;

const ownerKey = ({ businessId, userId }) => `${businessId}:${userId}`;
export const retryDelayMs = (attempts) => Math.min(RETRY_BASE_MS * (2 ** attempts), RETRY_MAX_MS);

function ownsCurrentSession(owner) {
  const user = useSession.getState().user;
  return user?.id === owner.userId && user?.business?.id === owner.businessId;
}

function clearRetryTimer() {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
  retryOwnerKey = null;
}

async function scheduleNextSync(owner) {
  clearRetryTimer();
  if (useOfflineSync.getState().isConnected === false) return;
  const dueCount = await getDueOutboxCount(owner);
  if (dueCount) {
    retryOwnerKey = ownerKey(owner);
    retryTimer = setTimeout(() => {
      retryTimer = null;
      retryOwnerKey = null;
      syncOutbox(owner).catch((error) => {
        useOfflineSync.getState().setError(mensajeDeError(error));
      });
    }, 1000);
    return;
  }
  const nextAttempt = await getNextOutboxAttempt(owner);
  if (!nextAttempt) return;

  const delay = Math.max(1000, new Date(nextAttempt).getTime() - Date.now());
  retryOwnerKey = ownerKey(owner);
  retryTimer = setTimeout(() => {
    retryTimer = null;
    retryOwnerKey = null;
    syncOutbox(owner).catch((error) => {
      useOfflineSync.getState().setError(mensajeDeError(error));
    });
  }, delay);
}

export async function refreshOutboxSummary(owner) {
  if (!owner?.businessId || !owner?.userId) return null;
  if (!ownsCurrentSession(owner)) return null;
  const summary = await getOutboxSummary(owner);
  if (ownsCurrentSession(owner)) useOfflineSync.getState().setSummary(summary);
  return summary;
}

async function synchronize(owner) {
  const state = useOfflineSync.getState();
  state.setSyncing(true);
  state.setError(null);
  state.setWarnings([]);
  const warnings = [];
  try {
    if (!ownsCurrentSession(owner)) {
      return { accepted: [], rejected: [], offline: true };
    }
    const network = await NetInfo.fetch();
    const connected = Boolean(network.isConnected && network.isInternetReachable !== false);
    state.setConnected(connected);
    if (!connected) return { accepted: [], rejected: [], offline: true };

    let accepted = [];
    let rejected = [];
    while (true) {
      const batch = await claimPendingOutbox(owner, BATCH_SIZE);
      if (!batch.length) break;

      try {
        const response = await saveBatch(batch.map((item) => item.movement));
        if (!Array.isArray(response.accepted) || !Array.isArray(response.rejected)) {
          throw new Error('Respuesta inválida al sincronizar movimientos.');
        }
        await finishOutboxBatch(owner, response.accepted, response.rejected);
        accepted = accepted.concat(response.accepted);
        rejected = rejected.concat(response.rejected);
        if (Array.isArray(response.warnings)) warnings.push(...response.warnings);
        const rejectedIds = new Set(response.rejected.map((item) => item.id));
        ajustarStockEnCache(
          batch.filter((item) => rejectedIds.has(item.movement.id))
            .map((item) => item.movement),
          1,
        );

        const processed = new Set([
          ...response.accepted,
          ...response.rejected.map((item) => item.id),
        ]);
        const unprocessed = batch.filter((item) => !processed.has(item.movement_id));
        if (unprocessed.length) {
          await retryOutbox(
            owner,
            unprocessed,
            'El servidor no informó el resultado de este movimiento.',
            retryDelayMs,
          );
        }
        if (response.accepted.length) invalidarInventario();
      } catch (error) {
        await retryOutbox(owner, batch, mensajeDeError(error), retryDelayMs);
        if (ownsCurrentSession(owner)) state.setError(mensajeDeError(error));
        break;
      }
    }

    return { accepted, rejected, offline: false };
  } finally {
    state.setSyncing(false);
    if (ownsCurrentSession(owner)) state.setWarnings(warnings);
    if (ownsCurrentSession(owner)) {
      await refreshOutboxSummary(owner);
      await scheduleNextSync(owner);
    } else if (retryOwnerKey === ownerKey(owner)) {
      clearRetryTimer();
    }
  }
}

export function syncOutbox(owner) {
  if (!owner?.businessId || !owner?.userId) return Promise.resolve(null);
  const key = ownerKey(owner);
  if (activeSync) {
    if (activeSync.key === key) return activeSync.promise;
    return activeSync.promise.catch(() => null).then(() => syncOutbox(owner));
  }

  const promise = synchronize(owner);
  activeSync = { key, promise };
  return promise.finally(() => {
    if (activeSync?.promise === promise) activeSync = null;
  });
}

export async function retryOutboxNow(owner) {
  await makeOutboxDueNow(owner);
  return syncOutbox(owner);
}

export function stopScheduledSync(owner) {
  if (!owner || retryOwnerKey === ownerKey(owner)) clearRetryTimer();
}
