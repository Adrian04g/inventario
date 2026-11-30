import { expect, jest, test } from '@jest/globals';
import { saveBatch } from '../../../api/movements';
import { saveQuick } from '../quickService';

jest.mock('expo-crypto', () => ({ randomUUID: jest.fn(() => '00000000-0000-4000-8000-000000000001') }));
jest.mock('../../../api/movements', () => ({ saveBatch: jest.fn() }));

test('registra las unidades de venta como salidas de inventario', async () => {
  saveBatch.mockResolvedValue({ accepted: [], rejected: [], warnings: [] });

  await saveQuick({
    lines: [{ product: { id: 'product-1' }, quantity: 3 }],
  });

  expect(saveBatch).toHaveBeenCalledWith([
    expect.objectContaining({
      productId: 'product-1',
      type: 'SALIDA',
      quantity: 3,
    }),
  ]);
});
