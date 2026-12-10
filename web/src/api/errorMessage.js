export function errorMessage(error) {
  const data = error.response?.data;
  if (!error.response) return 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';
  if (typeof data === 'string') return data;
  if (data?.detail) return data.detail;

  function collect(value) {
    if (typeof value === 'string') return [value];
    if (Array.isArray(value)) return value.flatMap(collect);
    if (value && typeof value === 'object') return Object.values(value).flatMap(collect);
    return [];
  }

  const messages = collect(data);
  return messages.join(' ') || 'No se pudo completar la operación. Revisa los datos e inténtalo de nuevo.';
}
