import { beforeEach, expect, jest, test } from '@jest/globals';
import NetInfo from '@react-native-community/netinfo';
import { api } from '../client';
import { getCatalogSnapshot, getPendingStockAdjustments } from '../../db/sqlite';
import { fetchQuickProducts } from '../products';

jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { fetch: jest.fn() },
}));
jest.mock('../client', () => ({ api: { get: jest.fn() } }));
jest.mock('../../db/sqlite', () => ({
  getCatalogSnapshot: jest.fn(),
  getPendingStockAdjustments: jest.fn(),
  saveCatalogSnapshot: jest.fn(),
}));

beforeEach(() => {
  jest.clearAllMocks();
});

test('carga del catálogo local y descuenta salidas pendientes sin conexión', async () => {
  NetInfo.fetch.mockResolvedValue({ isConnected: false, isInternetReachable: false });
  getCatalogSnapshot.mockResolvedValue([
    { id: 'product-1', stock_actual: 8 },
  ]);
  getPendingStockAdjustments.mockResolvedValue({ 'product-1': 3 });

  const products = await fetchQuickProducts({ businessId: 'business-1' });

  expect(api.get).not.toHaveBeenCalled();
  expect(products[0].stock_actual).toBe(5);
});

test('sin catálogo local, informa error en vez de presentar una lista vacía', async () => {
  NetInfo.fetch.mockResolvedValue({ isConnected: false, isInternetReachable: false });
  getCatalogSnapshot.mockResolvedValue(null);

  await expect(fetchQuickProducts({ businessId: 'business-1' }))
    .rejects.toThrow(/no hay conexión ni productos guardados/i);
  expect(getPendingStockAdjustments).not.toHaveBeenCalled();
});
