import * as SecureStore from 'expo-secure-store';

// Keychains may refuse long values and a session is a few kilobytes, so it is stored in pieces.
const PIECE = 1800;
const safe = (key: string) => key.replace(/[^\w.-]/g, '_');

export const session = {
  async getItem(key: string) {
    const count = Number(await SecureStore.getItemAsync(`${safe(key)}.n`));
    if (!count) return null;
    const pieces = await Promise.all(Array.from({ length: count }, (_, i) => SecureStore.getItemAsync(`${safe(key)}.${i}`)));
    return pieces.some((p) => p === null) ? null : pieces.join('');
  },
  async setItem(key: string, value: string) {
    const before = Number(await SecureStore.getItemAsync(`${safe(key)}.n`));
    const count = Math.ceil(value.length / PIECE);
    for (let i = 0; i < count; i++) await SecureStore.setItemAsync(`${safe(key)}.${i}`, value.slice(i * PIECE, (i + 1) * PIECE));
    await SecureStore.setItemAsync(`${safe(key)}.n`, String(count));
    for (let i = count; i < before; i++) await SecureStore.deleteItemAsync(`${safe(key)}.${i}`);
  },
  async removeItem(key: string) {
    const count = Number(await SecureStore.getItemAsync(`${safe(key)}.n`));
    await SecureStore.deleteItemAsync(`${safe(key)}.n`);
    for (let i = 0; i < count; i++) await SecureStore.deleteItemAsync(`${safe(key)}.${i}`);
  },
};
