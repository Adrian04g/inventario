import { beforeEach, expect, jest, test } from '@jest/globals';
import NetInfo from '@react-native-community/netinfo';
import { saveBatch } from '../../api/movements';
import { ajustarStockEnCache } from '../../api/queryClient';
import { useSession } from '../../store/session';
import {
  claimPendingOutbox,
  finishOutboxBatch,
  getDueOutboxCount,
  getNextOutboxAttempt,
  getOutboxSummary,
  retryOutbox,
} from '../sqlite';
import { retryDelayMs, syncOutbox } from '../syncService';

jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { fetch: jest.fn() },
}));
jest.mock('../../api/movements', () => ({ saveBatch: jest.fn() }));
jest.mock('../../api/queryClient', () => ({
  ajustarStockEnCache: jest.fn(),
  invalidarInventario: jest.fn(),
}));
jest.mock('../../api/errors', () => ({ mensajeDeError: jest.fn(() => 'fallo temporal') }));
jest.mock('../../store/session', () => ({
  useSession: { getState: jest.fn() },
}));
jest.mock('../../store/offlineSync', () => ({
  useOfflineSync: {
    getState: () => ({
      setConnected: jest.fn(),
      setError: jest.fn(),
      setSummary: jest.fn(),
      setSyncing: jest.fn(),
      setWarnings: jest.fn(),
      isConnected: true,
    }),
  },
}));
jest.mock('../sqlite', () => ({
  claimPendingOutbox: jest.fn(),
  finishOutboxBatch: jest.fn(),
  getDueOutboxCount: jest.fn(),
  getNextOutboxAttempt: jest.fn(),
  getOutboxSummary: jest.fn(),
  retryOutbox: jest.fn(),
}));

const owner = { businessId: 'business-1', userId: 'user-1' };
const movement = {
  id: 'movement-1',
  productId: 'product-1',
  type: 'SALIDA',
  quantity: 2,
  createdAt: '2026-11-30T12:00:00.000Z',
};

beforeEach(() => {
  jest.clearAllMocks();
  NetInfo.fetch.mockResolvedValue({ isConnected: true, isInternetReachable: true });
  useSession.getState.mockReturnValue({ user: { id: owner.userId, business: { id: owner.businessId } } });
  claimPendingOutbox.mockResolvedValue([]);
  getOutboxSummary.mockResolvedValue({ pending: 0, syncing: 0, failed: 0, failedItems: [] });
  getDueOutboxCount.mockResolvedValue(0);
  getNextOutboxAttempt.mockResolvedValue(null);
});

test('sincroniza movimientos y marca como completados los UUID aceptados', async () => {
  claimPendingOutbox
    .mockResolvedValueOnce([{ movement_id: movement.id, movement, attempts: 0 }])
    .mockResolvedValueOnce([]);
  saveBatch.mockResolvedValue({ accepted: [movement.id], rejected: [], warnings: [] });

  const result = await syncOutbox(owner);

  expect(saveBatch).toHaveBeenCalledWith([movement]);
  expect(finishOutboxBatch).toHaveBeenCalledWith(owner, [movement.id], []);
  expect(result.accepted).toEqual([movement.id]);
});

test('mantiene pendientes los movimientos ante un fallo transitorio', async () => {
  claimPendingOutbox.mockResolvedValueOnce([{ movement_id: movement.id, movement, attempts: 0 }]);
  saveBatch.mockRejectedValue(new Error('offline'));

  await syncOutbox(owner);

  expect(retryOutbox).toHaveBeenCalledWith(
    owner,
    [{ movement_id: movement.id, movement, attempts: 0 }],
    'fallo temporal',
    retryDelayMs,
  );
  expect(finishOutboxBatch).not.toHaveBeenCalled();
});

test('marca como fallido un movimiento rechazado y revierte su stock optimista', async () => {
  const rejection = { id: movement.id, code: 'PRODUCT_ARCHIVED', detail: 'Producto archivado.' };
  claimPendingOutbox.mockResolvedValueOnce([{ movement_id: movement.id, movement, attempts: 0 }]);
  saveBatch.mockResolvedValue({ accepted: [], rejected: [rejection], warnings: [] });

  const result = await syncOutbox(owner);

  expect(finishOutboxBatch).toHaveBeenCalledWith(owner, [], [rejection]);
  expect(ajustarStockEnCache).toHaveBeenCalledWith([movement], 1);
  expect(result.rejected).toEqual([rejection]);
});

test('usa espera exponencial con un máximo para los reintentos', () => {
  expect(retryDelayMs(0)).toBe(30_000);
  expect(retryDelayMs(2)).toBe(120_000);
  expect(retryDelayMs(10)).toBe(30 * 60_000);
});

test('no sincroniza si la sesión activa no es dueña de la outbox', async () => {
  useSession.getState.mockReturnValue({ user: { id: 'different-user', business: { id: 'other-business' } } });

  const result = await syncOutbox(owner);

  expect(claimPendingOutbox).not.toHaveBeenCalled();
  expect(saveBatch).not.toHaveBeenCalled();
  expect(result.offline).toBe(true);
});
