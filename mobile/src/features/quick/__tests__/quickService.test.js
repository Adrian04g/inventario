import { beforeEach, expect, jest, test } from '@jest/globals';
import { enqueueMovements, cancelUnsentMovements } from '../../../db/sqlite';
import { refreshOutboxSummary, syncOutbox } from '../../../db/syncService';
import { ajustarStockEnCache } from '../../../api/queryClient';
import { saveQuick, undoQuick } from '../quickService';

jest.mock('expo-crypto', () => ({ randomUUID: jest.fn(() => '00000000-0000-4000-8000-000000000001') }));
jest.mock('../../../db/sqlite', () => ({
  enqueueMovements: jest.fn(),
  cancelUnsentMovements: jest.fn(),
}));
jest.mock('../../../db/syncService', () => ({
  refreshOutboxSummary: jest.fn(() => Promise.resolve()),
  retryOutboxNow: jest.fn(() => Promise.resolve()),
  syncOutbox: jest.fn(() => Promise.resolve()),
}));
jest.mock('../../../api/movements', () => ({ undoMovements: jest.fn() }));
jest.mock('../../../api/queryClient', () => ({ ajustarStockEnCache: jest.fn() }));
jest.mock('../../../api/errors', () => ({ mensajeDeError: jest.fn(() => 'error') }));
jest.mock('../../../store/offlineSync', () => ({
  useOfflineSync: { getState: () => ({ setError: jest.fn() }) },
}));

const owner = { businessId: 'business-1', userId: 'user-1' };

beforeEach(() => {
  jest.clearAllMocks();
});

test('guarda localmente la venta como salida y dispara la sincronización', async () => {
  const result = await saveQuick({
    lines: [{ product: { id: 'product-1' }, quantity: 3 }],
    owner,
  });

  expect(enqueueMovements).toHaveBeenCalledWith([
    expect.objectContaining({
      productId: 'product-1',
      type: 'SALIDA',
      quantity: 3,
    }),
  ], owner);
  expect(refreshOutboxSummary).toHaveBeenCalledWith(owner);
  expect(syncOutbox).toHaveBeenCalledWith(owner);
  expect(ajustarStockEnCache).toHaveBeenCalledWith(result.movements, -1);
  expect(result.movements).toHaveLength(1);
});

test('no escribe movimientos si falta la identidad del negocio', async () => {
  await expect(saveQuick({ lines: [], owner: {} })).rejects.toThrow(/identificar el negocio/i);
  expect(enqueueMovements).not.toHaveBeenCalled();
});

test('deshacer cancela ventas locales y devuelve el inventario a caché', async () => {
  cancelUnsentMovements.mockResolvedValue({
    cancelled: ['movement-1'],
    cancelledMovements: [{ productId: 'product-1', quantity: 2 }],
    syncing: [],
    uncertain: [],
    done: [],
    missing: [],
  });

  const result = await undoQuick(['movement-1'], owner);

  expect(result.undone).toEqual(['movement-1']);
  expect(result.serverUndone).toBe(false);
  expect(ajustarStockEnCache).toHaveBeenCalledWith(
    [{ productId: 'product-1', quantity: 2 }],
    1,
  );
});
