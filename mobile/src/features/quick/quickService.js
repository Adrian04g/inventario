import * as Crypto from 'expo-crypto';
import { undoMovements } from '../../api/movements';
import { ajustarStockEnCache } from '../../api/queryClient';
import { mensajeDeError } from '../../api/errors';
import {
  cancelUnsentMovements,
  enqueueMovements,
} from '../../db/sqlite';
import { refreshOutboxSummary, retryOutboxNow, syncOutbox } from '../../db/syncService';
import { useOfflineSync } from '../../store/offlineSync';

function armarMovimientos(lines) {
  const createdAt = new Date().toISOString();
  return lines.map((line) => ({
    id: Crypto.randomUUID(),
    productId: line.product.id,
    type: 'SALIDA',
    quantity: line.quantity,
    createdAt,
  }));
}

export async function saveQuick({ lines, owner }) {
  if (!owner?.businessId || !owner?.userId) {
    throw new Error('No se pudo identificar el negocio para guardar la venta.');
  }
  const movements = armarMovimientos(lines);
  await enqueueMovements(movements, owner);
  ajustarStockEnCache(movements, -1);
  refreshOutboxSummary(owner).catch((error) => {
    useOfflineSync.getState().setError(mensajeDeError(error));
  });
  syncOutbox(owner).catch((error) => {
    useOfflineSync.getState().setError(mensajeDeError(error));
  });
  return { movements };
}

export async function undoQuick(ids, owner) {
  let local = await cancelUnsentMovements(owner, ids);
  if (local.syncing.length || local.uncertain.length) {
    await retryOutboxNow(owner);
    local = await cancelUnsentMovements(owner, ids);
  }
  ajustarStockEnCache(local.cancelledMovements, 1);
  const rejected = [
    ...local.syncing.map((id) => ({
      id,
      detail: 'La venta se está sincronizando. Espera un momento e inténtalo de nuevo.',
      retryable: true,
    })),
    ...local.uncertain.map((id) => ({
      id,
      detail: 'No se confirmó si la venta llegó al servidor. Se reintentará con el mismo identificador.',
      retryable: true,
    })),
    ...local.missing.map((id) => ({ id, detail: 'No encontramos la venta para deshacer.' })),
  ];
  let undone = local.cancelled;
  let serverUndone = false;

  if (local.done.length) {
    const response = await undoMovements(local.done);
    undone = undone.concat(response.undone);
    rejected.push(...response.rejected);
    serverUndone = response.undone.length > 0;
  }

  refreshOutboxSummary(owner).catch((error) => {
    useOfflineSync.getState().setError(mensajeDeError(error));
  });
  return { undone, rejected, serverUndone };
}
