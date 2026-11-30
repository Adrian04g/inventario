// src/domain/__tests__/domain.test.js
import { loginSchema, registerSchema } from '../schemas';
import { mensajeDeError } from '../../api/errors';

test('login rechaza correo mal escrito', () => {
  expect(loginSchema.safeParse({ email: 'rosa', password: 'x' }).success).toBe(false);
  expect(loginSchema.safeParse({ email: 'rosa@correo.com', password: 'x' }).success).toBe(true);
});

test('registro exige contraseña de 8 caracteres', () => {
  const base = { negocio: 'Tienda Rosa', nombre: 'Rosa', email: 'rosa@correo.com' };
  expect(registerSchema.safeParse({ ...base, password: '1234567' }).success).toBe(false);
  expect(registerSchema.safeParse({ ...base, password: '12345678' }).success).toBe(true);
});

test('mensajes de error en lenguaje claro', () => {
  expect(mensajeDeError({})).toMatch(/conexión/);
  expect(mensajeDeError({ response: { status: 401 } }, 'login')).toMatch(/no coinciden/);
  expect(mensajeDeError({ response: { status: 400, data: { email: ['Ya existe una cuenta con este correo.'] } } }))
    .toBe('Ya existe una cuenta con este correo.');
  expect(mensajeDeError({ response: { status: 429 } })).toMatch(/Espera/);
});