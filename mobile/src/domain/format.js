// src/domain/format.js
const cop = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

// DRF envía los decimales como texto ("2500.00"): se convierten solo al mostrarlos
export const formatCOP = (value) => cop.format(Number(value) || 0);