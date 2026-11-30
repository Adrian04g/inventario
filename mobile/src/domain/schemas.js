// src/domain/schemas.js
import { z } from 'zod';

const email = z.string().trim().min(1, 'Escribe tu correo').email('Revisa que el correo esté bien escrito');

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Escribe tu contraseña'),
});

export const registerSchema = z.object({
  negocio: z.string().trim().min(2, 'Escribe el nombre de tu negocio').max(120),
  nombre: z.string().trim().min(2, 'Escribe tu nombre').max(150),
  email,
  password: z.string().min(8, 'Usa al menos 8 caracteres'),
});

const requiredPrice = z.string()
  .trim()
  .min(1, 'Escribe el precio de venta')
  .refine((value) => Number.isFinite(Number(value)), 'Escribe un precio válido')
  .refine((value) => Number(value) >= 0, 'El precio no puede ser negativo')
  .transform(Number);

const optionalPrice = z.string()
  .trim()
  .refine(
    (value) => value === '' || (Number.isFinite(Number(value)) && Number(value) >= 0),
    'Escribe un costo válido igual o mayor que cero',
  )
  .transform((value) => value === '' ? undefined : Number(value));

const optionalMinimumStock = z.string()
  .trim()
  .refine(
    (value) => value === '' || (Number.isInteger(Number(value)) && Number(value) >= 0),
    'Escribe un número entero igual o mayor que cero',
  )
  .transform((value) => value === '' ? undefined : Number(value));

export const newProductSchema = z.object({
  nombre: z.string().trim().min(1, 'Escribe el nombre del producto').max(150),
  precio_venta: requiredPrice,
  costo_promedio: optionalPrice,
  stock_minimo: optionalMinimumStock,
}).transform((values) => Object.fromEntries(
  Object.entries(values).filter(([, value]) => value !== undefined),
));