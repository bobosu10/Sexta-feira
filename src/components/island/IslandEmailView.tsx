import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Loader2,
  Mail,
  MailOpen,
  RefreshCw,
  Send,
  Star,
} from "lucide-react";
import { MascotRenderer } from "@/components/mascot/MascotRenderer";
import { LiquidGlassButton } from "@/components/ui/LiquidGlassButton";
import {
  formatEmailRelativeTime,
  sendEmailFromAccount,
  type EmailAccount,
  type EmailMessage,
} from "@/lib/email/emailService";
import type { MascotState } from "@/stores/assistantStore";

interface IslandEmailViewProps {
  mascotState: MascotState;
  isSpotifyPlaying: boolean;
  account: EmailAccount | null;
  messages: EmailMessage[];
  syncing: boolean;
  onSync: () => void;
  onMarkRead: (message: EmailMessage, isRead: boolean) => Promise<void>;
  onOpenHubEmail: () => void;
}

const EMAIL_ISLAND_ACCENT = {
  hex: "#38BDF8",
  rimHex: "#BAE6FD",
  rgb: "56, 189, 248",
};

export function IslandEmailView({
  mascotState,
  isSpotifyPlaying,
  account,
  messages,
  syncing,
  onSync,
  onMarkRead,
  onOpenHubEmail,
}: IslandEmailViewProps) {
  const [selected, setSelected] = useState<EmailMessage | null>(null);
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const unreadMessages = useMemo(() => messages.filter((m) => !m.isRead), [messages]);
  const displayList = useMemo(
    () => (unreadMessages.length > 0 ? unreadMessages : messages).slice(0, 12),
    [messages, unreadMessages]
  );

  const handleReply = async () => {
    if (!selected || !replyText.trim()) return;
    setSending(true);
    setStatusNote(null);
    try {
      const to = selected.senderEmail || selected.senderName;
      const subject = selected.subject.toLowerCase().startsWith("re:")
        ? selected.subject
        : `Re: ${selected.subject}`;
      const res = await sendEmailFromAccount({
        account,
        to,
        subject,
        body: replyText.trim(),
      });
      setReplyText("");
      setStatusNote(res.message);
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : "Erro ao enviar resposta.");
    } finally {
      setSending(false);
    }
  };

  if (!account) {
    return (
      <motion.div
        data-testid="island-email-view"
        initial={{ opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center gap-4 rounded-2xl bg-[#1C1C24] p-4"
      >
        <MascotRenderer
          state={mascotState}
          size={58}
          interactive
          trackPointer
          showHeadset={isSpotifyPlaying}
          accentOverride={EMAIL_ISLAND_ACCENT}
        />
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-semibold text-[#F4F4F8]">Conectar E-mail</p>
          <p className="mt-0.5 text-[11.5px] text-white/60">
            Conecte Gmail, Outlook ou IMAP no Hub para receber prioridades aqui na Ilha e no Briefing Matinal.
          </p>
          <div className="mt-2.5">
            <LiquidGlassButton
              variant="accent"
              accentRgb="56, 189, 248"
              onClick={onOpenHubEmail}
              className="inline-flex h-7 items-center gap-1.5 rounded-full px-3.5 text-[11.5px] font-semibold"
            >
              <span>Abrir E-mail no Hub</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </LiquidGlassButton>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      data-testid="island-email-view"
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col gap-2.5"
    >
      {/* Cabeçalho compacto com pet à esquerda */}
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#1C1C24] px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          {selected ? (
            <button
              type="button"
              onClick={() => {
                setSelected(null);
                setStatusNote(null);
              }}
              aria-label="Voltar para lista de e-mails"
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/[0.08] text-white/80 hover:bg-white/[0.15]"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          ) : (
            <MascotRenderer
              state={syncing ? "thinking" : unreadMessages.length > 0 ? "alert" : mascotState}
              size={40}
              interactive
              trackPointer
              handsOverride={false}
              showHeadset={isSpotifyPlaying}
              accentOverride={EMAIL_ISLAND_ACCENT}
            />
          )}

          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-[#F4F4F8]">
              {selected ? selected.senderName : `E-mail · ${unreadMessages.length} não lido(s)`}
            </p>
            <p className="truncate text-[11px] text-white/55">
              {selected ? selected.subject : account.emailAddress}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onSync}
            disabled={syncing}
            aria-label="Sincronizar e-mails"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white/[0.08] text-white/80 hover:bg-white/[0.14] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={onOpenHubEmail}
            aria-label="Abrir E-mail completo no Hub"
            className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full bg-sky-500/20 px-2.5 text-[11px] font-medium text-sky-200 hover:bg-sky-500/30"
          >
            <span>Hub</span>
            <ArrowUpRight className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Detalhe do e-mail selecionado ou lista rolável */}
      {selected ? (
        <div className="flex flex-col gap-2.5 rounded-2xl bg-[#212129] p-3.5">
          <p className="max-h-[120px] overflow-y-auto text-[12px] leading-relaxed text-white/85">
            {selected.bodyText || selected.snippet || "(Sem prévia de texto)"}
          </p>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                const nextRead = !selected.isRead;
                setSelected({ ...selected, isRead: nextRead });
                void onMarkRead(selected, nextRead);
              }}
              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full bg-white/[0.08] px-2.5 text-[11px] text-white/80 hover:bg-white/[0.14]"
            >
              {selected.isRead ? <Mail className="h-3 w-3" /> : <MailOpen className="h-3 w-3 text-sky-300" />}
              <span>{selected.isRead ? "Marcar não lido" : "Marcar lido"}</span>
            </button>
            {statusNote && <span className="truncate text-[11px] text-sky-300">{statusNote}</span>}
          </div>

          <div className="flex gap-1.5">
            <input
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleReply();
                }
              }}
              placeholder="Responder rápido..."
              aria-label="Responder e-mail na Ilha"
              className="h-8 flex-1 rounded-full bg-[#15151C] px-3 text-[12px] text-white placeholder:text-white/40 focus:outline-none focus:ring-1 focus:ring-sky-400/60"
            />
            <button
              type="button"
              disabled={sending || !replyText.trim()}
              onClick={() => void handleReply()}
              aria-label="Enviar resposta de e-mail"
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-sky-500/25 text-sky-200 hover:bg-sky-500/35 disabled:opacity-40"
            >
              {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      ) : displayList.length === 0 ? (
        <div className="rounded-2xl bg-[#212129] px-4 py-5 text-center text-[12px] text-white/60">
          Nenhum e-mail em cache. Clique no botão de sincronizar acima.
        </div>
      ) : (
        <div className="flex max-h-[210px] flex-col gap-1.5 overflow-y-auto pr-0.5">
          {displayList.map((msg) => (
            <div
              key={msg.id}
              className="flex items-center justify-between gap-2 rounded-2xl bg-[#212129] px-3 py-2 transition-colors hover:bg-[#282834]"
            >
              <button
                type="button"
                onClick={() => setSelected(msg)}
                className="min-w-0 flex-1 cursor-pointer text-left"
              >
                <div className="flex items-center gap-1.5">
                  {!msg.isRead && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />}
                  <span className="truncate text-[12px] font-semibold text-[#F4F4F8]">
                    {msg.senderName}
                  </span>
                  {msg.isImportant && (
                    <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400" />
                  )}
                  <span className="ml-auto shrink-0 tabular-nums text-[10px] text-white/45">
                    {formatEmailRelativeTime(msg.receivedAt)}
                  </span>
                </div>
                <p className="truncate text-[11.5px] text-white/75">{msg.subject}</p>
              </button>

              {!msg.isRead && (
                <button
                  type="button"
                  onClick={() => void onMarkRead(msg, true)}
                  title="Marcar como lido"
                  aria-label={`Marcar e-mail ${msg.subject} como lido`}
                  className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/[0.06] text-white/65 hover:bg-sky-500/25 hover:text-sky-200"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
}
