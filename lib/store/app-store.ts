import { create, type StateCreator } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { createCoursesSlice, type CoursesSlice } from "./courses-slice";
import {
  createEnrollmentsSlice,
  type EnrollmentsSlice,
} from "./enrollments-slice";
import { idbStorage } from "./idb-storage";
import { createRoomsSlice, type RoomsSlice } from "./rooms-slice";
import { createSessionsSlice, type SessionsSlice } from "./sessions-slice";
import { createStaffSlice, type StaffSlice } from "./staff-slice";
import { createStudentsSlice, type StudentsSlice } from "./students-slice";

type MaintenanceSlice = {
  /** False until IndexedDB has been read back into the store. */
  hydrated: boolean;
  /**
   * Empties every persisted collection in a single write. No domain gate runs
   * here on purpose: this is the user deliberately discarding the whole
   * dataset, not an edit that has to stay consistent with what it removes.
   */
  resetAllData: () => void;
};

export type AppStore = StaffSlice &
  RoomsSlice &
  StudentsSlice &
  CoursesSlice &
  SessionsSlice &
  EnrollmentsSlice &
  MaintenanceSlice;

export const STORE_NAME = "sasuco-class-management";

const EMPTY_PERSISTED_STATE = {
  staff: [],
  rooms: [],
  students: [],
  courses: [],
  sessions: [],
  enrollments: [],
};

/**
 * The whole store without persistence. Exported so a test can build an
 * isolated instance (`create<AppStore>()(createAppStoreState)`) instead of
 * sharing the persisted singleton.
 */
export const createAppStoreState: StateCreator<AppStore, [], [], AppStore> = (set, get, api) => ({
  ...createStaffSlice(set, get, api),
  ...createRoomsSlice(set, get, api),
  ...createStudentsSlice(set, get, api),
  ...createCoursesSlice(set, get, api),
  ...createSessionsSlice(set, get, api),
  ...createEnrollmentsSlice(set, get, api),
  hydrated: false,
  resetAllData: () => set(() => ({ ...EMPTY_PERSISTED_STATE })),
});

export const useAppStore = create<AppStore>()(
  persist(
    (...args) => createAppStoreState(...args),
    {
      name: STORE_NAME,
      version: 2,
      storage: createJSONStorage(() => idbStorage),
      // Only persist data, never transient UI flags.
      partialize: (state) => ({
        staff: state.staff,
        rooms: state.rooms,
        students: state.students,
        courses: state.courses,
        sessions: state.sessions,
        enrollments: state.enrollments,
      }),
      /**
       * Version 1 held scaffold data (classes, enrollments keyed by classId)
       * whose shape has no meaningful mapping onto the current entities, so it
       * is dropped rather than migrated.
       */
      migrate: (persisted, from) => {
        if (from < 2) return EMPTY_PERSISTED_STATE;
        return persisted as typeof EMPTY_PERSISTED_STATE;
      },
      /**
       * Rehydration is triggered manually from a client effect instead of at
       * module load. The server renders with an empty store, so the first
       * client render must match it exactly — filling the store earlier would
       * cause a hydration mismatch.
       */
      skipHydration: true,
      onRehydrateStorage: () => () => {
        useAppStore.setState({ hydrated: true });
      },
    }
  )
);
