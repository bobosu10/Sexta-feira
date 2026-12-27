import { create } from "zustand";
import {
  listEmailAccounts,
  listEmailMessages,
  type EmailAccount,
  type EmailMessage,
} from "@/lib/email/emailDb";
import {
  disconnectEmailAccount,
  setEmailMessageReadState,
  syncEmailAccount,
  toggleEmailMessageImportant,
} from "@/lib/email/emailService";

interface EmailStoreState {
  accounts: EmailAccount[];
  messages: EmailMessage[];
  loading: boolean;
  syncing: boolean;
  error: string | null;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  syncActiveAccount: () => Promise<number>;
  markRead: (message: EmailMessage, isRead: boolean) => Promise<void>;
  toggleImportant: (message: EmailMessage) => Promise<void>;
  removeAccount: (accountId: string) => Promise<void>;
  clearError: () => void;
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === "string" && err.trim()) return err.trim();
  if (err instanceof Error && err.message.trim()) return err.message.trim();
  return fallback;
}

export const useEmailStore = create<EmailStoreState>((set, get) => ({
  accounts: [],
  messages: [],
  loading: false,
  syncing: false,
  error: null,
  hydrated: false,

  hydrate: async () => {
    set({ loading: true });
    try {
      const accounts = await listEmailAccounts();
      const activeId = accounts[0]?.id;
      const messages = activeId ? await listEmailMessages(activeId, 80) : [];
      set({ accounts, messages, loading: false, hydrated: true, error: null });
    } catch (err) {
      set({
        loading: false,
        hydrated: true,
        error: extractErrorMessage(err, "Erro ao carregar caixa de e-mail."),
      });
    }
  },

  syncActiveAccount: async () => {
    const active = get().accounts[0];
    if (!active) return 0;
    set({ syncing: true, error: null });
    try {
      const messages = await syncEmailAccount(active, 25);
      const accounts = await listEmailAccounts();
      set({ accounts, messages, syncing: false, error: null });
      return messages.length;
    } catch (err) {
      set({
        syncing: false,
        error: extractErrorMessage(err, "Falha ao sincronizar e-mails."),
      });
      throw err;
    }
  },

  markRead: async (message, isRead) => {
    const active = get().accounts.find((a) => a.id === message.accountId) ?? get().accounts[0] ?? null;
    set((s) => ({
      messages: s.messages.map((m) => (m.id === message.id ? { ...m, isRead } : m)),
    }));
    await setEmailMessageReadState(active, message, isRead);
  },

  toggleImportant: async (message) => {
    const nextImportant = !message.isImportant;
    set((s) => ({
      messages: s.messages.map((m) =>
        m.id === message.id ? { ...m, isImportant: nextImportant } : m
      ),
    }));
    await toggleEmailMessageImportant(message, nextImportant);
  },

  removeAccount: async (accountId) => {
    await disconnectEmailAccount(accountId);
    const accounts = await listEmailAccounts();
    const nextId = accounts[0]?.id;
    const messages = nextId ? await listEmailMessages(nextId, 80) : [];
    set({ accounts, messages, error: null });
  },

  clearError: () => set({ error: null }),
}));
