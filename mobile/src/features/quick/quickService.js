// src/features/quick/quickService.js
import * as Crypto from 'expo-crypto';
import { saveBatch } from '../../api/movements';

// Un reintento IDÉNTICO reutiliza los mismos UUID: si el servidor sí recibió el lote pero
// la respuesta se perdió, el segundo envío no duplica nada (RN-07, RNF-12).
// En el Paso 7 esto lo reemplaza el outbox de SQLite.
let ultimoIntento = null;   // { firma, movements }

function armarMovimientos(lines) {
  const firma = JSON.stringify(['SALIDA', lines.map((l) => [l.product.id, l.quantity])]);
  if (ultimoIntento?.firma === firma) return ultimoIntento.movements;
  const createdAt = new Date().toISOString();
  const movements = lines.map((l) => ({
    id: Crypto.randomUUID(), productId: l.product.id, type: 'SALIDA', quantity: l.quantity, createdAt,
  }));
  ultimoIntento = { firma, movements };
  return movements;
}

export async function saveQuick({ lines }) {
  const movements = armarMovimientos(lines);
  const result = await saveBatch(movements);   // { accepted, rejected, warnings }
  ultimoIntento = null;
  return { movements, ...result };
}