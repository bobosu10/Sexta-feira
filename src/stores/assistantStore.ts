import { create } from "zustand";

export type MascotState =
  | "idle"
  | "waving"
  | "thinking"
  | "typing"
  | "listening"
  | "celebrating"
  | "alert"
  | "focus";

export const MASCOT_STATE_COLORS: Record<MascotState, string> = {
  idle: "#8B5CF6",
  waving: "#A855F7",
  thinking: "#38BDF8",
  typing: "#6366F1",
  listening: "#EC4899",
  celebrating: "#10B981",
  alert: "#F59E0B",
  focus: "#4C1D95",
};

interface AssistantStore {
  mascotState: MascotState;
  muted: boolean;
  setMascotState: (state: MascotState) => void;
  toggleMuted: () => void;
}

export const useAssistantStore = create<AssistantStore>((set) => ({
  mascotState: "idle",
  muted: false,
  setMascotState: (mascotState) => set({ mascotState }),
  toggleMuted: () => set((s) => ({ muted: !s.muted })),
}));
