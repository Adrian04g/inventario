// src/api/tokens.js  (los tokens van a Keychain/Keystore, nunca a AsyncStorage)
import * as SecureStore from 'expo-secure-store';

const K = { access: 'access_token', refresh: 'refresh_token', user: 'user_json' };
let cache = { access: null, refresh: null };   // en memoria: evita una lectura async por petición

export async function loadTokens() {
  cache = {
    access: await SecureStore.getItemAsync(K.access),
    refresh: await SecureStore.getItemAsync(K.refresh),
  };
  return cache;
}
export const getAccessToken = () => cache.access;
export const getRefreshToken = () => cache.refresh;

export async function saveTokens({ access, refresh }) {
  cache = { access, refresh };
  await SecureStore.setItemAsync(K.access, access);
  await SecureStore.setItemAsync(K.refresh, refresh);
}

export async function saveUser(user) {   // el usuario es pequeño: cabe en SecureStore
  await SecureStore.setItemAsync(K.user, JSON.stringify(user));
}
export async function loadUser() {
  const raw = await SecureStore.getItemAsync(K.user);
  return raw ? JSON.parse(raw) : null;
}

export async function clearAuth() {
  cache = { access: null, refresh: null };
  await Promise.all(Object.values(K).map((k) => SecureStore.deleteItemAsync(k)));
}