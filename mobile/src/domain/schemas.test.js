import { describe, expect, it } from '@jest/globals';
import { newProductSchema } from './schemas';

describe('newProductSchema', () => {
  it('requires a name and a valid selling price', () => {
    expect(newProductSchema.safeParse({
      nombre: 'Arroz',
      precio_venta: '2500',
      costo_promedio: '',
      stock_minimo: '',
    }).success).toBe(true);

    expect(newProductSchema.safeParse({
      nombre: ' ',
      precio_venta: '',
      costo_promedio: '',
      stock_minimo: '',
    }).success).toBe(false);
  });

  it('converts provided prices and minimum stock to numbers', () => {
    const result = newProductSchema.parse({
      nombre: ' Arroz ',
      precio_venta: '2500.50',
      costo_promedio: '1800',
      stock_minimo: '4',
    });

    expect(result).toEqual({
      nombre: 'Arroz',
      precio_venta: 2500.5,
      costo_promedio: 1800,
      stock_minimo: 4,
    });
  });

  it('omits optional values when their inputs are blank', () => {
    const result = newProductSchema.parse({
      nombre: 'Arroz',
      precio_venta: '2500',
      costo_promedio: ' ',
      stock_minimo: '',
    });

    expect(result).toEqual({ nombre: 'Arroz', precio_venta: 2500 });
  });

  it('rejects negative prices and non-integer minimum stock', () => {
    expect(newProductSchema.safeParse({
      nombre: 'Arroz',
      precio_venta: '-1',
      costo_promedio: '',
      stock_minimo: '1.5',
    }).success).toBe(false);
  });
});
