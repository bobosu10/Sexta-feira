import { create } from "zustand";
import { broadcastWhatsAppChanged } from "@/lib/tauriBridge";
import {
  checkGowaStatus,
  fetchGowaChatMessages,
  fetchGowaChats,
  fetchGowaContacts,
  markGowaChatAsRead,
  requestGowaQrLogin,
  type GowaChatThread,
  type GowaContactItem,
  type GowaQrResult,
  type GowaStatusInfo,
  type GowaThreadMessage,
} from "@/lib/whatsapp/gowaClient";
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
  normalizeWhatsAppPhone,
  sendWhatsAppMessage,
  type SendWhatsAppResult,
} from "@/lib/whatsapp/whatsappService";

export const EMPTY_GOWA_STATUS: GowaStatusInfo = {
  connected: false,
  connectedAs: null,
  deviceId: null,
  detail: "Gateway GOWA não conectado.",
};

interface WhatsAppStoreState {
  contacts: WhatsAppContact[];
  remoteContacts: GowaContactItem[];
  chats: GowaChatThread[];
  messages: WhatsAppMessage[];
  activeThreadMessages: GowaThreadMessage[];
  loadingThread: boolean;
  config: WhatsAppConfig;
  gowaStatus: GowaStatusInfo;
  qrData: GowaQrResult | null;
  loading: boolean;
  syncingGowa: boolean;
  sending: boolean;
  feedback: string | null;
  errorMessage: string | null;
  hydrate: () => Promise<void>;
  syncGowa: (silent?: boolean) => Promise<void>;
  requestQrLogin: () => Promise<void>;
  openChatThread: (chat: { jid: string; phone: string }) => Promise<void>;
  markChatRead: (chatJid: string) => Promise<void>;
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
    options?: {
      modeOverride?: WhatsAppTransportMode;
      recipientJid?: string;
      recipientName?: string;
    }
  ) => Promise<SendWhatsAppResult>;
  clearFeedback: () => void;
}

export const useWhatsAppStore = create<WhatsAppStoreState>((set, get) => ({
  contacts: [],
  remoteContacts: [],
  chats: [],
  messages: [],
  activeThreadMessages: [],
  loadingThread: false,
  config: { ...DEFAULT_WHATSAPP_CONFIG },
  gowaStatus: { ...EMPTY_GOWA_STATUS },
  qrData: null,
  loading: false,
  syncingGowa: false,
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

  syncGowa: async (silent = true) => {
    const cfg = get().config;
    if (!silent) set({ syncingGowa: true, errorMessage: null });
    try {
      const status = await checkGowaStatus(cfg);
      if (!status.connected) {
        set({
          gowaStatus: status,
          syncingGowa: false,
        });
        return;
      }

      const [chats, remoteContacts] = await Promise.all([
        fetchGowaChats(cfg, 40).catch(() => get().chats),
        fetchGowaContacts(cfg).catch(() => get().remoteContacts),
      ]);

      // Ordena não lidas primeiro, depois mais recentes
      const sortedChats = [...chats].sort((a, b) => {
        if ((a.unreadCount > 0) !== (b.unreadCount > 0)) {
          return a.unreadCount > 0 ? -1 : 1;
        }
        return (b.lastMessageAt || "").localeCompare(a.lastMessageAt || "");
      });

      set({
        gowaStatus: status,
        chats: sortedChats,
        remoteContacts,
        qrData: null,
        syncingGowa: false,
      });
    } catch (err) {
      set({
        syncingGowa: false,
        ...(!silent
          ? {
              errorMessage:
                err instanceof Error ? err.message : "Erro ao sincronizar com o gateway GOWA.",
            }
          : {}),
      });
    }
  },

  requestQrLogin: async () => {
    set({ syncingGowa: true, errorMessage: null, feedback: null });
    try {
      const qr = await requestGowaQrLogin(get().config);
      set({ qrData: qr, syncingGowa: false });
    } catch (err) {
      set({
        syncingGowa: false,
        errorMessage:
          err instanceof Error ? err.message : "Não foi possível obter QR Code do GOWA.",
      });
    }
  },

  openChatThread: async ({ jid, phone }) => {
    const { config, gowaStatus, messages } = get();
    set({ loadingThread: true });

    // Se a opção "Marcar como lida ao abrir uma conversa" estiver ligada, marca imediatamente
    if (config.markReadOnOpen) {
      void get().markChatRead(jid);
    }

    if (gowaStatus.connected && jid) {
      try {
        const remoteMsgs = await fetchGowaChatMessages(config, jid, 15);
        set({ activeThreadMessages: remoteMsgs, loadingThread: false });
        return;
      } catch {
        // Fallback para mensagens locais abaixo
      }
    }

    const cleanPhone = normalizeWhatsAppPhone(phone);
    const localThread: GowaThreadMessage[] = messages
      .filter((m) => normalizeWhatsAppPhone(m.phone) === cleanPhone)
      .slice(0, 12)
      .reverse()
      .map((m) => ({
        id: m.id,
        fromMe: m.direction === "outgoing",
        senderName: m.direction === "outgoing" ? "Você" : m.contactName,
        body: m.body,
        timestamp: m.createdAt,
      }));

    set({ activeThreadMessages: localThread, loadingThread: false });
  },

  markChatRead: async (chatJid) => {
    const { config, gowaStatus } = get();
    // Atualiza otimisticamente o badge na UI
    set((s) => ({
      chats: s.chats.map((c) => (c.jid === chatJid ? { ...c, unreadCount: 0 } : c)),
    }));
    if (gowaStatus.connected && chatJid) {
      try {
        await markGowaChatAsRead(config, chatJid);
      } catch {
        // Mantém estado local atualizado
      }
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
    set({ feedback: "Configurações do WhatsApp salvas." });
  },

  sendMessage: async (recipient, message, options) => {
    set({ sending: true, errorMessage: null, feedback: null });
    try {
      const res = await sendWhatsAppMessage({
        recipient,
        recipientJid: options?.recipientJid,
        recipientName: options?.recipientName,
        message,
        modeOverride: options?.modeOverride,
        configOverride: get().config,
      });

      // Atualiza a conversa aberta otimisticamente
      set((s) => ({
        activeThreadMessages: [
          ...s.activeThreadMessages,
          {
            id: res.message?.id ?? `local_${Date.now()}`,
            fromMe: true,
            senderName: "Você",
            body: message.trim(),
            timestamp: new Date().toISOString(),
          },
        ],
      }));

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
