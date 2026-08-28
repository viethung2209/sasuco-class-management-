import type { StateCreator } from "zustand";

import {
  canChangeRoomCapacity,
  canDeleteRoom,
  checkUniqueCode,
} from "@/lib/domain/constraints";
import { OK, fail, type DomainResult } from "@/lib/domain/result";
import type { RoomFormValues } from "@/lib/schemas/room-schema";
import type { Room } from "@/lib/types";

import type { AppStore } from "./app-store";
import { selectSnapshot } from "./selectors/snapshot";

export type RoomsSlice = {
  rooms: Room[];
  addRoom: (values: RoomFormValues) => DomainResult;
  updateRoom: (id: string, values: RoomFormValues) => DomainResult;
  removeRoom: (id: string) => DomainResult;
};

export const createRoomsSlice: StateCreator<AppStore, [], [], RoomsSlice> = (
  set,
  get
) => ({
  rooms: [],

  addRoom: (values) => {
    const unique = checkUniqueCode(selectSnapshot(get()), "room", values.code);
    if (!unique.ok) return unique;

    const now = new Date().toISOString();
    const record: Room = {
      ...values,
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
    };
    set((state) => ({ rooms: [...state.rooms, record] }));
    return OK;
  },

  updateRoom: (id, values) => {
    if (!get().rooms.some((record) => record.id === id)) {
      return fail({
        code: "room-not-found",
        message: "Không tìm thấy phòng học cần cập nhật.",
      });
    }

    const snapshot = selectSnapshot(get());

    const unique = checkUniqueCode(snapshot, "room", values.code, id);
    if (!unique.ok) return unique;

    // I6 has to hold after the edit too: shrinking a room in use would put a
    // course over the capacity of the room it is scheduled in.
    const capacity = canChangeRoomCapacity(snapshot, id, values.capacity);
    if (!capacity.ok) return capacity;

    const now = new Date().toISOString();
    set((state) => ({
      rooms: state.rooms.map((record) =>
        record.id === id ? { ...record, ...values, updatedAt: now } : record
      ),
    }));
    return OK;
  },

  removeRoom: (id) => {
    const allowed = canDeleteRoom(selectSnapshot(get()), id);
    if (!allowed.ok) return allowed;

    set((state) => ({
      rooms: state.rooms.filter((record) => record.id !== id),
    }));
    return OK;
  },
});
