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