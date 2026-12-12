import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowLeft,
  ArrowUpRight,
  ExternalLink,
  RefreshCw,
  Search,
  Send,
  X,
} from "lucide-react";
import { MascotRenderer } from "@/components/mascot/MascotRenderer";
import {
  formatRelativeChatTime,
  type GowaChatThread,
  type GowaContactItem,
  type GowaStatusInfo,
  type GowaThreadMessage,
} from "@/lib/whatsapp/gowaClient";
import type { WhatsAppConfig, WhatsAppContact } from "@/lib/whatsapp/whatsappDb";
import {
  formatWhatsAppPhoneDisplay,
  normalizeWhatsAppPhone,
} from "@/lib/whatsapp/whatsappService";
import type { MascotState } from "@/stores/assistantStore";

interface SelectedWhatsAppTarget {
  jid: string;
  name: string;
  phone: string;
}

interface IslandWhatsAppViewProps {
  mascotState: MascotState;
  isSpotifyPlaying: boolean;
  config: WhatsAppConfig;
  gowaStatus: GowaStatusInfo;
  chats: GowaChatThread[];
  contacts: WhatsAppContact[];
  remoteContacts: GowaContactItem[];
  activeThreadMessages: GowaThreadMessage[];
  loadingThread: boolean;
  syncingGowa: boolean;
  sending: boolean;
  feedback: string | null;
  errorMessage: string | null;
  onSyncGowa: () => void;
  onOpenThread: (target: { jid: string; phone: string }) => void;
  onSend: (
    recipient: string,
    message: string,
    options?: { recipientJid?: string; recipientName?: string }
  ) => Promise<void>;
  onOpenApp: (target: "desktop" | "web") => void;
  onOpenHubWhatsApp: () => void;
}

const WHATSAPP_ACCENT = {
  hex: "#25D366",
  rimHex: "#BBF7D0",
  rgb: "37, 211, 102",
};

function getInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return "?";
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return clean[0].toUpperCase();
}

export function IslandWhatsAppView({
  mascotState,
  isSpotifyPlaying,
  config,
  gowaStatus,
  chats,
  contacts,
  remoteContacts,
  activeThreadMessages,
  loadingThread,
  syncingGowa,
  sending,
  feedback,
  errorMessage,
  onSyncGowa,
  onOpenThread,
  onSend,
  onOpenApp,
  onOpenHubWhatsApp,
}: IslandWhatsAppViewProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTarget, setSelectedTarget] = useState<SelectedWhatsAppTarget | null>(null);
  const [replyText, setReplyText] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const totalUnread = useMemo(
    () => chats.reduce((sum, c) => sum + Math.max(0, c.unreadCount), 0),
    [chats]
  );

  // Lista unificada e deduplicada de todos os contatos (GOWA chats + GOWA contacts + SQLite) para pesquisa
  const searchableContacts = useMemo(() => {
    const map = new Map<string, SelectedWhatsAppTarget & { unreadCount: number; subtitle: string }>();

    for (const ch of chats) {
      const key = ch.jid || normalizeWhatsAppPhone(ch.phone) || ch.name.toLowerCase();
      map.set(key, {
        jid: ch.jid,
        name: ch.name,
        phone: ch.phone,
        unreadCount: ch.unreadCount,
        subtitle: ch.lastMessage || formatWhatsAppPhoneDisplay(ch.phone),
      });
    }

    for (const rc of remoteContacts) {
      const key = rc.jid || normalizeWhatsAppPhone(rc.phone);
      if (!key || map.has(key)) continue;
      map.set(key, {
        jid: rc.jid,
        name: rc.name,
        phone: rc.phone,
        unreadCount: 0,
        subtitle: formatWhatsAppPhoneDisplay(rc.phone),
      });
    }

    for (const lc of contacts) {
      const cleanPhone = normalizeWhatsAppPhone(lc.phone);
      const jid = cleanPhone ? `${cleanPhone}@s.whatsapp.net` : "";
      const existingByPhone = Array.from(map.values()).find(
        (item) => normalizeWhatsAppPhone(item.phone) === cleanPhone && cleanPhone.length >= 8
      );
      if (existingByPhone) continue;
      map.set(jid || lc.id, {
        jid,
        name: lc.name,
        phone: lc.phone,
        unreadCount: 0,
        subtitle: lc.notes || formatWhatsAppPhoneDisplay(lc.phone),
      });
    }

    return Array.from(map.values());
  }, [chats, remoteContacts, contacts]);

  const filteredContacts = useMemo(() => {
    const norm = (s: string) =>
      s
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim()
        .toLowerCase();

    const q = norm(searchQuery);
    if (!q) return searchableContacts;

    const qDigits = searchQuery.replace(/\D+/g, "");
    return searchableContacts.filter((item) => {
      if (norm(item.name).includes(q)) return true;
      if (qDigits && normalizeWhatsAppPhone(item.phone).includes(qDigits)) return true;
      return false;
    });
  }, [searchableContacts, searchQuery]);

  const typedPhoneCandidate = useMemo(() => {
    const digits = normalizeWhatsAppPhone(searchQuery);
    if (digits.length < 10) return null;
    const alreadyExists = filteredContacts.some(
      (c) => normalizeWhatsAppPhone(c.phone) === digits
    );
    if (alreadyExists) return null;
    return {
      jid: `${digits}@s.whatsapp.net`,
      name: formatWhatsAppPhoneDisplay(digits),
      phone: digits,
    };
  }, [searchQuery, filteredContacts]);

  // Conversas exibidas na lista principal (não lidas primeiro + recentes)
  const displayChats = useMemo(() => {
    if (chats.length > 0) return chats;
    return contacts.map<GowaChatThread>((c) => {
      const clean = normalizeWhatsAppPhone(c.phone);
      return {
        jid: clean ? `${clean}@s.whatsapp.net` : c.id,
        name: c.name,
        phone: c.phone,
        lastMessage: c.notes || formatWhatsAppPhoneDisplay(c.phone),
        lastMessageAt: c.lastMessageAt,
        unreadCount: 0,
        isGroup: false,
      };
    });
  }, [chats, contacts]);

  const handleSelectConversation = (target: SelectedWhatsAppTarget) => {
    setSelectedTarget(target);
    setSearchOpen(false);
    setLocalError(null);
    onOpenThread({ jid: target.jid, phone: target.phone });
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTarget) return;
    setLocalError(null);
    const trimmed = replyText.trim();
    if (!trimmed) {
      setLocalError("Digite uma mensagem para responder.");
      return;
    }

    try {
      await onSend(selectedTarget.phone || selectedTarget.name, trimmed, {
        recipientJid: selectedTarget.jid,
        recipientName: selectedTarget.name,
      });
      setReplyText("");
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Erro ao enviar mensagem.");
    }
  };

  return (
    <motion.div
      key="view-whatsapp"
      data-testid="island-whatsapp-view"
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 4 }}
      transition={{ duration: 0.16 }}
      className="flex items-center gap-3.5 rounded-2xl bg-[#212129] px-4 py-3 text-white"
      style={{
        backgroundImage:
          "radial-gradient(ellipse 85% 120% at 14% 55%, rgba(37, 211, 102, 0.22) 0%, rgba(37, 211, 102, 0.06) 52%, transparent 80%)",
      }}
    >
      {/* Pet da Sexta-Feira à esquerda (exatamente como na referência) */}
      <div className="shrink-0">
        <MascotRenderer
          state={mascotState}
          size={68}
          interactive
          trackPointer
          musicVibing={isSpotifyPlaying}
          accentOverride={WHATSAPP_ACCENT}
        />
      </div>

      {/* Coluna Direita: Cabeçalho + Lista de não lidas rolável / Pesquisa / Conversa aberta */}
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        {/* Linha de cabeçalho */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {selectedTarget ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTarget(null);
                    setLocalError(null);
                  }}
                  aria-label="Voltar para lista de conversas"
                  className="flex h-6 w-6 items-center justify-center rounded-full bg-white/[0.08] text-white/80 hover:bg-white/[0.16] hover:text-white active:scale-95"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
                <span className="truncate text-[13px] font-semibold text-white">
                  {selectedTarget.name}
                </span>
              </>
            ) : (
              <>
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#25D366] shadow-[0_0_8px_rgba(37,211,102,0.85)]" />
                <span className="text-[13.5px] font-semibold tracking-[-0.015em] text-white">
                  WhatsApp
                </span>
                {config.showMessagesInNotch && totalUnread > 0 && (
                  <span
                    data-testid="island-whatsapp-unread-pill"
                    className="rounded-full bg-[#25D366]/18 px-2 py-0.5 text-[10.5px] font-semibold text-[#4ADE80]"
                  >
                    {totalUnread} {totalUnread === 1 ? "não lida" : "não lidas"}
                  </span>
                )}
              </>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {!selectedTarget && (
              <button
                type="button"
                onClick={() => {
                  setSearchOpen((prev) => !prev);
                  setSearchQuery("");
                  setLocalError(null);
                }}
                aria-pressed={searchOpen}
                aria-label={
                  searchOpen ? "Fechar pesquisa de contatos" : "Pesquisar contato no WhatsApp"
                }
                title="Pesquisar contato para enviar mensagem"
                className={`flex h-6 w-6 items-center justify-center rounded-full transition-colors active:scale-95 ${
                  searchOpen
                    ? "bg-[#25D366] text-[#04140A]"
                    : "bg-white/[0.08] text-white/75 hover:bg-white/[0.16] hover:text-white"
                }`}
              >
                {searchOpen ? <X className="h-3.5 w-3.5" /> : <Search className="h-3.5 w-3.5" />}
              </button>
            )}

            <button
              type="button"
              onClick={onSyncGowa}
              disabled={syncingGowa}
              aria-label="Atualizar mensagens do WhatsApp"
              title={
                gowaStatus.connected
                  ? `GOWA conectado (${gowaStatus.connectedAs}) · clique para atualizar`
                  : "Sincronizar com GOWA"
              }
              className="flex h-6 w-6 items-center justify-center rounded-full bg-white/[0.08] text-white/75 transition-colors hover:bg-white/[0.16] hover:text-white active:scale-95 disabled:opacity-45"
            >
              <RefreshCw className={`h-3 w-3 ${syncingGowa ? "animate-spin" : ""}`} />
            </button>

            <button
              type="button"
              onClick={() => onOpenApp("desktop")}
              aria-label="Abrir WhatsApp Desktop"
              title="Abrir WhatsApp Desktop"
              className="flex h-6 w-6 items-center justify-center rounded-full bg-white/[0.08] text-white/75 transition-colors hover:bg-white/[0.16] hover:text-white active:scale-95"
            >
              <ExternalLink className="h-3 w-3" />
            </button>

            <button
              type="button"
              onClick={onOpenHubWhatsApp}
              aria-label="Abrir painel completo do WhatsApp no Hub"
              title="Configurações e painel completo do WhatsApp no Hub"
              className="flex h-6 w-6 items-center justify-center rounded-full bg-[#25D366]/20 text-[#4ADE80] transition-colors hover:bg-[#25D366]/32 active:scale-95"
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Corpo dinâmico: Conversa Aberta | Pesquisa de Contatos | Lista de Conversas Não Lidas */}
        {selectedTarget ? (
          <div data-testid="island-whatsapp-thread" className="flex flex-col gap-2">
            {/* Últimas mensagens da conversa */}
            <div className="island-scroll flex max-h-[82px] flex-col gap-1 overflow-y-auto rounded-xl bg-[#0D1110]/70 px-2.5 py-2">
              {loadingThread ? (
                <p className="text-[11px] text-white/50">Carregando mensagens...</p>
              ) : activeThreadMessages.length === 0 ? (
                <p className="text-[11px] text-white/50">
                  Envie uma mensagem para {selectedTarget.name} sem sair do que está fazendo.
                </p>
              ) : (
                activeThreadMessages.slice(-6).map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex text-[11.5px] leading-snug ${
                      msg.fromMe ? "justify-end" : "justify-start"
                    }`}
                  >
                    <span
                      className={`max-w-[88%] rounded-xl px-2.5 py-1 ${
                        msg.fromMe
                          ? "bg-[#25D366]/22 text-white"
                          : "bg-white/[0.08] text-white/90"
                      }`}
                    >
                      {msg.body}
                    </span>
                  </div>
                ))
              )}
            </div>

            {/* Campo de resposta rápida */}
            <form onSubmit={(e) => void handleSendReply(e)} className="flex items-center gap-1.5">
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={`Responder para ${selectedTarget.name}...`}
                aria-label="Mensagem rápida do WhatsApp"
                autoFocus
                className="min-w-0 flex-1 rounded-xl bg-[#0A0A0F]/80 px-3 py-1.5 text-[12px] text-white placeholder-white/40 outline-none focus:bg-[#08080C]"
              />
              <button
                type="submit"
                disabled={sending || !replyText.trim()}
                aria-label="Enviar mensagem no WhatsApp"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#25D366] text-[#04140A] transition-transform hover:scale-105 active:scale-95 disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        ) : searchOpen ? (
          <div data-testid="island-whatsapp-search-panel" className="flex flex-col gap-1.5">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pesquisar contato ou digitar DDD + número..."
              aria-label="Pesquisar contato ou número do WhatsApp"
              autoFocus
              className="w-full rounded-xl bg-[#0A0A0F]/80 px-3 py-1.5 text-[12px] text-white placeholder-white/40 outline-none focus:bg-[#08080C]"
            />

            <div
              data-testid="island-whatsapp-search-results"
              className="island-scroll flex max-h-[104px] flex-col gap-1 overflow-y-auto pr-0.5"
            >
              {typedPhoneCandidate && (
                <button
                  type="button"
                  onClick={() => handleSelectConversation(typedPhoneCandidate)}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[#25D366]/18 px-2.5 py-1.5 text-left transition-colors hover:bg-[#25D366]/28"
                >
                  <span className="truncate text-[12px] font-medium text-white">
                    Enviar para {typedPhoneCandidate.name}
                  </span>
                  <Send className="h-3 w-3 shrink-0 text-[#4ADE80]" />
                </button>
              )}

              {filteredContacts.length === 0 && !typedPhoneCandidate ? (
                <p className="px-2 py-2 text-[11px] text-white/45">
                  Nenhum contato encontrado. Digite um número com DDD para enviar direto.
                </p>
              ) : (
                filteredContacts.map((item) => (
                  <button
                    key={`${item.jid}_${item.phone}_${item.name}`}
                    type="button"
                    onClick={() =>
                      handleSelectConversation({
                        jid: item.jid,
                        name: item.name,
                        phone: item.phone,
                      })
                    }
                    className="flex items-center justify-between gap-2 rounded-xl bg-[#141A18]/80 px-2.5 py-1.5 text-left transition-colors hover:bg-[#1A2420]"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#25D366]/22 text-[10px] font-bold text-[#4ADE80]">
                        {getInitials(item.name)}
                      </span>
                      <span className="truncate text-[12px] font-medium text-white">
                        {item.name}
                      </span>
                      <span className="truncate text-[11px] text-white/45">{item.subtitle}</span>
                    </div>
                    {item.unreadCount > 0 && (
                      <span className="flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-[#25D366] px-1 text-[10px] font-bold text-[#04140A]">
                        {item.unreadCount}
                      </span>
                    )}
                  </button>
                ))
              )}
            </div>
          </div>
        ) : !config.showMessagesInNotch ? (
          <div
            data-testid="island-whatsapp-hidden-notice"
            className="flex items-center justify-between gap-2 rounded-xl bg-[#131716]/85 px-3 py-2.5"
          >
            <p className="text-[11.5px] text-white/65">
              Mensagens ocultas na Ilha. Pesquise um contato ou ative no Hub.
            </p>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="shrink-0 rounded-full bg-white/[0.1] px-2.5 py-1 text-[10.5px] font-medium text-white hover:bg-white/[0.18]"
            >
              Pesquisar
            </button>
          </div>
        ) : displayChats.length === 0 ? (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-[#131716]/80 px-3 py-2.5">
            <p className="text-[11.5px] text-white/60">
              {gowaStatus.connected
                ? "Nenhuma mensagem não lida no momento."
                : "Conecte o GOWA no Hub ou pesquise um número para enviar."}
            </p>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="shrink-0 rounded-full bg-[#25D366]/22 px-2.5 py-1 text-[10.5px] font-semibold text-[#4ADE80] hover:bg-[#25D366]/32"
            >
              Pesquisar
            </button>
          </div>
        ) : (
          /* Lista rolável: até 3 contatos visíveis; com mais de 3 permite scroll suave para cima e baixo */
          <div
            data-testid="island-whatsapp-chat-list"
            className="island-scroll flex max-h-[114px] flex-col gap-1 overflow-y-auto pr-0.5"
          >
            {displayChats.map((chat) => {
              const hasUnread = chat.unreadCount > 0;
              const relTime = formatRelativeChatTime(chat.lastMessageAt);
              return (
                <button
                  key={chat.jid || chat.phone}
                  type="button"
                  data-testid={`whatsapp-chat-row-${chat.name}`}
                  onClick={() =>
                    handleSelectConversation({
                      jid: chat.jid,
                      name: chat.name,
                      phone: chat.phone,
                    })
                  }
                  className={`flex h-[34px] shrink-0 items-center justify-between gap-2 rounded-xl px-2.5 text-left transition-colors active:scale-[0.99] ${
                    hasUnread
                      ? "bg-[#15221B]/90 hover:bg-[#1B2C23]"
                      : "bg-transparent hover:bg-white/[0.06]"
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                        hasUnread
                          ? "bg-[#25D366]/25 text-[#4ADE80]"
                          : "bg-white/[0.1] text-white/60"
                      }`}
                    >
                      {getInitials(chat.name)}
                    </span>

                    <span
                      className={`shrink-0 max-w-[116px] truncate text-[12px] ${
                        hasUnread ? "font-semibold text-white" : "font-medium text-white/55"
                      }`}
                    >
                      {chat.name}
                    </span>

                    {relTime && (
                      <span className="shrink-0 text-[10.5px] text-white/40">{relTime}</span>
                    )}

                    <span
                      className={`min-w-0 flex-1 truncate text-[11.5px] ${
                        hasUnread ? "text-white/75" : "text-white/40"
                      }`}
                    >
                      {chat.lastMessage}
                    </span>
                  </div>

                  {hasUnread && (
                    <span
                      data-testid={`whatsapp-unread-badge-${chat.name}`}
                      className="flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-[#25D366] px-1 text-[10px] font-bold text-[#04140A]"
                    >
                      {chat.unreadCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {(localError || errorMessage || feedback) && (
          <p
            data-testid="island-whatsapp-feedback"
            className={`truncate text-[10.5px] ${
              localError || errorMessage ? "text-amber-200" : "text-emerald-300"
            }`}
          >
            {localError || errorMessage || feedback}
          </p>
        )}
      </div>
    </motion.div>
  );
}
