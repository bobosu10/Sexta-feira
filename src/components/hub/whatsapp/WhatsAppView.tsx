import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Plus,
  QrCode,
  RefreshCw,
  Send,
  Settings2,
  Star,
  Terminal,
  Trash2,
} from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/SolidIcons";
import { onWhatsAppChanged, openExternalUrl } from "@/lib/tauriBridge";
import type { WhatsAppTransportMode } from "@/lib/whatsapp/whatsappDb";
import {
  formatWhatsAppPhoneDisplay,
  openWhatsAppApp,
  WHATSAPP_QUICK_TEMPLATES,
} from "@/lib/whatsapp/whatsappService";
import { useWhatsAppStore } from "@/stores/whatsappStore";

interface ToggleRowProps {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

function WhatsAppToggleRow({ label, checked, onChange }: ToggleRowProps) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <span className="text-[13.5px] font-medium text-white/90">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366]/70 ${
          checked ? "bg-[#22C55E]" : "bg-white/18"
        }`}
      >
        <span
          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
            checked ? "translate-x-[22px]" : "translate-x-[2px]"
          }`}
        />
      </button>
    </div>
  );
}

export function WhatsAppView() {
  const {
    contacts,
    messages,
    config,
    gowaStatus,
    gowaNeedsSetup,
    qrData,
    syncingGowa,
    loadingQr,
    sending,
    feedback,
    errorMessage,
    hydrate,
    connectGowa,
    installAndConnectGowa,
    syncGowa,
    requestQrLogin,
    addContact,
    toggleFavorite,
    removeContact,
    updateConfig,
    sendMessage,
    clearFeedback,
  } = useWhatsAppStore();

  const [recipient, setRecipient] = useState("");
  const [messageText, setMessageText] = useState("");
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newNotes, setNewNotes] = useState("");

  const [gowaUrl, setGowaUrl] = useState(config.gowaUrl);
  const [gowaUsername, setGowaUsername] = useState(config.gowaUsername);
  const [gowaPassword, setGowaPassword] = useState(config.gowaPassword);
  const [gowaDeviceId, setGowaDeviceId] = useState(config.gowaDeviceId);
  const [gowaBinaryPath, setGowaBinaryPath] = useState(config.gowaBinaryPath);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const dockerCommand =
    "docker run -d -p 3000:3000 --name gowa aldinokemal2104/go-whatsapp-web-multidevice rest";

  useEffect(() => {
    void hydrate().then(() => {
      if (useWhatsAppStore.getState().config.mode === "gowa") {
        void syncGowa(true);
      }
    });
    let unlisten: (() => void) | null = null;
    void onWhatsAppChanged(() => {
      void hydrate();
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      if (unlisten) unlisten();
    };
  }, [hydrate, syncGowa]);

  // Enquanto o QR Code está sendo exibido, verifica automaticamente a cada 3s se o pareamento concluiu
  useEffect(() => {
    if (!qrData?.qrLink || gowaStatus.connected) return;
    const interval = window.setInterval(() => {
      void syncGowa(true);
    }, 3000);
    return () => window.clearInterval(interval);
  }, [qrData?.qrLink, gowaStatus.connected, syncGowa]);

  useEffect(() => {
    setGowaUrl(config.gowaUrl);
    setGowaUsername(config.gowaUsername);
    setGowaPassword(config.gowaPassword);
    setGowaDeviceId(config.gowaDeviceId);
    setGowaBinaryPath(config.gowaBinaryPath);
  }, [
    config.gowaUrl,
    config.gowaUsername,
    config.gowaPassword,
    config.gowaDeviceId,
    config.gowaBinaryPath,
  ]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipient.trim() || !messageText.trim()) return;
    try {
      await sendMessage(recipient.trim(), messageText.trim());
      setMessageText("");
    } catch {
      // Erro exibido via errorMessage
    }
  };

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPhone.trim()) return;
    await addContact({
      name: newName.trim(),
      phone: newPhone.trim(),
      notes: newNotes.trim(),
      favorite: contacts.length < 4,
    });
    setNewName("");
    setNewPhone("");
    setNewNotes("");
  };

  const handleModeChange = (mode: WhatsAppTransportMode) => {
    void updateConfig({ mode });
  };

  const handleSaveGowaConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateConfig({
      mode: "gowa",
      gowaUrl: gowaUrl.trim() || "http://localhost:3000",
      gowaUsername: gowaUsername.trim(),
      gowaPassword,
      gowaDeviceId: gowaDeviceId.trim(),
      gowaBinaryPath: gowaBinaryPath.trim(),
    });
    await connectGowa();
  };

  const handleCopyDockerCmd = () => {
    void navigator.clipboard?.writeText(dockerCommand);
    setCopiedCmd(true);
    window.setTimeout(() => setCopiedCmd(false), 2000);
  };

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 pb-8">
      {/* Cartão principal de Integração WhatsApp / GOWA (inspirado na Imagem 1) */}
      <section
        data-testid="whatsapp-gowa-settings-card"
        className="flex flex-col gap-5 rounded-3xl bg-[#181820] p-6"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 65% 110% at 8% 18%, rgba(37, 211, 102, 0.16) 0%, transparent 72%)",
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex max-w-xl flex-col gap-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-white/45">
              CONFIGURAÇÕES › INTEGRAÇÕES › WHATSAPP
            </p>
            <div className="flex items-center gap-2.5">
              <span
                className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                  gowaStatus.connected
                    ? "bg-[#22C55E] shadow-[0_0_10px_rgba(34,197,94,0.85)]"
                    : "bg-amber-400"
                }`}
              />
              <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-white">
                {gowaStatus.connected
                  ? `Conectado como ${gowaStatus.connectedAs}`
                  : "WhatsApp via GOWA (Gateway Local)"}
              </h2>
            </div>
            <p className="text-[13px] leading-relaxed text-white/55">
              Suas conversas na Ilha: leia mensagens não lidas, pesquise qualquer contato e
              responda sem sair do que está fazendo. Via{" "}
              <strong className="font-medium text-white/80">GOWA</strong>, o gateway open-source
              rodando localmente neste PC.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void (gowaStatus.connected ? syncGowa(false) : connectGowa())}
              disabled={syncingGowa}
              className="inline-flex h-9 min-w-[152px] items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 text-[12.5px] font-semibold text-[#04140A] transition-transform hover:scale-[1.02] active:scale-95 disabled:opacity-75"
            >
              <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${syncingGowa ? "animate-spin" : ""}`} />
              <span>{gowaStatus.connected ? "Sincronizar agora" : "Conectar GOWA"}</span>
            </button>

            <button
              type="button"
              onClick={() => void requestQrLogin()}
              disabled={loadingQr}
              className="inline-flex h-9 min-w-[106px] items-center justify-center gap-2 rounded-full bg-white/[0.08] px-4 text-[12.5px] font-medium text-white/90 transition-colors hover:bg-white/[0.15] active:scale-95 disabled:opacity-75"
            >
              {loadingQr ? (
                <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin" />
              ) : (
                <QrCode className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>QR Code</span>
            </button>

            <button
              type="button"
              onClick={() => void openWhatsAppApp("desktop")}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/[0.08] px-3.5 text-[12px] font-medium text-white/85 transition-colors hover:bg-white/[0.15] active:scale-95"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              App Desktop
            </button>
          </div>
        </div>

        {/* Os 3 toggles principais da Imagem 1 */}
        <div className="flex flex-col divide-y divide-white/[0.06] rounded-2xl bg-[#111118]/90 px-4 py-1.5">
          <WhatsAppToggleRow
            label="Mostrar minhas mensagens do WhatsApp"
            checked={config.showMessagesInNotch}
            onChange={(next) => void updateConfig({ showMessagesInNotch: next })}
          />
          <WhatsAppToggleRow
            label="Marcar como lida ao abrir uma conversa"
            checked={config.markReadOnOpen}
            onChange={(next) => void updateConfig({ markReadOnOpen: next })}
          />
          <WhatsAppToggleRow
            label="Iniciar GOWA automaticamente"
            checked={config.autoStartGowa}
            onChange={(next) => void updateConfig({ autoStartGowa: next })}
          />
        </div>

        {/* Guia imediato quando o GOWA ainda não está instalado/rodando no PC */}
        {gowaNeedsSetup && !gowaStatus.connected && (
          <div
            data-testid="whatsapp-gowa-setup-guide"
            className="flex flex-col gap-3 rounded-2xl bg-[#111118] p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Terminal className="h-4 w-4 text-amber-300" />
                <p className="text-[13px] font-semibold text-white">
                  Gateway GOWA ainda não está rodando neste PC
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleModeChange("desktop")}
                className="rounded-full bg-white/[0.08] px-3 py-1 text-[11px] font-medium text-white/85 hover:bg-white/[0.15]"
              >
                Usar WhatsApp Desktop sem GOWA
              </button>
            </div>

            <p className="text-[12px] leading-relaxed text-white/60">
              Para listar mensagens não lidas e responder direto na Ilha, baixe o executável{" "}
              <strong className="text-white/85">GOWA para Windows</strong> (open-source) e salve em{" "}
              <code className="text-white/80">%LOCALAPPDATA%\Sexta-Feira\gowa\gowa.exe</code> (ou
              informe o caminho abaixo) — ou suba em 1 linha via Docker:
            </p>

            <div className="flex items-center gap-2 rounded-xl bg-[#09090E] px-3 py-2">
              <code className="min-w-0 flex-1 truncate font-mono text-[11px] text-emerald-300">
                {dockerCommand}
              </code>
              <button
                type="button"
                onClick={handleCopyDockerCmd}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/[0.1] px-2.5 py-1 text-[10.5px] font-medium text-white hover:bg-white/[0.18]"
              >
                <Copy className="h-3 w-3" />
                {copiedCmd ? "Copiado!" : "Copiar"}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={syncingGowa}
                onClick={() => void installAndConnectGowa()}
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#25D366] px-4 text-[11.5px] font-semibold text-[#04140A] hover:brightness-105 active:scale-95 disabled:opacity-45"
              >
                <Download className="h-3.5 w-3.5" />
                {syncingGowa ? "Instalando GOWA..." : "Instalar GOWA automaticamente (1 clique)"}
              </button>
              <button
                type="button"
                onClick={() =>
                  void openExternalUrl(
                    "https://github.com/aldinokemal/go-whatsapp-web-multidevice/releases/latest"
                  )
                }
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/[0.1] px-3.5 text-[11.5px] font-medium text-white hover:bg-white/[0.16] active:scale-95"
              >
                <ExternalLink className="h-3 w-3" />
                Baixar manual (GitHub)
              </button>
              <button
                type="button"
                onClick={() => void connectGowa()}
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/[0.1] px-3.5 text-[11.5px] font-medium text-white hover:bg-white/[0.16] active:scale-95"
              >
                <RefreshCw className="h-3 w-3" />
                Tentar conectar novamente
              </button>
            </div>
          </div>
        )}

        {/* QR Code de pareamento GOWA quando solicitado */}
        {qrData?.qrLink && !gowaStatus.connected && (
          <div
            data-testid="whatsapp-qr-panel"
            className={`flex flex-wrap items-center gap-4 rounded-2xl bg-[#111118] p-4 transition-opacity duration-200 ${
              loadingQr ? "opacity-65" : "opacity-100"
            }`}
          >
            <img
              src={qrData.qrLink}
              alt="QR Code de pareamento WhatsApp GOWA"
              className="h-36 w-36 shrink-0 rounded-xl bg-white p-1.5"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#22C55E]" />
                <p className="text-[13.5px] font-semibold text-white">
                  Escaneie com o WhatsApp do celular
                </p>
              </div>
              <p className="text-[12px] leading-relaxed text-white/60">
                Abra <strong>WhatsApp → Dispositivos conectados → Conectar dispositivo</strong> e
                aponte a câmera para o código ao lado. Assim que ler, a Sexta-Feira conecta
                sozinha (expira em ~{qrData.qrDurationSec}s).
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  disabled={loadingQr}
                  onClick={() => void requestQrLogin()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/[0.1] px-3.5 text-[11.5px] font-medium text-white hover:bg-white/[0.16] active:scale-95 disabled:opacity-60"
                >
                  <RefreshCw className={`h-3 w-3 ${loadingQr ? "animate-spin" : ""}`} />
                  Gerar novo QR Code
                </button>
              </div>
            </div>
          </div>
        )}

        {(feedback || errorMessage) && (
          <div
            data-testid="whatsapp-hub-feedback"
            className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-[12.5px] transition-colors duration-200 ${
              errorMessage
                ? "bg-amber-500/16 text-amber-100"
                : "bg-emerald-500/16 text-emerald-100"
            }`}
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{errorMessage || feedback}</span>
            </div>
            <button
              type="button"
              onClick={clearFeedback}
              className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] hover:bg-white/20"
            >
              Ok
            </button>
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        {/* Coluna Esquerda: Envio Rápido + Histórico */}
        <div className="flex flex-col gap-5">
          <section className="flex flex-col gap-4 rounded-3xl bg-[#181820] p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <WhatsAppIcon className="h-4 w-4 text-[#25D366]" />
                <h3 className="text-[14px] font-semibold text-white">Enviar mensagem</h3>
              </div>
              <div className="flex items-center gap-1 rounded-full bg-[#0D0D13] p-1">
                {(
                  [
                    { id: "gowa", label: "GOWA" },
                    { id: "desktop", label: "Desktop" },
                    { id: "web", label: "Web" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleModeChange(item.id)}
                    aria-pressed={config.mode === item.id}
                    className={`rounded-full px-3 py-1 text-[11px] font-medium transition-colors ${
                      config.mode === item.id
                        ? "bg-[#25D366] text-[#04140A]"
                        : "text-white/60 hover:text-white"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={(e) => void handleSend(e)} className="flex flex-col gap-3">
              <input
                type="text"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                placeholder="Nome do contato salvo ou DDD + número (ex.: 11 99999-8888)"
                aria-label="Destinatário WhatsApp"
                className="rounded-xl bg-[#0D0D13] px-3.5 py-2.5 text-[13px] text-white placeholder-white/40 outline-none focus:bg-[#0A0A10]"
              />

              <textarea
                rows={3}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder="Digite sua mensagem..."
                aria-label="Texto da mensagem WhatsApp"
                className="resize-none rounded-xl bg-[#0D0D13] px-3.5 py-2.5 text-[13px] text-white placeholder-white/40 outline-none focus:bg-[#0A0A10]"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {WHATSAPP_QUICK_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl}
                      type="button"
                      onClick={() => setMessageText(tpl)}
                      className="rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] text-white/70 transition-colors hover:bg-white/[0.12] hover:text-white"
                    >
                      {tpl}
                    </button>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={sending || !recipient.trim() || !messageText.trim()}
                  className="inline-flex h-9 items-center gap-2 rounded-full bg-[#25D366] px-4 text-[12.5px] font-semibold text-[#04140A] transition-transform hover:scale-[1.02] active:scale-95 disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" />
                  {sending ? "Enviando..." : "Enviar WhatsApp"}
                </button>
              </div>
            </form>
          </section>

          {/* Histórico recente */}
          <section className="flex flex-col gap-3 rounded-3xl bg-[#181820] p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-semibold text-white">Histórico recente</h3>
              <span className="text-[11px] text-white/45">{messages.length} registro(s)</span>
            </div>

            {messages.length === 0 ? (
              <p className="rounded-2xl bg-[#0D0D13]/70 px-4 py-6 text-center text-[12.5px] text-white/45">
                Nenhuma mensagem enviada ainda. Use o formulário acima, a Ilha ou peça à Sexta-Feira.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {messages.slice(0, 8).map((msg) => (
                  <div
                    key={msg.id}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-[#0D0D13]/85 px-3.5 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[12.5px] font-semibold text-white">
                          {msg.contactName}
                        </span>
                        <span
                          className={`rounded-full px-2 py-px text-[9.5px] font-medium ${
                            msg.status === "sent"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : msg.status === "failed"
                                ? "bg-rose-500/20 text-rose-300"
                                : "bg-white/[0.08] text-white/70"
                          }`}
                        >
                          {msg.status === "sent"
                            ? "Enviado"
                            : msg.status === "failed"
                              ? "Falhou"
                              : "Aberto no app"}
                        </span>
                      </div>
                      <p className="truncate text-[12px] text-white/65">{msg.body}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setRecipient(msg.contactName);
                        setMessageText(msg.body);
                      }}
                      className="shrink-0 rounded-full bg-white/[0.07] px-2.5 py-1 text-[10.5px] text-white/80 hover:bg-white/[0.14] hover:text-white"
                    >
                      Reusar
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Coluna Direita: Contatos + Configuração do Gateway GOWA */}
        <div className="flex flex-col gap-5">
          <section className="flex flex-col gap-3.5 rounded-3xl bg-[#181820] p-5">
            <h3 className="text-[14px] font-semibold text-white">Contatos salvos</h3>

            <form onSubmit={(e) => void handleAddContact(e)} className="flex flex-col gap-2">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Nome (ex.: Mãe, João)"
                  aria-label="Nome do contato WhatsApp"
                  className="rounded-xl bg-[#0D0D13] px-3 py-2 text-[12.5px] text-white placeholder-white/40 outline-none"
                />
                <input
                  type="text"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="DDD + número"
                  aria-label="Telefone do contato WhatsApp"
                  className="rounded-xl bg-[#0D0D13] px-3 py-2 text-[12.5px] text-white placeholder-white/40 outline-none"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Observação opcional"
                  aria-label="Observação do contato"
                  className="min-w-0 flex-1 rounded-xl bg-[#0D0D13] px-3 py-2 text-[12px] text-white placeholder-white/40 outline-none"
                />
                <button
                  type="submit"
                  disabled={!newName.trim() || !newPhone.trim()}
                  aria-label="Salvar contato WhatsApp"
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 text-[12px] font-semibold text-[#08080D] hover:bg-white/90 active:scale-95 disabled:opacity-35"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Salvar
                </button>
              </div>
            </form>

            <div className="flex flex-col gap-2">
              {contacts.length === 0 ? (
                <p className="rounded-2xl bg-[#0D0D13]/70 px-4 py-5 text-center text-[12px] text-white/45">
                  Salve contatos frequentes para encontrá-los instantaneamente na pesquisa da Ilha.
                </p>
              ) : (
                contacts.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-[#0D0D13]/85 px-3.5 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => setRecipient(c.name)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-[13px] font-semibold text-white hover:underline">
                        {c.name}
                      </p>
                      <p className="truncate text-[11px] text-white/50">
                        {formatWhatsAppPhoneDisplay(c.phone)}
                        {c.notes ? ` · ${c.notes}` : ""}
                      </p>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void toggleFavorite(c.id, !c.favorite)}
                        aria-label={
                          c.favorite
                            ? `Remover ${c.name} dos favoritos`
                            : `Favoritar ${c.name}`
                        }
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.06] text-white/65 hover:bg-white/[0.12] hover:text-amber-300"
                      >
                        <Star
                          className={`h-3.5 w-3.5 ${
                            c.favorite ? "fill-amber-400 text-amber-400" : ""
                          }`}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => void removeContact(c.id)}
                        aria-label={`Excluir contato ${c.name}`}
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.06] text-white/55 hover:bg-rose-500/20 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Endereço e credenciais opcionais do Gateway GOWA */}
          <section className="flex flex-col gap-3 rounded-3xl bg-[#181820] p-5">
            <div className="flex items-center gap-2">
              <Settings2 className="h-4 w-4 text-[#25D366]" />
              <h3 className="text-[13.5px] font-semibold text-white">Servidor GOWA Local</h3>
            </div>
            <p className="text-[11.5px] leading-relaxed text-white/55">
              Endereço do gateway open-source <code className="text-white/80">go-whatsapp-web-multidevice</code>{" "}
              (padrão <code className="text-white/80">http://localhost:3000</code>).
            </p>

            <form onSubmit={(e) => void handleSaveGowaConfig(e)} className="flex flex-col gap-2">
              <input
                type="text"
                value={gowaUrl}
                onChange={(e) => setGowaUrl(e.target.value)}
                placeholder="URL do GOWA (ex.: http://localhost:3000)"
                aria-label="URL do servidor GOWA"
                className="rounded-xl bg-[#0D0D13] px-3 py-2 text-[12px] text-white placeholder-white/40 outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={gowaUsername}
                  onChange={(e) => setGowaUsername(e.target.value)}
                  placeholder="Usuário Basic Auth (opcional)"
                  aria-label="Usuário Basic Auth GOWA"
                  className="rounded-xl bg-[#0D0D13] px-3 py-2 text-[12px] text-white placeholder-white/40 outline-none"
                />
                <input
                  type="password"
                  value={gowaPassword}
                  onChange={(e) => setGowaPassword(e.target.value)}
                  placeholder="Senha (opcional)"
                  aria-label="Senha Basic Auth GOWA"
                  className="rounded-xl bg-[#0D0D13] px-3 py-2 text-[12px] text-white placeholder-white/40 outline-none"
                />
              </div>
              <input
                type="text"
                value={gowaDeviceId}
                onChange={(e) => setGowaDeviceId(e.target.value)}
                placeholder="X-Device-Id (opcional para multi-dispositivo GOWA v8+)"
                aria-label="Device ID GOWA"
                className="rounded-xl bg-[#0D0D13] px-3 py-2 text-[12px] text-white placeholder-white/40 outline-none"
              />
              <input
                type="text"
                value={gowaBinaryPath}
                onChange={(e) => setGowaBinaryPath(e.target.value)}
                placeholder="Caminho do gowa.exe (opcional p/ início automático)"
                aria-label="Caminho do executável GOWA"
                className="rounded-xl bg-[#0D0D13] px-3 py-2 text-[12px] text-white placeholder-white/40 outline-none"
              />

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/[0.12] px-3.5 text-[11.5px] font-medium text-white hover:bg-white/[0.18] active:scale-95"
                >
                  Salvar & Testar GOWA
                </button>
              </div>
            </form>
            <p className="text-[11px] text-white/50">{gowaStatus.detail}</p>
          </section>
        </div>
      </div>
    </div>
  );
}
