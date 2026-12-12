import { useEffect, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Plus,
  RefreshCw,
  Send,
  Settings2,
  Star,
  Trash2,
  Wifi,
} from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/SolidIcons";
import { onWhatsAppChanged } from "@/lib/tauriBridge";
import type { WhatsAppTransportMode } from "@/lib/whatsapp/whatsappDb";
import {
  formatWhatsAppPhoneDisplay,
  openWhatsAppApp,
  testWhatsAppBridgeConnection,
  WHATSAPP_QUICK_TEMPLATES,
} from "@/lib/whatsapp/whatsappService";
import { useWhatsAppStore } from "@/stores/whatsappStore";

export function WhatsAppView() {
  const {
    contacts,
    messages,
    config,
    sending,
    feedback,
    errorMessage,
    hydrate,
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
  const [bridgeUrl, setBridgeUrl] = useState(config.bridgeUrl);
  const [bridgeInstance, setBridgeInstance] = useState(config.bridgeInstance);
  const [bridgeApiKey, setBridgeApiKey] = useState(config.bridgeApiKey);
  const [bridgeStatus, setBridgeStatus] = useState<string | null>(null);
  const [testingBridge, setTestingBridge] = useState(false);

  useEffect(() => {
    void hydrate();
    let unlisten: (() => void) | null = null;
    void onWhatsAppChanged(() => {
      void hydrate();
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      if (unlisten) unlisten();
    };
  }, [hydrate]);

  useEffect(() => {
    setBridgeUrl(config.bridgeUrl);
    setBridgeInstance(config.bridgeInstance);
    setBridgeApiKey(config.bridgeApiKey);
  }, [config.bridgeUrl, config.bridgeInstance, config.bridgeApiKey]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipient.trim() || !messageText.trim()) return;
    try {
      await sendMessage(recipient.trim(), messageText.trim());
      setMessageText("");
    } catch {
      // Erro já exibido via errorMessage da store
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

  const handleSaveBridge = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateConfig({
      mode: "bridge",
      bridgeUrl: bridgeUrl.trim() || "http://localhost:8080",
      bridgeInstance: bridgeInstance.trim() || "sexta-feira",
      bridgeApiKey: bridgeApiKey.trim(),
    });
  };

  const handleTestBridge = async () => {
    setTestingBridge(true);
    setBridgeStatus(null);
    try {
      const msg = await testWhatsAppBridgeConnection({
        mode: "bridge",
        bridgeUrl: bridgeUrl.trim() || "http://localhost:8080",
        bridgeInstance: bridgeInstance.trim() || "sexta-feira",
        bridgeApiKey: bridgeApiKey.trim(),
      });
      setBridgeStatus(msg);
    } catch (err) {
      setBridgeStatus(
        err instanceof Error ? err.message : "Não foi possível conectar ao servidor Bridge."
      );
    } finally {
      setTestingBridge(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 pb-8">
      {/* Cabeçalho hero soft sem bordas com iluminação ambiente verde WhatsApp */}
      <section
        className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-[#181820] p-6"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 70% 120% at 10% 50%, rgba(37, 211, 102, 0.2) 0%, transparent 72%)",
        }}
      >
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#25D366]/20 text-[#25D366]">
            <WhatsAppIcon className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-white">
              Central do WhatsApp
            </h2>
            <p className="text-[12.5px] text-white/60">
              Envio rápido na Ilha e no Hub via App Desktop, WhatsApp Web ou Evolution API Bridge.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void openWhatsAppApp("desktop")}
            className="inline-flex h-9 items-center gap-2 rounded-full bg-[#25D366] px-4 text-[12.5px] font-semibold text-[#04140A] transition-transform hover:scale-[1.02] active:scale-95"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Abrir WhatsApp Desktop
          </button>
          <button
            type="button"
            onClick={() => void openWhatsAppApp("web")}
            className="inline-flex h-9 items-center gap-2 rounded-full bg-white/[0.08] px-4 text-[12.5px] font-medium text-white/90 transition-colors hover:bg-white/[0.15] active:scale-95"
          >
            Abrir WhatsApp Web
          </button>
        </div>
      </section>

      {(feedback || errorMessage) && (
        <div
          data-testid="whatsapp-hub-feedback"
          className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-[12.5px] ${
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

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        {/* Coluna Esquerda: Envio Rápido + Histórico */}
        <div className="flex flex-col gap-5">
          <section className="flex flex-col gap-4 rounded-3xl bg-[#181820] p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-semibold text-white">Enviar mensagem</h3>
              <div className="flex items-center gap-1 rounded-full bg-[#0D0D13] p-1">
                {(
                  [
                    { id: "desktop", label: "Desktop" },
                    { id: "web", label: "Web" },
                    { id: "bridge", label: "Bridge" },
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
                Nenhuma mensagem enviada ainda. Use o formulário acima ou peça à Sexta-Feira no chat.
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

        {/* Coluna Direita: Contatos Favoritos + Configuração Bridge */}
        <div className="flex flex-col gap-5">
          <section className="flex flex-col gap-3.5 rounded-3xl bg-[#181820] p-5">
            <h3 className="text-[14px] font-semibold text-white">Contatos rápidos</h3>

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
                  placeholder="Observação opcional (ex.: Trabalho)"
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
                  Salve contatos frequentes para selecionar em 1 clique na Ilha e por comando de voz.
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

          {/* Configuração opcional Evolution API / Bridge local */}
          <section className="flex flex-col gap-3 rounded-3xl bg-[#181820] p-5">
            <div className="flex items-center gap-2">
              <Settings2 className="h-4 w-4 text-[#25D366]" />
              <h3 className="text-[13.5px] font-semibold text-white">
                Bridge / Evolution API (Opcional)
              </h3>
            </div>
            <p className="text-[11.5px] leading-relaxed text-white/55">
              Para enviar mensagens em segundo plano sem abrir a janela do WhatsApp, conecte uma
              instância local compatível com Evolution API.
            </p>

            <form onSubmit={(e) => void handleSaveBridge(e)} className="flex flex-col gap-2">
              <input
                type="text"
                value={bridgeUrl}
                onChange={(e) => setBridgeUrl(e.target.value)}
                placeholder="URL base (ex.: http://localhost:8080)"
                aria-label="URL da Bridge WhatsApp"
                className="rounded-xl bg-[#0D0D13] px-3 py-2 text-[12px] text-white placeholder-white/40 outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={bridgeInstance}
                  onChange={(e) => setBridgeInstance(e.target.value)}
                  placeholder="Instância"
                  aria-label="Nome da instância Bridge"
                  className="rounded-xl bg-[#0D0D13] px-3 py-2 text-[12px] text-white placeholder-white/40 outline-none"
                />
                <input
                  type="password"
                  value={bridgeApiKey}
                  onChange={(e) => setBridgeApiKey(e.target.value)}
                  placeholder="API Key"
                  aria-label="API Key da Bridge"
                  className="rounded-xl bg-[#0D0D13] px-3 py-2 text-[12px] text-white placeholder-white/40 outline-none"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/[0.12] px-3.5 text-[11.5px] font-medium text-white hover:bg-white/[0.18] active:scale-95"
                >
                  Salvar Bridge
                </button>
                <button
                  type="button"
                  disabled={testingBridge}
                  onClick={() => void handleTestBridge()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/[0.06] px-3.5 text-[11.5px] font-medium text-white/80 hover:bg-white/[0.12] hover:text-white active:scale-95 disabled:opacity-45"
                >
                  {testingBridge ? (
                    <RefreshCw className="h-3 w-3 animate-spin" />
                  ) : (
                    <Wifi className="h-3 w-3" />
                  )}
                  Testar conexão
                </button>
              </div>
            </form>

            {bridgeStatus && (
              <p className="text-[11.5px] text-white/75">{bridgeStatus}</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
