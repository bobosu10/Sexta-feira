import { create } from "zustand";
import {
  DEFAULT_MASCOT_APPEARANCE,
  loadMascotAppearance,
  sanitizeMascotAppearance,
  saveMascotAppearance,
  type MascotAppearance,
  type MascotSlot,
} from "@/lib/mascotCustomization";
import { broadcastSettings } from "@/lib/tauriBridge";

interface MascotCustomizationStore {
  appearance: MascotAppearance;
  hydrated: boolean;
  hydrate: () => Promise<MascotAppearance>;
  setAppearance: (next: MascotAppearance) => Promise<void>;
  toggleSlotItem: (
    slot: MascotSlot,
    value: MascotAppearance[MascotSlot]
  ) => Promise<MascotAppearance>;
  resetAppearance: () => Promise<void>;
}

export const useMascotCustomizationStore = create<MascotCustomizationStore>((set, get) => ({
  appearance: { ...DEFAULT_MASCOT_APPEARANCE },
  hydrated: false,

  hydrate: async () => {
    const loaded = await loadMascotAppearance();
    set({ appearance: loaded, hydrated: true });
    return loaded;
  },

  setAppearance: async (next) => {
    const clean = sanitizeMascotAppearance(next);
    set({ appearance: clean, hydrated: true });
    await saveMascotAppearance(clean);
    await broadcastSettings({ mascotAppearanceUpdated: true });
  },

  toggleSlotItem: async (slot, value) => {
    const current = get().appearance;
    const nextValue = current[slot] === value ? "none" : value;
    const next: MascotAppearance = sanitizeMascotAppearance({
      ...current,
      [slot]: nextValue,
    });
    set({ appearance: next, hydrated: true });
    await saveMascotAppearance(next);
    await broadcastSettings({ mascotAppearanceUpdated: true });
    return next;
  },

  resetAppearance: async () => {
    const reset = { ...DEFAULT_MASCOT_APPEARANCE };
    set({ appearance: reset, hydrated: true });
    await saveMascotAppearance(reset);
    await broadcastSettings({ mascotAppearanceUpdated: true });
  },
}));
