import { useState } from "react";
import { motion } from "motion/react";
import { ArrowUpRight, ExternalLink, Send, Star } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/SolidIcons";
import type { WhatsAppContact, WhatsAppTransportMode } from "@/lib/whatsapp/whatsappDb";
import { WHATSAPP_QUICK_TEMPLATES } from "@/lib/whatsapp/whatsappService";

interface IslandWhatsAppViewProps {
  contacts: WhatsAppContact[];
  mode: WhatsAppTransportMode;
  sending: boolean;
  feedback: string | null;
  errorMessage: string | null;
  onSend: (recipient: string, message: string) => Promise<void>;
  onOpenApp: (target: "desktop" | "web") => void;
  onOpenHubWhatsApp: () => void;
}

export function IslandWhatsAppView({
  contacts,
  mode,
  sending,
  feedback,
  errorMessage,
  onSend,
  onOpenApp,
  onOpenHubWhatsApp,
}: IslandWhatsAppViewProps) {
  const [recipient, setRecipient] = useState("");
  const [message, setMessage] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const quickContacts = contacts.slice(0, 4);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!recipient.trim()) {
      setLocalError("Informe um contato salvo ou DDD + número.");
      return;
    }
    if (!message.trim()) {
      setLocalError("Digite a mensagem para enviar.");
      return;
    }
    try {
      await onSend(recipient.trim(), message.trim());
      setMessage("");
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Erro ao enviar pelo WhatsApp.");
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
      className="flex flex-col gap-2.5 rounded-2xl bg-[#212129] p-3.5 text-white"
      style={{
        backgroundImage:
          "radial-gradient(ellipse 85% 115% at 14% 25%, rgba(37, 211, 102, 0.22) 0%, rgba(37, 211, 102, 0.05) 52%, transparent 78%)",
      }}
    >
      {/* Cabeçalho compacto WhatsApp */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#25D366]/20 text-[#25D366]">
            <WhatsAppIcon className="h-4 w-4" />
          </span>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[13px] font-semibold tracking-[-0.015em] text-white">
                WhatsApp
              </span>
              <span className="rounded-full bg-white/[0.08] px-2 py-px text-[9.5px] font-medium text-white/75">
                {mode === "bridge" ? "Bridge API" : mode === "web" ? "Web" : "Desktop"}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onOpenApp("desktop")}
            title="Abrir WhatsApp Desktop"
            aria-label="Abrir WhatsApp Desktop"
            className="inline-flex h-7 items-center gap-1 rounded-full bg-white/[0.08] px-2.5 text-[10.5px] font-medium text-white/85 transition-colors hover:bg-white/[0.16] hover:text-white active:scale-95"
          >
            <ExternalLink className="h-3 w-3" />
            <span>App</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenApp("web")}
            title="Abrir WhatsApp Web"
            aria-label="Abrir WhatsApp Web"
            className="inline-flex h-7 items-center gap-1 rounded-full bg-white/[0.08] px-2.5 text-[10.5px] font-medium text-white/85 transition-colors hover:bg-white/[0.16] hover:text-white active:scale-95"
          >
            <span>Web</span>
          </button>

          <button
            type="button"
            onClick={onOpenHubWhatsApp}
            title="Abrir painel completo do WhatsApp no Hub"
            aria-label="Abrir painel completo do WhatsApp no Hub"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-[#25D366]/20 text-[#4ADE80] transition-colors hover:bg-[#25D366]/30 active:scale-95"
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Contatos favoritos / recentes em pílulas clicáveis */}
      {quickContacts.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {quickContacts.map((c) => {
            const active = recipient.trim().toLowerCase() === c.name.toLowerCase();
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setRecipient(c.name);
                  setLocalError(null);
                }}
                className={`inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-[10.5px] font-medium transition-colors active:scale-95 ${
                  active
                    ? "bg-[#25D366]/28 text-white"
                    : "bg-[#0A0A0F]/75 text-white/75 hover:bg-[#0A0A0F] hover:text-white"
                }`}
              >
                {c.favorite && <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />}
                <span className="max-w-[110px] truncate">{c.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Envio rápido: Contato/Número + Mensagem */}
      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-1.5">
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            placeholder="Contato ou DDD + número..."
            aria-label="Contato ou número do WhatsApp"
            className="w-[180px] shrink-0 rounded-xl bg-[#0A0A0F]/80 px-3 py-1.5 text-[12px] text-white placeholder-white/40 outline-none focus:bg-[#08080C]"
          />
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Escreva a mensagem rápida..."
            aria-label="Mensagem rápida do WhatsApp"
            className="min-w-0 flex-1 rounded-xl bg-[#0A0A0F]/80 px-3 py-1.5 text-[12px] text-white placeholder-white/40 outline-none focus:bg-[#08080C]"
          />
          <button
            type="submit"
            disabled={sending}
            aria-label="Enviar mensagem no WhatsApp"
            title="Enviar no WhatsApp"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#25D366] text-[#04140A] transition-transform hover:scale-105 active:scale-95 disabled:opacity-45"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Atalhos de mensagem rápida */}
        <div className="flex flex-wrap items-center gap-1 pt-0.5">
          {WHATSAPP_QUICK_TEMPLATES.map((tpl) => (
            <button
              key={tpl}
              type="button"
              onClick={() => setMessage(tpl)}
              className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] text-white/65 transition-colors hover:bg-white/[0.12] hover:text-white active:scale-95"
            >
              {tpl}
            </button>
          ))}
        </div>
      </form>

      {(localError || errorMessage || feedback) && (
        <p
          data-testid="island-whatsapp-feedback"
          className={`truncate text-[11px] ${
            localError || errorMessage ? "text-amber-200" : "text-emerald-300"
          }`}
        >
          {localError || errorMessage || feedback}
        </p>
      )}
    </motion.div>
  );
}
