import { create } from 'zustand';
import { DEFAULT_UNIT, isUnitId, type UnitId } from './units';
import { keyOf } from '../cutting-room/storage/storage-keys';

const STORAGE_KEY = 'display-unit';

function loadUnit(): UnitId {
  try {
    const raw = localStorage.getItem(keyOf(STORAGE_KEY));
    return isUnitId(raw) ? raw : DEFAULT_UNIT;
  } catch {
    return DEFAULT_UNIT;
  }
}

function saveUnit(unit: UnitId): void {
  try {
    localStorage.setItem(keyOf(STORAGE_KEY), unit);
  } catch {
  }
}

type UnitStore = {
  unit: UnitId;
  setUnit: (unit: UnitId) => void;
  reset: () => void;
};

export const useUnitStore = create<UnitStore>((set) => ({
  unit: loadUnit(),
  setUnit: (unit) => {
    if (!isUnitId(unit)) return;
    saveUnit(unit);
    set({ unit });
  },
  reset: () => {
    saveUnit(DEFAULT_UNIT);
    set({ unit: DEFAULT_UNIT });
  },
}));

export function currentUnit(): UnitId {
  return useUnitStore.getState().unit;
}

export function useDisplayUnit(): UnitId {
  return useUnitStore((state) => state.unit);
}
