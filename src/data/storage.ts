import { create } from 'zustand';

/** False when a browser refuses to store anything, so the app can say so. Always true on phones. */
export const useStorage = create<{ ok: boolean }>(() => ({ ok: true }));
