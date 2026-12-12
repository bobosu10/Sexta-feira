import { create } from "zustand";
import { broadcastWhatsAppChanged } from "@/lib/tauriBridge";
import {
  DEFAULT_WHATSAPP_CONFIG,
  deleteWhatsAppContact,
  listWhatsAppContacts,
  listWhatsAppMessages,
  loadWhatsAppConfig,
  saveWhatsAppConfig,
  saveWhatsAppContact,
  toggleWhatsAppContactFavorite,
  type WhatsAppConfig,
  type WhatsAppContact,
  type WhatsAppMessage,
  type WhatsAppTransportMode,
} from "@/lib/whatsapp/whatsappDb";
import {
  sendWhatsAppMessage,
  type SendWhatsAppResult,
} from "@/lib/whatsapp/whatsappService";

interface WhatsAppStoreState {
  contacts: WhatsAppContact[];
  messages: WhatsAppMessage[];
  config: WhatsAppConfig;
  loading: boolean;
  sending: boolean;
  feedback: string | null;
  errorMessage: string | null;
  hydrate: () => Promise<void>;
  addContact: (input: {
    name: string;
    phone: string;
    notes?: string;
    favorite?: boolean;
  }) => Promise<WhatsAppContact>;
  toggleFavorite: (id: string, favorite: boolean) => Promise<void>;
  removeContact: (id: string) => Promise<void>;
  updateConfig: (partial: Partial<WhatsAppConfig>) => Promise<void>;
  sendMessage: (
    recipient: string,
    message: string,
    modeOverride?: WhatsAppTransportMode
  ) => Promise<SendWhatsAppResult>;
  clearFeedback: () => void;
}

export const useWhatsAppStore = create<WhatsAppStoreState>((set, get) => ({
  contacts: [],
  messages: [],
  config: { ...DEFAULT_WHATSAPP_CONFIG },
  loading: false,
  sending: false,
  feedback: null,
  errorMessage: null,

  hydrate: async () => {
    set({ loading: true });
    try {
      const [contacts, messages, config] = await Promise.all([
        listWhatsAppContacts(),
        listWhatsAppMessages(40),
        loadWhatsAppConfig(),
      ]);
      set({ contacts, messages, config, loading: false });
    } catch (err) {
      set({
        loading: false,
        errorMessage: err instanceof Error ? err.message : "Erro ao carregar dados do WhatsApp.",
      });
    }
  },

  addContact: async (input) => {
    set({ errorMessage: null, feedback: null });
    const saved = await saveWhatsAppContact(input);
    await broadcastWhatsAppChanged();
    await get().hydrate();
    set({ feedback: `Contato "${saved.name}" salvo.` });
    return saved;
  },

  toggleFavorite: async (id, favorite) => {
    await toggleWhatsAppContactFavorite(id, favorite);
    await broadcastWhatsAppChanged();
    await get().hydrate();
  },

  removeContact: async (id) => {
    await deleteWhatsAppContact(id);
    await broadcastWhatsAppChanged();
    await get().hydrate();
    set({ feedback: "Contato removido." });
  },

  updateConfig: async (partial) => {
    const next = { ...get().config, ...partial };
    set({ config: next, errorMessage: null });
    await saveWhatsAppConfig(partial);
    await broadcastWhatsAppChanged();
    set({ feedback: "Preferências do WhatsApp salvas." });
  },

  sendMessage: async (recipient, message, modeOverride) => {
    set({ sending: true, errorMessage: null, feedback: null });
    try {
      const res = await sendWhatsAppMessage({
        recipient,
        message,
        modeOverride,
        configOverride: get().config,
      });
      await get().hydrate();
      set({ sending: false, feedback: res.summary });
      return res;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Não foi possível enviar a mensagem.";
      set({ sending: false, errorMessage: msg });
      throw err;
    }
  },

  clearFeedback: () => set({ feedback: null, errorMessage: null }),
}));
