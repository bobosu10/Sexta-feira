import { create } from "zustand";
import type { HubTabId } from "@/lib/tauriBridge";

interface HubOverlayStoreState {
  isHubOpen: boolean;
  activeHubTab: HubTabId;
  openHubOverlay: (tab?: HubTabId) => void;
  closeHubOverlay: () => void;
}

export const useHubOverlayStore = create<HubOverlayStoreState>((set) => ({
  isHubOpen: false,
  activeHubTab: "inicio",
  openHubOverlay: (tab = "inicio") =>
    set({
      isHubOpen: true,
      activeHubTab: tab,
    }),
  closeHubOverlay: () =>
    set({
      isHubOpen: false,
    }),
}));
