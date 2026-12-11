import { create } from "zustand";
import type { AgendaAlertPayload } from "@/lib/agendaUtils";

interface AgendaAlertStore {
  activeAlert: AgendaAlertPayload | null;
  setActiveAlert: (alert: AgendaAlertPayload | null) => void;
  dismissAlert: () => void;
}

export const useAgendaAlertStore = create<AgendaAlertStore>((set) => ({
  activeAlert: null,
  setActiveAlert: (activeAlert) => set({ activeAlert }),
  dismissAlert: () => set({ activeAlert: null }),
}));
