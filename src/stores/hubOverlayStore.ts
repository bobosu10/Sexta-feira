import { create } from "zustand";
import type { HubTabId } from "@/lib/tauriBridge";

export interface HubMorphOrigin {
  width: number;
  height: number;
  radius: number;
}

export const DEFAULT_ISLAND_NOTCH_ORIGIN: HubMorphOrigin = {
  width: 264,
  height: 48,
  radius: 22,
};

interface HubOverlayStoreState {
  isHubOpen: boolean;
  isHubClosing: boolean;
  activeHubTab: HubTabId;
  originBounds: HubMorphOrigin;
  setOriginBounds: (bounds: HubMorphOrigin) => void;
  setHubClosing: (closing: boolean) => void;
  openHubOverlay: (tab?: HubTabId) => void;
  closeHubOverlay: () => void;
}

export const useHubOverlayStore = create<HubOverlayStoreState>((set) => ({
  isHubOpen: false,
  isHubClosing: false,
  activeHubTab: "inicio",
  originBounds: DEFAULT_ISLAND_NOTCH_ORIGIN,
  setOriginBounds: (bounds) => set({ originBounds: bounds }),
  setHubClosing: (closing) => set({ isHubClosing: closing }),
  openHubOverlay: (tab = "inicio") =>
    set({
      isHubOpen: true,
      isHubClosing: false,
      activeHubTab: tab,
    }),
  closeHubOverlay: () =>
    set({
      isHubOpen: false,
      isHubClosing: false,
      originBounds: DEFAULT_ISLAND_NOTCH_ORIGIN,
    }),
}));
