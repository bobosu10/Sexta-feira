import { create } from "zustand";
import type { HubExpandViewport, HubTabId } from "@/lib/tauriBridge";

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
  restingTargetBounds: HubMorphOrigin;
  targetViewport: HubExpandViewport | null;
  skipNextReturnBanner: boolean;
  setOriginBounds: (bounds: HubMorphOrigin) => void;
  setRestingTargetBounds: (bounds: HubMorphOrigin) => void;
  setHubClosing: (closing: boolean) => void;
  setSkipNextReturnBanner: (skip: boolean) => void;
  openHubOverlay: (tab?: HubTabId, viewport?: HubExpandViewport) => void;
  closeHubOverlay: () => void;
}

export const useHubOverlayStore = create<HubOverlayStoreState>((set) => ({
  isHubOpen: false,
  isHubClosing: false,
  activeHubTab: "inicio",
  originBounds: DEFAULT_ISLAND_NOTCH_ORIGIN,
  restingTargetBounds: DEFAULT_ISLAND_NOTCH_ORIGIN,
  targetViewport: null,
  skipNextReturnBanner: false,
  setOriginBounds: (bounds) => set({ originBounds: bounds }),
  setRestingTargetBounds: (bounds) => set({ restingTargetBounds: bounds }),
  setHubClosing: (closing) => set({ isHubClosing: closing }),
  setSkipNextReturnBanner: (skip) => set({ skipNextReturnBanner: skip }),
  openHubOverlay: (tab = "inicio", viewport) =>
    set({
      isHubOpen: true,
      isHubClosing: false,
      activeHubTab: tab,
      targetViewport: viewport ?? null,
    }),
  closeHubOverlay: () =>
    set({
      isHubOpen: false,
      isHubClosing: false,
      targetViewport: null,
      originBounds: DEFAULT_ISLAND_NOTCH_ORIGIN,
    }),
}));
