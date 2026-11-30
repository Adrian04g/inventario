// src/api/movements.js
import { api } from './client';

export const saveBatch = (movements) => api.post('/movements/batch/', { movements }).then((r) => r.data);
export const undoMovements = (ids) => api.post('/movements/undo/', { ids }).then((r) => r.data);