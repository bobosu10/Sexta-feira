import { create } from "zustand";
import {
  broadcastWhatsAppChanged,
  installGowaGateway,
  startGowaGateway,
} from "@/lib/tauriBridge";
import {
  checkGowaStatus,
  enrichGowaChatsWithPreviews,
  fetchGowaChatMessages,
  fetchGowaChats,
  fetchGowaContacts,
  loadWhatsAppReadMap,
  markGowaChatAsRead,
  markWhatsAppReadLocally,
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
  reachable: false,
  connected: false,
  connectedAs: null,
  deviceId: null,
  detail: "Gateway GOWA não conectado.",
};

let feedbackAutoHideTimer: number | null = null;

function scheduleFeedbackClear(clearFn: () => void, delayMs = 4200): void {
  if (typeof window === "undefined") return;
  if (feedbackAutoHideTimer !== null) {
    window.clearTimeout(feedbackAutoHideTimer);
  }
  feedbackAutoHideTimer = window.setTimeout(() => {
    feedbackAutoHideTimer = null;
    clearFn();
  }, delayMs);
}

function resolveGowaConfig(
  cfg: WhatsAppConfig,
  deviceIdHint?: string | null
): WhatsAppConfig {
  const effectiveDeviceId = cfg.gowaDeviceId.trim() || deviceIdHint?.trim() || "";
  if (effectiveDeviceId === cfg.gowaDeviceId) return cfg;
  return { ...cfg, gowaDeviceId: effectiveDeviceId };
}

function extractPortFromUrl(rawUrl: string): number {
  try {
    const u = new URL(rawUrl);
    if (u.port) {
      const n = Number.parseInt(u.port, 10);
      if (Number.isFinite(n) && n > 0 && n <= 65535) return n;
    }
    return u.protocol === "https:" ? 443 : 3000;
  } catch {
    return 3000;
  }
}

interface WhatsAppStoreState {
  contacts: WhatsAppContact[];
  remoteContacts: GowaContactItem[];
  chats: GowaChatThread[];
  messages: WhatsAppMessage[];
  activeThreadMessages: GowaThreadMessage[];
  loadingThread: boolean;
  config: WhatsAppConfig;
  gowaStatus: GowaStatusInfo;
  gowaNeedsSetup: boolean;
  qrData: GowaQrResult | null;
  loading: boolean;
  syncingGowa: boolean;
  loadingQr: boolean;
  sending: boolean;
  feedback: string | null;
  errorMessage: string | null;
  hydrate: () => Promise<void>;
  connectGowa: () => Promise<void>;
  installAndConnectGowa: () => Promise<void>;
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
  gowaNeedsSetup: false,
  qrData: null,
  loading: false,
  syncingGowa: false,
  loadingQr: false,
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

  connectGowa: async () => {
    const cfg = get().config;
    set({ syncingGowa: true });

    try {
      let status = await checkGowaStatus(cfg);

      // Se GOWA ainda não está rodando localmente, tenta iniciar automaticamente o binário local via Rust
      if (!status.reachable) {
        const port = extractPortFromUrl(cfg.gowaUrl);
        const startRes = await startGowaGateway(cfg.gowaBinaryPath, port);
        if (startRes.started) {
          status = await checkGowaStatus(cfg);
        } else {
          set({
            gowaStatus: status,
            gowaNeedsSetup: true,
            syncingGowa: false,
            feedback: null,
            errorMessage: `${status.detail} ${startRes.message}`,
          });
          return;
        }
      }

      if (status.connected) {
        await get().syncGowa(false);
        return;
      }

      if (status.reachable) {
        // Servidor GOWA respondendo, mas conta WhatsApp ainda não pareada -> gera QR Code automaticamente
        const effectiveCfg = resolveGowaConfig(cfg, status.deviceId);
        try {
          const qr = await requestGowaQrLogin(effectiveCfg);
          if (qr.deviceId && !cfg.gowaDeviceId.trim()) {
            void saveWhatsAppConfig({ gowaDeviceId: qr.deviceId }).catch(() => {});
          }
          set((s) => ({
            config:
              qr.deviceId && !cfg.gowaDeviceId.trim()
                ? { ...s.config, gowaDeviceId: qr.deviceId }
                : s.config,
            gowaStatus: status,
            gowaNeedsSetup: false,
            qrData: qr,
            syncingGowa: false,
            errorMessage: null,
            feedback: qr.qrLink
              ? "GOWA ativo! Escaneie o QR Code abaixo no WhatsApp do seu celular."
              : "GOWA ativo, mas não retornou QR Code. Verifique os logs do GOWA.",
          }));
        } catch (qrErr) {
          set({
            gowaStatus: status,
            gowaNeedsSetup: false,
            syncingGowa: false,
            feedback: null,
            errorMessage:
              qrErr instanceof Error
                ? qrErr.message
                : "GOWA ativo, mas falhou ao gerar QR Code de pareamento.",
          });
        }
        return;
      }

      set({
        gowaStatus: status,
        gowaNeedsSetup: true,
        syncingGowa: false,
        feedback: null,
        errorMessage: status.detail,
      });
    } catch (err) {
      set({
        gowaNeedsSetup: true,
        syncingGowa: false,
        feedback: null,
        errorMessage:
          err instanceof Error
            ? err.message
            : "Não foi possível conectar ao gateway GOWA local.",
      });
    }
  },

  installAndConnectGowa: async () => {
    set({
      syncingGowa: true,
      errorMessage: null,
      feedback: "Baixando e instalando GOWA oficial do GitHub (pode levar alguns segundos)...",
    });
    try {
      const res = await installGowaGateway();
      if (!res.installed) {
        set({
          syncingGowa: false,
          gowaNeedsSetup: true,
          feedback: null,
          errorMessage: res.message,
        });
        return;
      }
      set({ feedback: `${res.message} Iniciando gateway e gerando QR Code...` });
      await get().connectGowa();
    } catch (err) {
      set({
        syncingGowa: false,
        gowaNeedsSetup: true,
        feedback: null,
        errorMessage:
          err instanceof Error ? err.message : "Não foi possível instalar o GOWA automaticamente.",
      });
    }
  },

  syncGowa: async (silent = true) => {
    const cfg = get().config;
    if (!silent) set({ syncingGowa: true });
    try {
      const status = await checkGowaStatus(cfg);
      if (!status.connected) {
        set({
          gowaStatus: status,
          gowaNeedsSetup: !status.reachable,
          syncingGowa: false,
          ...(!silent ? { feedback: null, errorMessage: status.detail } : {}),
        });
        return;
      }

      const effectiveCfg = resolveGowaConfig(cfg, status.deviceId);
      if (status.deviceId && !cfg.gowaDeviceId.trim()) {
        void saveWhatsAppConfig({ gowaDeviceId: status.deviceId }).catch(() => {});
      }

      const [rawChats, remoteContacts] = await Promise.all([
        fetchGowaChats(effectiveCfg, 40).catch(() => get().chats),
        fetchGowaContacts(effectiveCfg).catch(() => get().remoteContacts),
      ]);

      // Hidrata prévia das mensagens e contagem de não lidas nas conversas recentes (GOWA v10)
      const chats = await enrichGowaChatsWithPreviews(
        effectiveCfg,
        rawChats,
        loadWhatsAppReadMap(),
        15
      );

      // Ordena não lidas primeiro, depois mais recentes
      const sortedChats = [...chats].sort((a, b) => {
        if ((a.unreadCount > 0) !== (b.unreadCount > 0)) {
          return a.unreadCount > 0 ? -1 : 1;
        }
        return (b.lastMessageAt || "").localeCompare(a.lastMessageAt || "");
      });

      const wasDisconnected = !get().gowaStatus.connected;

      set((s) => ({
        config:
          status.deviceId && !cfg.gowaDeviceId.trim()
            ? { ...s.config, gowaDeviceId: status.deviceId }
            : s.config,
        gowaStatus: status,
        gowaNeedsSetup: false,
        chats: sortedChats,
        remoteContacts,
        qrData: null,
        syncingGowa: false,
        ...(!silent || wasDisconnected
          ? {
              errorMessage: null,
              feedback: `Conectado como ${status.connectedAs} (${sortedChats.length} conversas sincronizadas).`,
            }
          : {}),
      }));
    } catch (err) {
      set({
        syncingGowa: false,
        ...(!silent
          ? {
              feedback: null,
              errorMessage:
                err instanceof Error ? err.message : "Erro ao sincronizar com o gateway GOWA.",
            }
          : {}),
      });
    }
  },

  requestQrLogin: async () => {
    const cfg = get().config;
    set({ loadingQr: true });
    try {
      let status = await checkGowaStatus(cfg);

      // Se GOWA ainda não estiver rodando, tenta iniciar localmente antes de pedir o QR Code
      if (!status.reachable) {
        const port = extractPortFromUrl(cfg.gowaUrl);
        const startRes = await startGowaGateway(cfg.gowaBinaryPath, port);
        if (startRes.started) {
          status = await checkGowaStatus(cfg);
        } else {
          set({
            gowaStatus: status,
            gowaNeedsSetup: true,
            loadingQr: false,
            feedback: null,
            errorMessage: `${status.detail} ${startRes.message}`,
          });
          return;
        }
      }

      if (status.connected) {
        set({ loadingQr: false });
        await get().syncGowa(false);
        return;
      }

      const effectiveCfg = resolveGowaConfig(cfg, status.deviceId);
      const qr = await requestGowaQrLogin(effectiveCfg);
      if (qr.deviceId && !cfg.gowaDeviceId.trim()) {
        void saveWhatsAppConfig({ gowaDeviceId: qr.deviceId }).catch(() => {});
      }
      set((s) => ({
        config:
          qr.deviceId && !cfg.gowaDeviceId.trim()
            ? { ...s.config, gowaDeviceId: qr.deviceId }
            : s.config,
        gowaStatus: status,
        gowaNeedsSetup: false,
        qrData: qr,
        loadingQr: false,
        errorMessage: null,
        feedback: qr.qrLink
          ? "QR Code gerado! Escaneie com o WhatsApp do seu celular."
          : "GOWA respondeu sem imagem de QR Code. Tente atualizar o QR.",
      }));
    } catch (err) {
      set({
        loadingQr: false,
        gowaNeedsSetup: true,
        feedback: null,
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
        const effectiveCfg = resolveGowaConfig(config, gowaStatus.deviceId);
        const remoteMsgs = await fetchGowaChatMessages(effectiveCfg, jid, 15);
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
    markWhatsAppReadLocally(chatJid, Date.now());
    // Atualiza otimisticamente o badge na UI
    set((s) => ({
      chats: s.chats.map((c) => (c.jid === chatJid ? { ...c, unreadCount: 0 } : c)),
    }));
    if (gowaStatus.connected && chatJid) {
      try {
        const effectiveCfg = resolveGowaConfig(config, gowaStatus.deviceId);
        await markGowaChatAsRead(effectiveCfg, chatJid);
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
      const { config, gowaStatus } = get();
      const res = await sendWhatsAppMessage({
        recipient,
        recipientJid: options?.recipientJid,
        recipientName: options?.recipientName,
        message,
        modeOverride: options?.modeOverride,
        configOverride: resolveGowaConfig(config, gowaStatus.deviceId),
      });

      const nowIso = new Date().toISOString();
      if (options?.recipientJid) {
        markWhatsAppReadLocally(options.recipientJid, Date.now());
      }

      // Atualiza a conversa aberta e a prévia na lista otimisticamente
      set((s) => ({
        chats: options?.recipientJid
          ? s.chats.map((c) =>
              c.jid === options.recipientJid
                ? {
                    ...c,
                    lastMessage: `Você: ${message.trim()}`,
                    lastMessageAt: nowIso,
                    unreadCount: 0,
                  }
                : c
            )
          : s.chats,
        activeThreadMessages: [
          ...s.activeThreadMessages,
          {
            id: res.message?.id ?? `local_${Date.now()}`,
            fromMe: true,
            senderName: "Você",
            body: message.trim(),
            timestamp: nowIso,
          },
        ],
      }));

      await get().hydrate();
      set({ sending: false, feedback: res.summary });
      scheduleFeedbackClear(() => {
        if (get().feedback === res.summary) {
          set({ feedback: null });
        }
      });
      return res;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Não foi possível enviar a mensagem.";
      set({ sending: false, errorMessage: msg });
      throw err;
    }
  },

  clearFeedback: () => set({ feedback: null, errorMessage: null }),
}));
