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

export type AssistantMode = "no-ai" | "cloud-ai";

export interface MascotStateMeta {
  label: string;
  shortLabel: string;
  hex: string;
  rgb: string;
  rimHex: string;
  hint: string;
}

export const MASCOT_STATE_META: Record<MascotState, MascotStateMeta> = {
  idle: {
    label: "Normal",
    shortLabel: "Pronto",
    hex: "#8B5CF6",
    rgb: "139, 92, 246",
    rimHex: "#C4B5FD",
    hint: "Sexta-Feira pronta para ajudar",
  },
  waving: {
    label: "Acenando",
    shortLabel: "Oi!",
    hex: "#A855F7",
    rgb: "168, 85, 247",
    rimHex: "#E9D5FF",
    hint: "Olá! O que vamos organizar hoje?",
  },
  thinking: {
    label: "Pensando",
    shortLabel: "Pensando",
    hex: "#38BDF8",
    rgb: "56, 189, 248",
    rimHex: "#BAE6FD",
    hint: "Processando sua solicitação...",
  },
  typing: {
    label: "Digitando",
    shortLabel: "Digitando",
    hex: "#6366F1",
    rgb: "99, 102, 241",
    rimHex: "#C7D2FE",
    hint: "Acompanhando o que você escreve...",
  },
  listening: {
    label: "Ouvindo",
    shortLabel: "Ouvindo",
    hex: "#EC4899",
    rgb: "236, 72, 153",
    rimHex: "#FBCFE8",
    hint: "Escutando comando de voz...",
  },
  celebrating: {
    label: "Celebrando",
    shortLabel: "Feito!",
    hex: "#10B981",
    rgb: "16, 185, 129",
    rimHex: "#A7F3D0",
    hint: "Tudo certo! Tarefa concluída.",
  },
  alert: {
    label: "Alerta",
    shortLabel: "Lembrete",
    hex: "#F59E0B",
    rgb: "245, 158, 11",
    rimHex: "#FDE68A",
    hint: "Você tem um lembrete próximo.",
  },
  focus: {
    label: "Foco",
    shortLabel: "Foco",
    hex: "#4C1D95",
    rgb: "76, 29, 149",
    rimHex: "#A78BFA",
    hint: "Modo foco ativo — notificações suaves.",
  },
};

export const MASCOT_STATE_ORDER: MascotState[] = [
  "idle",
  "waving",
  "thinking",
  "typing",
  "listening",
  "celebrating",
  "alert",
  "focus",
];

interface AssistantStore {
  mascotState: MascotState;
  isExpanded: boolean;
  isPinnedOnTop: boolean;
  muted: boolean;
  assistantMode: AssistantMode;
  statusMessage: string | null;
  setMascotState: (state: MascotState, message?: string | null) => void;
  setExpanded: (expanded: boolean) => void;
  toggleExpanded: () => void;
  setPinnedOnTop: (pinned: boolean) => void;
  togglePinnedOnTop: () => void;
  setMuted: (muted: boolean) => void;
  toggleMuted: () => void;
  setAssistantMode: (mode: AssistantMode) => void;
  toggleAssistantMode: () => void;
  setStatusMessage: (message: string | null) => void;
}

export const useAssistantStore = create<AssistantStore>((set) => ({
  mascotState: "waving",
  isExpanded: false,
  isPinnedOnTop: false,
  muted: false,
  assistantMode: "no-ai",
  statusMessage: null,
  setMascotState: (mascotState, message) =>
    set((s) => ({
      mascotState,
      statusMessage: message === undefined ? s.statusMessage : message,
    })),
  setExpanded: (isExpanded) => set({ isExpanded }),
  toggleExpanded: () => set((s) => ({ isExpanded: !s.isExpanded })),
  setPinnedOnTop: (isPinnedOnTop) => set({ isPinnedOnTop }),
  togglePinnedOnTop: () => set((s) => ({ isPinnedOnTop: !s.isPinnedOnTop })),
  setMuted: (muted) => set({ muted }),
  toggleMuted: () => set((s) => ({ muted: !s.muted })),
  setAssistantMode: (assistantMode) => set({ assistantMode }),
  toggleAssistantMode: () =>
    set((s) => ({
      assistantMode: s.assistantMode === "no-ai" ? "cloud-ai" : "no-ai",
    })),
  setStatusMessage: (statusMessage) => set({ statusMessage }),
}));
