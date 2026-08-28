import type { Room } from "@/lib/types";

import type { AppStore } from "../app-store";

export const selectRooms = (state: AppStore) => state.rooms;

/** See `selectors/staff.ts` for why the derived list is cached. */
const activeRoomsCache = new WeakMap<Room[], Room[]>();

/** Rooms eligible for scheduling — business-rules §1 excludes suspended. */
export const selectActiveRooms = (state: AppStore): Room[] => {
  const cached = activeRoomsCache.get(state.rooms);
  if (cached) return cached;

  const rooms = state.rooms.filter((item) => item.status === "active");
  activeRoomsCache.set(state.rooms, rooms);
  return rooms;
};

export const selectRoomById =
  (id: string) =>
  (state: AppStore): Room | undefined =>
    state.rooms.find((item) => item.id === id);
