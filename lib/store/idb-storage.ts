import { del, get, set } from "idb-keyval";
import type { StateStorage } from "zustand/middleware";

/**
 * Zustand persist adapter backed by IndexedDB.
 *
 * The app has no backend, so IndexedDB is the database. It is preferred over
 * localStorage because it is asynchronous (never blocks the main thread) and
 * is not capped at ~5 MB.
 */
export const idbStorage: StateStorage = {
  getItem: async (name) => (await get<string>(name)) ?? null,
  setItem: async (name, value) => {
    await set(name, value);
  },
  removeItem: async (name) => {
    await del(name);
  },
};
