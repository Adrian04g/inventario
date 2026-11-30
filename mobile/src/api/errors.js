// src/api/errors.js  (lenguaje de tienda, no de sistema)
export function mensajeDeError(error, contexto) {
  if (!error?.response) return 'No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.';
  const { status, data } = error.response;
  if (status === 401 && contexto === 'login') return 'El correo o la contraseña no coinciden.';
  if (status === 429) return 'Demasiados intentos. Espera un minuto e intenta de nuevo.';
  if (status === 400 && data && typeof data === 'object') {
    const primero = Object.values(data).flat()[0];   // primer mensaje que mande DRF
    if (typeof primero === 'string') return primero;
  }
  if (status === 403) return 'No tienes permiso para hacer esto.';
  if (status >= 500) return 'Algo falló en el servidor. Intenta de nuevo en un momento.';
  return 'No se pudo completar la acción. Intenta de nuevo.';
}