import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Check,
  ExternalLink,
  Inbox,
  KeyRound,
  Loader2,
  Mail,
  MailOpen,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { MascotRenderer } from "@/components/mascot/MascotRenderer";
import { LiquidGlassButton } from "@/components/ui/LiquidGlassButton";
import { loadSavedGoogleOAuthConfig } from "@/lib/auth/authService";
import {
  connectEmailImap,
  connectEmailOAuthPkce,
  EMAIL_OAUTH_REDIRECT_URI,
  EMAIL_PROVIDER_PRESETS,
  formatEmailRelativeTime,
  sendEmailFromAccount,
  type EmailAuthMode,
  type EmailMessage,
  type EmailProviderId,
} from "@/lib/email/emailService";
import { soundEngine } from "@/lib/soundEngine";
import { cancelEmailOAuth, openExternalUrl } from "@/lib/tauriBridge";
import { useAssistantStore } from "@/stores/assistantStore";
import { useEmailStore } from "@/stores/emailStore";

const EMAIL_MASCOT_ACCENT = {
  hex: "#38BDF8",
  rimHex: "#BAE6FD",
  rgb: "56, 189, 248",
};

type InboxFilter = "all" | "unread" | "important";

const PROVIDER_ORDER: EmailProviderId[] = ["gmail", "outlook", "icloud", "yahoo", "imap"];

function extractErrorMessage(err: unknown, fallback: string): string {
  if (typeof err === "string" && err.trim()) return err.trim();
  if (err instanceof Error && err.message.trim()) return err.message.trim();
  return fallback;
}

function GoogleColorBadgeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
      />
      <path
        fill="#34A853"
        d="M3.6 7.4l3.2 2.3C7.7 7.6 9.7 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 8.3 2.5 5.1 4.6 3.6 7.4z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.5c2.5 0 4.7-.8 6.3-2.3l-2.9-2.4c-.8.6-1.9 1-3.4 1-2.6 0-4.9-1.8-5.7-4.2l-3.2 2.5c1.5 3.1 4.8 5.4 8.9 5.4z"
      />
      <path
        fill="#4285F4"
        d="M21.1 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.4c-.3 1.3-1 2.4-2.1 3.2l2.9 2.4c1.7-1.6 2.9-4 2.9-7.9z"
      />
    </svg>
  );
}

export function EmailView() {
  const muted = useAssistantStore((s) => s.muted);
  const {
    accounts,
    messages,
    loading,
    syncing,
    error,
    hydrate,
    syncActiveAccount,
    markRead,
    toggleImportant,
    removeAccount,
    clearError,
  } = useEmailStore();

  const activeAccount = accounts[0] ?? null;

  const [filter, setFilter] = useState<InboxFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showConnectPanel, setShowConnectPanel] = useState(false);
  const [showComposer, setShowComposer] = useState(false);

  // Estado do formulário de conexão
  const [provider, setProvider] = useState<EmailProviderId>("gmail");
  const [authMode, setAuthMode] = useState<EmailAuthMode>("imap");
  const [emailInput, setEmailInput] = useState("");
  const [displayNameInput, setDisplayNameInput] = useState("");
  const [appPasswordInput, setAppPasswordInput] = useState("");
  const [imapHostInput, setImapHostInput] = useState(EMAIL_PROVIDER_PRESETS.gmail.imapHost);
  const [imapPortInput, setImapPortInput] = useState(String(EMAIL_PROVIDER_PRESETS.gmail.imapPort));
  const [smtpHostInput, setSmtpHostInput] = useState(EMAIL_PROVIDER_PRESETS.gmail.smtpHost);
  const [smtpPortInput, setSmtpPortInput] = useState(String(EMAIL_PROVIDER_PRESETS.gmail.smtpPort));
  const [oauthClientId, setOauthClientId] = useState("");
  const [oauthClientSecret, setOauthClientSecret] = useState("");
  const [googleOneClickReady, setGoogleOneClickReady] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Estado do compositor / resposta rápida
  const [composeTo, setComposeTo] = useState("");
  const [composeSubject, setComposeSubject] = useState("");
  const [composeBody, setComposeBody] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);

  const [quickReplyBody, setQuickReplyBody] = useState("");
  const [sendingReply, setSendingReply] = useState(false);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    let mounted = true;
    void loadSavedGoogleOAuthConfig()
      .then((cfg) => {
        if (!mounted) return;
        if (cfg.clientId) {
          setOauthClientId(cfg.clientId);
          setOauthClientSecret(cfg.clientSecret);
          setGoogleOneClickReady(true);
        }
      })
      .catch(() => {
        // segue com configuração manual opcional
      });
    return () => {
      mounted = false;
    };
  }, []);

  const preset = EMAIL_PROVIDER_PRESETS[provider];

  const handleSelectProvider = (next: EmailProviderId) => {
    const nextPreset = EMAIL_PROVIDER_PRESETS[next];
    setProvider(next);
    setImapHostInput(nextPreset.imapHost);
    setImapPortInput(String(nextPreset.imapPort));
    setSmtpHostInput(nextPreset.smtpHost);
    setSmtpPortInput(String(nextPreset.smtpPort));
    if (!nextPreset.supportsOAuth) {
      setAuthMode("imap");
    }
    setActionError(null);
    soundEngine.play("tick", muted);
  };

  const unreadCount = useMemo(
    () => messages.filter((m) => !m.isRead).length,
    [messages]
  );
  const importantCount = useMemo(
    () => messages.filter((m) => m.isImportant).length,
    [messages]
  );

  const filteredMessages = useMemo(() => {
    const q = searchQuery
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toLowerCase();

    return messages.filter((msg) => {
      if (filter === "unread" && msg.isRead) return false;
      if (filter === "important" && !msg.isImportant) return false;
      if (!q) return true;
      const hay = `${msg.senderName} ${msg.senderEmail} ${msg.subject} ${msg.snippet}`
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [filter, messages, searchQuery]);

  const selectedMessage: EmailMessage | null = useMemo(() => {
    if (filteredMessages.length === 0) return null;
    if (selectedId) {
      const found = filteredMessages.find((m) => m.id === selectedId);
      if (found) return found;
    }
    return filteredMessages[0];
  }, [filteredMessages, selectedId]);

  const handleConnectImap = async () => {
    setConnecting(true);
    setActionError(null);
    setFeedback(null);
    try {
      const result = await connectEmailImap({
        provider,
        emailAddress: emailInput,
        displayName: displayNameInput,
        appPassword: appPasswordInput,
        imapHost: imapHostInput,
        imapPort: Number(imapPortInput) || 993,
        smtpHost: smtpHostInput,
        smtpPort: Number(smtpPortInput) || 587,
      });
      await hydrate();
      setAppPasswordInput("");
      setShowConnectPanel(false);
      setFeedback(
        `Conta ${result.account.emailAddress} conectada! ${result.syncedCount} mensagens sincronizadas.`
      );
      soundEngine.play("success", muted);
    } catch (err) {
      setActionError(extractErrorMessage(err, "Não foi possível conectar via IMAP."));
    } finally {
      setConnecting(false);
    }
  };

  const handleConnectGoogleOneClick = async () => {
    setConnecting(true);
    setActionError(null);
    setFeedback(null);
    try {
      const savedCfg = await loadSavedGoogleOAuthConfig();
      const clientId = (oauthClientId || savedCfg.clientId).trim();
      const clientSecret = (oauthClientSecret || savedCfg.clientSecret).trim();

      if (!clientId) {
        setProvider("gmail");
        setAuthMode("oauth");
        setActionError(
          "Credencial OAuth Google não encontrada neste build. Informe o Client ID na aba OAuth 2.0 abaixo ou configure VITE_GOOGLE_CLIENT_ID no .env.local."
        );
        return;
      }

      const result = await connectEmailOAuthPkce({
        provider: "gmail",
        clientId,
        clientSecret: clientSecret || undefined,
      });
      await hydrate();
      setShowConnectPanel(false);
      setFeedback(
        `Gmail ${result.account.emailAddress} conectado com Google! ${result.syncedCount} mensagens sincronizadas e envio automático ativado.`
      );
      soundEngine.play("success", muted);
    } catch (err) {
      setActionError(extractErrorMessage(err, "Falha ao conectar Gmail com Google."));
    } finally {
      setConnecting(false);
    }
  };

  const handleConnectOAuth = async () => {
    if (provider !== "gmail" && provider !== "outlook") return;
    setConnecting(true);
    setActionError(null);
    setFeedback(null);
    try {
      const result = await connectEmailOAuthPkce({
        provider,
        clientId: oauthClientId,
        clientSecret: oauthClientSecret || undefined,
      });
      await hydrate();
      setShowConnectPanel(false);
      setFeedback(
        `Conta ${result.account.emailAddress} conectada via OAuth 2.0! ${result.syncedCount} mensagens sincronizadas.`
      );
      soundEngine.play("success", muted);
    } catch (err) {
      setActionError(extractErrorMessage(err, "Falha na autenticação OAuth 2.0."));
    } finally {
      setConnecting(false);
    }
  };

  const handleSync = async () => {
    setActionError(null);
    setFeedback(null);
    clearError();
    try {
      const count = await syncActiveAccount();
      setFeedback(`Caixa sincronizada (${count} mensagens em cache local).`);
      soundEngine.play("tick", muted);
    } catch (err) {
      setActionError(extractErrorMessage(err, "Erro ao sincronizar e-mails."));
    }
  };

  const handleSendNewEmail = async () => {
    setSendingEmail(true);
    setActionError(null);
    setFeedback(null);
    try {
      const res = await sendEmailFromAccount({
        account: activeAccount,
        to: composeTo,
        subject: composeSubject,
        body: composeBody,
      });
      setComposeTo("");
      setComposeSubject("");
      setComposeBody("");
      setShowComposer(false);
      setFeedback(res.message);
      soundEngine.play("success", muted);
    } catch (err) {
      setActionError(extractErrorMessage(err, "Falha ao enviar e-mail."));
    } finally {
      setSendingEmail(false);
    }
  };

  const handleQuickReply = async () => {
    if (!selectedMessage || !quickReplyBody.trim()) return;
    const recipient = selectedMessage.senderEmail || selectedMessage.senderName;
    const replySubject = selectedMessage.subject.toLowerCase().startsWith("re:")
      ? selectedMessage.subject
      : `Re: ${selectedMessage.subject}`;

    setSendingReply(true);
    setActionError(null);
    setFeedback(null);
    try {
      const res = await sendEmailFromAccount({
        account: activeAccount,
        to: recipient,
        subject: replySubject,
        body: quickReplyBody.trim(),
      });
      setQuickReplyBody("");
      setFeedback(res.message);
      soundEngine.play("success", muted);
    } catch (err) {
      setActionError(extractErrorMessage(err, "Falha ao enviar resposta."));
    } finally {
      setSendingReply(false);
    }
  };

  const handleDisconnect = async () => {
    if (!activeAccount) return;
    setActionError(null);
    await removeAccount(activeAccount.id);
    setSelectedId(null);
    setFeedback("Conta de e-mail desconectada e cache local removido.");
    soundEngine.play("tick", muted);
  };

  const isSetupVisible = !activeAccount || showConnectPanel;

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-5 pb-8" data-testid="email-hub-view">
      {/* Banner Hero da aba E-mail */}
      <section
        className="relative overflow-hidden rounded-3xl bg-[#111119] p-6"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 60% 100% at 8% 50%, rgba(56, 189, 248, 0.16) 0%, transparent 70%)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <MascotRenderer
              state={syncing || connecting ? "thinking" : unreadCount > 0 ? "alert" : "idle"}
              size={64}
              interactive
              trackPointer
              accentOverride={EMAIL_MASCOT_ACCENT}
            />
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-sky-400/12 px-3 py-1 text-[11px] font-medium text-sky-300">
                <Mail className="h-3.5 w-3.5" />
                <span>
                  {activeAccount
                    ? `${EMAIL_PROVIDER_PRESETS[activeAccount.provider].label} · ${activeAccount.emailAddress}`
                    : "Gmail, Outlook & IMAP Offline-First"}
                </span>
              </div>
              <h2 className="mt-2 text-[22px] font-semibold tracking-[-0.025em] text-[#F4F4F8]">
                Central de E-mail
              </h2>
              <p className="mt-0.5 text-[13px] text-[#8A8AA2]">
                {activeAccount
                  ? `${unreadCount} não lido(s) · ${importantCount} prioritário(s) · integrado ao Briefing Matinal e à IA`
                  : "Conecte sua conta para ver prioridades na Ilha, no Briefing do Dia e pedir resumos à Sexta-Feira."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeAccount && (
              <>
                <LiquidGlassButton
                  variant="accent"
                  accentRgb="56, 189, 248"
                  onClick={() => {
                    setShowComposer((v) => !v);
                    setShowConnectPanel(false);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold"
                >
                  <Plus className="h-4 w-4" />
                  <span>Novo e-mail</span>
                </LiquidGlassButton>

                <button
                  type="button"
                  onClick={() => void handleSync()}
                  disabled={syncing}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-white/[0.07] px-3.5 text-[12.5px] font-medium text-[#E4E4F0] transition-colors hover:bg-white/[0.12] disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
                  <span>{syncing ? "Sincronizando..." : "Sincronizar"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowConnectPanel((v) => !v)}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-white/[0.05] px-3.5 text-[12px] font-medium text-[#A4A4BC] transition-colors hover:bg-white/[0.1] hover:text-white"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>{showConnectPanel ? "Voltar à caixa" : "Conta"}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {(feedback || actionError || error) && (
          <div
            className={`mt-4 flex items-center justify-between rounded-2xl px-4 py-2.5 text-[12.5px] ${
              actionError || error
                ? "bg-rose-500/12 text-rose-200"
                : "bg-emerald-500/12 text-emerald-200"
            }`}
          >
            <span>{actionError || error || feedback}</span>
            <button
              type="button"
              onClick={() => {
                setActionError(null);
                setFeedback(null);
                clearError();
              }}
              aria-label="Fechar aviso"
              className="ml-3 rounded-full p-1 hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* Compositor de Novo E-mail */}
      {showComposer && activeAccount && (
        <motion.section
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl bg-[#111119] p-5"
          data-testid="email-composer-panel"
        >
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[14.5px] font-semibold text-[#F4F4F8]">Escrever novo e-mail</h3>
            <button
              type="button"
              onClick={() => setShowComposer(false)}
              className="rounded-full p-1.5 text-white/50 hover:bg-white/10 hover:text-white"
              aria-label="Fechar compositor"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-3">
            <input
              type="email"
              value={composeTo}
              onChange={(e) => setComposeTo(e.target.value)}
              placeholder="Para (ex.: contato@empresa.com)"
              aria-label="Destinatário do e-mail"
              className="h-10 rounded-xl bg-[#181824] px-3.5 text-[13px] text-[#F4F4F8] placeholder:text-[#6D6D84] focus:outline-none focus:ring-2 focus:ring-sky-400/50"
            />
            <input
              type="text"
              value={composeSubject}
              onChange={(e) => setComposeSubject(e.target.value)}
              placeholder="Assunto"
              aria-label="Assunto do e-mail"
              className="h-10 rounded-xl bg-[#181824] px-3.5 text-[13px] text-[#F4F4F8] placeholder:text-[#6D6D84] focus:outline-none focus:ring-2 focus:ring-sky-400/50"
            />
            <textarea
              rows={4}
              value={composeBody}
              onChange={(e) => setComposeBody(e.target.value)}
              placeholder="Escreva sua mensagem..."
              aria-label="Mensagem do e-mail"
              className="rounded-xl bg-[#181824] p-3.5 text-[13px] text-[#F4F4F8] placeholder:text-[#6D6D84] focus:outline-none focus:ring-2 focus:ring-sky-400/50"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowComposer(false)}
                className="h-9 rounded-full bg-white/[0.06] px-4 text-[12.5px] text-white/75 hover:bg-white/[0.1]"
              >
                Cancelar
              </button>
              <LiquidGlassButton
                variant="accent"
                accentRgb="56, 189, 248"
                disabled={sendingEmail}
                onClick={() => void handleSendNewEmail()}
                className="inline-flex h-9 items-center gap-1.5 rounded-full px-5 text-[12.5px] font-semibold"
              >
                {sendingEmail ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                <span>{sendingEmail ? "Enviando..." : "Enviar e-mail"}</span>
              </LiquidGlassButton>
            </div>
          </div>
        </motion.section>
      )}

      {/* Painel de Conexão (Gmail, Outlook, iCloud, Yahoo, IMAP) */}
      {isSetupVisible && (
        <section className="rounded-3xl bg-[#111119] p-6" data-testid="email-connect-panel">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h3 className="text-[16px] font-semibold text-[#F4F4F8]">
                {activeAccount ? "Gerenciar conta conectada" : "Conectar sua conta de E-mail"}
              </h3>
              <p className="mt-0.5 text-[12.5px] text-[#8888A0]">
                Tudo fica salvo apenas no seu PC (SQLite offline-first). Escolha seu provedor abaixo:
              </p>
            </div>

            {activeAccount && (
              <button
                type="button"
                onClick={() => void handleDisconnect()}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-rose-500/14 px-3.5 text-[12px] font-medium text-rose-300 transition-colors hover:bg-rose-500/22"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Desconectar {activeAccount.emailAddress}</span>
              </button>
            )}
          </div>

          {/* Atalho 1-Clique: Conectar Gmail com Conta Google (sem Senha de App nem portas) */}
          <div
            data-testid="email-google-oneclick-card"
            className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#1A2038] via-[#181C30] to-[#152232] p-4 ring-1 ring-sky-400/25"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-emerald-500/16 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-200">
                  Recomendado · 1 clique
                </span>
                {googleOneClickReady && (
                  <span className="text-[11px] text-sky-200/85">
                    Pronto para conectar sem Senha de App nem portas IMAP
                  </span>
                )}
              </div>
              <h4 className="mt-1.5 text-[14.5px] font-semibold text-white">
                Conectar Gmail com sua Conta Google
              </h4>
              <p className="mt-0.5 text-[12px] text-[#A2A8C2]">
                Autorize direto no navegador como no login Google — libera leitura da caixa e envio
                automático de convites da Agenda.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={connecting}
                onClick={() => void handleConnectGoogleOneClick()}
                data-testid="email-google-oneclick-btn"
                className="inline-flex h-10 cursor-pointer items-center gap-2.5 rounded-full bg-white px-5 text-[13px] font-semibold text-[#181822] shadow-[0_10px_24px_-10px_rgba(255,255,255,0.55)] transition-all hover:bg-[#F1F5FF] active:scale-95 disabled:opacity-60"
              >
                {connecting ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#2563EB]" />
                ) : (
                  <GoogleColorBadgeIcon />
                )}
                <span>{connecting ? "Aguardando Google..." : "Continuar com Google"}</span>
              </button>
              {connecting && (
                <button
                  type="button"
                  onClick={() => void cancelEmailOAuth()}
                  className="h-9 cursor-pointer rounded-full bg-white/[0.08] px-3 text-[12px] text-white/80 hover:bg-white/[0.15]"
                >
                  Cancelar
                </button>
              )}
            </div>
          </div>

          <div className="mt-5 flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.08em] text-[#6E6E88]">
            <span className="h-px flex-1 bg-white/[0.08]" />
            <span>Ou conecte outro provedor / Senha de App (Outlook, iCloud, Yahoo, IMAP)</span>
            <span className="h-px flex-1 bg-white/[0.08]" />
          </div>

          {/* Seletor de provedor */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {PROVIDER_ORDER.map((id) => {
              const p = EMAIL_PROVIDER_PRESETS[id];
              const active = provider === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectProvider(id)}
                  className={`flex flex-col items-start rounded-2xl p-3.5 text-left transition-all cursor-pointer ${
                    active
                      ? "bg-sky-500/16 text-[#F4F4F8] ring-1 ring-sky-400/50"
                      : "bg-[#171722] text-[#A2A2B8] hover:bg-[#1C1C2A] hover:text-white"
                  }`}
                >
                  <span className="text-[13px] font-semibold">{p.label}</span>
                  <span className="mt-1 line-clamp-2 text-[11px] text-[#7D7D94]">
                    {p.supportsOAuth ? "OAuth 2.0 ou IMAP" : "IMAP / SMTP"}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Modo de autenticação para Gmail/Outlook */}
          {preset.supportsOAuth && (
            <div className="mt-4 inline-flex rounded-full bg-[#171722] p-1">
              <button
                type="button"
                onClick={() => setAuthMode("imap")}
                className={`cursor-pointer rounded-full px-4 py-1.5 text-[12px] font-medium transition-colors ${
                  authMode === "imap" ? "bg-sky-500/22 text-sky-200" : "text-[#8A8AA2] hover:text-white"
                }`}
              >
                Senha de App (IMAP/SMTP · Mais rápido)
              </button>
              <button
                type="button"
                onClick={() => setAuthMode("oauth")}
                className={`cursor-pointer rounded-full px-4 py-1.5 text-[12px] font-medium transition-colors ${
                  authMode === "oauth" ? "bg-sky-500/22 text-sky-200" : "text-[#8A8AA2] hover:text-white"
                }`}
              >
                OAuth 2.0 PKCE (Google / Microsoft)
              </button>
            </div>
          )}

          {authMode === "imap" ? (
            <div className="mt-5 grid gap-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#161622] px-4 py-3 text-[12px] text-[#A6A6BE]">
                <span>{preset.appPasswordHint}</span>
                {preset.appPasswordUrl && (
                  <button
                    type="button"
                    onClick={() => void openExternalUrl(preset.appPasswordUrl)}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full bg-sky-500/18 px-3 py-1 text-[11.5px] font-medium text-sky-200 hover:bg-sky-500/28"
                  >
                    <span>Gerar Senha de App</span>
                    <ExternalLink className="h-3 w-3" />
                  </button>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11.5px] text-[#8F8FA8]">Seu e-mail</label>
                  <input
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="voce@gmail.com"
                    aria-label="Endereço de e-mail da conta"
                    className="h-10 w-full rounded-xl bg-[#181824] px-3.5 text-[13px] text-[#F4F4F8] placeholder:text-[#66667D] focus:outline-none focus:ring-2 focus:ring-sky-400/50"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11.5px] text-[#8F8FA8]">Senha de App</label>
                  <input
                    type="password"
                    value={appPasswordInput}
                    onChange={(e) => setAppPasswordInput(e.target.value)}
                    placeholder="xxxx xxxx xxxx xxxx"
                    aria-label="Senha de App do e-mail"
                    className="h-10 w-full rounded-xl bg-[#181824] px-3.5 text-[13px] text-[#F4F4F8] placeholder:text-[#66667D] focus:outline-none focus:ring-2 focus:ring-sky-400/50"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11.5px] text-[#8F8FA8]">Nome de exibição (opcional)</label>
                  <input
                    type="text"
                    value={displayNameInput}
                    onChange={(e) => setDisplayNameInput(e.target.value)}
                    placeholder="Lucas"
                    className="h-9 w-full rounded-xl bg-[#181824] px-3 text-[12.5px] text-[#F4F4F8] placeholder:text-[#66667D] focus:outline-none focus:ring-2 focus:ring-sky-400/50"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11.5px] text-[#8F8FA8]">Host IMAP</label>
                  <input
                    type="text"
                    value={imapHostInput}
                    onChange={(e) => setImapHostInput(e.target.value)}
                    placeholder="imap.gmail.com"
                    aria-label="Servidor IMAP"
                    className="h-9 w-full rounded-xl bg-[#181824] px-3 text-[12.5px] text-[#F4F4F8] focus:outline-none focus:ring-2 focus:ring-sky-400/50"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11.5px] text-[#8F8FA8]">Host SMTP</label>
                  <input
                    type="text"
                    value={smtpHostInput}
                    onChange={(e) => setSmtpHostInput(e.target.value)}
                    placeholder="smtp.gmail.com"
                    aria-label="Servidor SMTP"
                    className="h-9 w-full rounded-xl bg-[#181824] px-3 text-[12.5px] text-[#F4F4F8] focus:outline-none focus:ring-2 focus:ring-sky-400/50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:w-64">
                <div>
                  <label className="mb-1 block text-[11px] text-[#7D7D94]">Porta IMAP (TLS)</label>
                  <input
                    type="number"
                    value={imapPortInput}
                    onChange={(e) => setImapPortInput(e.target.value)}
                    className="h-9 w-full rounded-xl bg-[#181824] px-3 text-[12.5px] tabular-nums text-[#F4F4F8]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[#7D7D94]">Porta SMTP (TLS)</label>
                  <input
                    type="number"
                    value={smtpPortInput}
                    onChange={(e) => setSmtpPortInput(e.target.value)}
                    className="h-9 w-full rounded-xl bg-[#181824] px-3 text-[12.5px] tabular-nums text-[#F4F4F8]"
                  />
                </div>
              </div>

              <div className="mt-1 flex items-center justify-end gap-2">
                <LiquidGlassButton
                  variant="accent"
                  accentRgb="56, 189, 248"
                  disabled={connecting}
                  onClick={() => void handleConnectImap()}
                  className="inline-flex h-10 items-center gap-2 rounded-full px-5 text-[13px] font-semibold"
                >
                  {connecting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-4 w-4" />
                  )}
                  <span>{connecting ? "Conectando e sincronizando..." : "Conectar via IMAP/SMTP"}</span>
                </LiquidGlassButton>
              </div>
            </div>
          ) : (
            <div className="mt-5 grid gap-3.5">
              <div className="rounded-2xl bg-[#161622] px-4 py-3 text-[12px] text-[#A6A6BE]">
                <p>
                  Configure o Redirect URI local no console{" "}
                  {provider === "gmail" ? "Google Cloud (Desktop App)" : "Microsoft Entra ID (Public Client)"}:
                </p>
                <code className="mt-1.5 inline-block rounded-lg bg-black/40 px-2.5 py-1 text-[11.5px] text-sky-300">
                  {EMAIL_OAUTH_REDIRECT_URI}
                </code>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11.5px] text-[#8F8FA8]">OAuth Client ID</label>
                  <input
                    type="text"
                    value={oauthClientId}
                    onChange={(e) => setOauthClientId(e.target.value)}
                    placeholder="Cole o Client ID OAuth"
                    aria-label="Client ID OAuth de E-mail"
                    className="h-10 w-full rounded-xl bg-[#181824] px-3.5 text-[13px] text-[#F4F4F8] placeholder:text-[#66667D] focus:outline-none focus:ring-2 focus:ring-sky-400/50"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11.5px] text-[#8F8FA8]">
                    Client Secret (opcional · apenas se exigido pelo Google)
                  </label>
                  <input
                    type="password"
                    value={oauthClientSecret}
                    onChange={(e) => setOauthClientSecret(e.target.value)}
                    placeholder="Opcional no fluxo PKCE"
                    className="h-10 w-full rounded-xl bg-[#181824] px-3.5 text-[13px] text-[#F4F4F8] placeholder:text-[#66667D] focus:outline-none focus:ring-2 focus:ring-sky-400/50"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2">
                {connecting && (
                  <button
                    type="button"
                    onClick={() => void cancelEmailOAuth()}
                    className="h-9 rounded-full bg-white/[0.06] px-4 text-[12.5px] text-white/75 hover:bg-white/[0.12]"
                  >
                    Cancelar espera
                  </button>
                )}
                <LiquidGlassButton
                  variant="accent"
                  accentRgb="56, 189, 248"
                  disabled={connecting}
                  onClick={() => void handleConnectOAuth()}
                  className="inline-flex h-10 items-center gap-2 rounded-full px-5 text-[13px] font-semibold"
                >
                  {connecting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ExternalLink className="h-4 w-4" />
                  )}
                  <span>
                    {connecting
                      ? "Aguardando login no navegador..."
                      : `Conectar ${preset.label} via OAuth 2.0`}
                  </span>
                </LiquidGlassButton>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Caixa de Entrada (2 colunas: lista filtrada + leitura e resposta rápida) */}
      {activeAccount && !showConnectPanel && (
        <section className="grid gap-4 lg:grid-cols-[360px_1fr]">
          {/* Coluna Esquerda: Filtros, busca e lista */}
          <div className="flex flex-col gap-3 rounded-3xl bg-[#111119] p-4">
            <div className="flex items-center gap-1.5 rounded-full bg-[#171722] p-1">
              {(
                [
                  { id: "all", label: `Todos (${messages.length})` },
                  { id: "unread", label: `Não lidos (${unreadCount})` },
                  { id: "important", label: `Importantes (${importantCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`flex-1 cursor-pointer rounded-full px-2.5 py-1.5 text-[11.5px] font-medium transition-colors ${
                    filter === tab.id
                      ? "bg-sky-500/22 text-sky-200"
                      : "text-[#8C8CA4] hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6F6F87]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar remetente ou assunto..."
                aria-label="Buscar e-mails"
                className="h-9 w-full rounded-xl bg-[#171722] pl-9 pr-3 text-[12.5px] text-[#F4F4F8] placeholder:text-[#6B6B82] focus:outline-none focus:ring-2 focus:ring-sky-400/40"
              />
            </div>

            <div className="flex max-h-[460px] flex-col gap-1.5 overflow-y-auto pr-1">
              {loading ? (
                <div className="flex items-center justify-center py-10 text-[12.5px] text-[#8888A0]">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Carregando caixa de entrada...
                </div>
              ) : filteredMessages.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl bg-[#161622] px-4 py-10 text-center">
                  <Inbox className="h-7 w-7 text-[#6E6E86]" />
                  <p className="mt-2 text-[13px] font-medium text-[#D6D6E4]">
                    Nenhum e-mail neste filtro
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-[#7B7B93]">
                    Clique em Sincronizar para atualizar sua caixa de entrada.
                  </p>
                </div>
              ) : (
                filteredMessages.map((msg) => {
                  const selected = selectedMessage?.id === msg.id;
                  return (
                    <button
                      key={msg.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(msg.id);
                        soundEngine.play("tick", muted);
                      }}
                      className={`group flex w-full cursor-pointer flex-col gap-1 rounded-2xl p-3 text-left transition-colors ${
                        selected
                          ? "bg-sky-500/16 ring-1 ring-sky-400/35"
                          : "bg-[#161621] hover:bg-[#1B1B29]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-1.5">
                          {!msg.isRead && (
                            <span className="h-2 w-2 shrink-0 rounded-full bg-sky-400" />
                          )}
                          <span
                            className={`truncate text-[12.5px] ${
                              msg.isRead
                                ? "font-medium text-[#B8B8CE]"
                                : "font-semibold text-[#F4F4F8]"
                            }`}
                          >
                            {msg.senderName}
                          </span>
                        </span>
                        <span className="shrink-0 tabular-nums text-[10.5px] text-[#7A7A92]">
                          {formatEmailRelativeTime(msg.receivedAt)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={`truncate text-[12.5px] ${
                            msg.isRead ? "text-[#9A9AB2]" : "font-medium text-[#ECECF5]"
                          }`}
                        >
                          {msg.subject}
                        </p>
                        {msg.isImportant && (
                          <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400" />
                        )}
                      </div>

                      {msg.snippet && (
                        <p className="line-clamp-1 text-[11.5px] text-[#787890]">{msg.snippet}</p>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Coluna Direita: Leitura e Resposta Rápida */}
          <div className="flex flex-col justify-between rounded-3xl bg-[#111119] p-6">
            {selectedMessage ? (
              <>
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-[18px] font-semibold leading-snug text-[#F4F4F8]">
                        {selectedMessage.subject}
                      </h3>
                      <p className="mt-1 text-[12.5px] text-[#9A9AB4]">
                        <span className="font-medium text-[#DFDFEE]">
                          {selectedMessage.senderName}
                        </span>
                        {selectedMessage.senderEmail && (
                          <span className="ml-1.5 text-[#787892]">
                            &lt;{selectedMessage.senderEmail}&gt;
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void markRead(selectedMessage, !selectedMessage.isRead)}
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-white/[0.07] px-3 text-[11.5px] font-medium text-[#DFDFEC] transition-colors hover:bg-white/[0.12]"
                      >
                        {selectedMessage.isRead ? (
                          <>
                            <Mail className="h-3.5 w-3.5" />
                            <span>Marcar não lido</span>
                          </>
                        ) : (
                          <>
                            <MailOpen className="h-3.5 w-3.5 text-sky-300" />
                            <span>Marcar como lido</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => void toggleImportant(selectedMessage)}
                        aria-label={
                          selectedMessage.isImportant
                            ? "Remover de importantes"
                            : "Marcar como importante"
                        }
                        className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors ${
                          selectedMessage.isImportant
                            ? "bg-amber-400/18 text-amber-300"
                            : "bg-white/[0.06] text-[#8E8EA6] hover:bg-white/[0.12] hover:text-white"
                        }`}
                      >
                        <Star
                          className={`h-3.5 w-3.5 ${
                            selectedMessage.isImportant ? "fill-amber-400" : ""
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  <div className="mt-5 rounded-2xl bg-[#161622] p-4 text-[13.5px] leading-relaxed text-[#D8D8E8]">
                    {selectedMessage.bodyText || selectedMessage.snippet || "(Sem prévia de texto)"}
                  </div>
                </div>

                {/* Resposta rápida */}
                <div className="mt-5 border-t border-white/[0.06] pt-4">
                  <p className="mb-2 text-[11.5px] font-medium text-[#8C8CA6]">
                    Resposta rápida para {selectedMessage.senderName}
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={quickReplyBody}
                      onChange={(e) => setQuickReplyBody(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          void handleQuickReply();
                        }
                      }}
                      placeholder="Escreva uma resposta rápida..."
                      aria-label="Resposta rápida de e-mail"
                      className="h-10 flex-1 rounded-full bg-[#181824] px-4 text-[13px] text-[#F4F4F8] placeholder:text-[#6A6A82] focus:outline-none focus:ring-2 focus:ring-sky-400/50"
                    />
                    <LiquidGlassButton
                      variant="accent"
                      accentRgb="56, 189, 248"
                      disabled={sendingReply || !quickReplyBody.trim()}
                      onClick={() => void handleQuickReply()}
                      className="inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold"
                    >
                      {sendingReply ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Check className="h-3.5 w-3.5" />
                      )}
                      <span>Responder</span>
                    </LiquidGlassButton>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
                <Mail className="h-9 w-9 text-[#5D5D75]" />
                <p className="mt-3 text-[14px] font-medium text-[#D6D6E4]">
                  Selecione um e-mail para ler ou responder
                </p>
                <p className="mt-1 text-[12px] text-[#7D7D94]">
                  Você também pode perguntar à Sexta-Feira: &ldquo;resumir meus e-mails&rdquo;.
                </p>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
