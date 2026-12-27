import {
  AlertTriangle,
  Bell,
  Brain,
  Camera,
  CheckCircle2,
  ClipboardPaste,
  CloudSun,
  Cpu,
  Database,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Laptop,
  Loader2,
  LogOut,
  MapPin,
  Moon,
  Navigation,
  PlugZap,
  Power,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Sun,
  Sunrise,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { LiquidGlassButton } from "@/components/ui/LiquidGlassButton";
import { UserAvatar } from "@/components/ui/UserAvatar";
import type { AuthUserPublic } from "@/lib/auth/authService";
import type { WeatherSnapshot } from "@/lib/weatherService";
import {
  AI_PROVIDER_ORDER,
  AI_PROVIDER_PRESETS,
  THINKING_LEVEL_META,
  THINKING_LEVEL_ORDER,
  type AiConfig,
  type AiProviderId,
} from "@/lib/ai/aiConfig";
import type { AiConnectionTestResult } from "@/lib/ai/cloudAiEngine";
import type { FREE_KEY_PORTALS, LocalAiServerInfo } from "@/lib/ai/aiExpressConnect";
import type { DashboardCounts } from "@/lib/database";
import { soundEngine } from "@/lib/soundEngine";
import type { HubTabId } from "@/lib/tauriBridge";
import { type AssistantMode, useAssistantStore } from "@/stores/assistantStore";
import { InicioBentoDashboard } from "./InicioBentoDashboard";
import { MascotCustomizerStudio } from "./MascotCustomizerStudio";

interface SharedViewProps {
  counts: DashboardCounts;
  onNavigate: (tab: HubTabId) => void;
}

export function InicioView({
  counts,
  autostartEnabled,
  assistantMode,
  userName,
  onNavigate,
  onDataChanged,
}: SharedViewProps & {
  autostartEnabled: boolean;
  assistantMode: AssistantMode;
  userName?: string | null;
  onDataChanged?: () => Promise<void> | void;
}) {
  const muted = useAssistantStore((s) => s.muted);
  const [showCustomizer, setShowCustomizer] = useState(false);

  return (
    <div style={{ perspective: 1400 }} className="mx-auto w-full max-w-[1440px]">
      <AnimatePresence mode="wait" initial={false}>
        {showCustomizer ? (
          <motion.div
            key="inicio-customizer"
            data-testid="inicio-customizer-panel"
            initial={{ opacity: 0, x: 96, rotateY: 26, rotateZ: 2.8, scale: 0.94 }}
            animate={{ opacity: 1, x: 0, rotateY: 0, rotateZ: 0, scale: 1 }}
            exit={{ opacity: 0, x: 96, rotateY: 26, rotateZ: 2.8, scale: 0.94 }}
            transition={{ duration: 0.34, ease: [0.23, 1, 0.32, 1] }}
            style={{ transformOrigin: "right center" }}
          >
            <MascotCustomizerStudio
              onBack={() => {
                soundEngine.play("close", muted);
                setShowCustomizer(false);
              }}
            />
          </motion.div>
        ) : (
          <motion.div
            key="inicio-overview"
            data-testid="inicio-overview-panel"
            initial={{ opacity: 0, x: -96, rotateY: -26, rotateZ: -2.8, scale: 0.94 }}
            animate={{ opacity: 1, x: 0, rotateY: 0, rotateZ: 0, scale: 1 }}
            exit={{ opacity: 0, x: -96, rotateY: -26, rotateZ: -2.8, scale: 0.94 }}
            transition={{ duration: 0.34, ease: [0.23, 1, 0.32, 1] }}
            style={{ transformOrigin: "left center" }}
          >
            <InicioBentoDashboard
              counts={counts}
              autostartEnabled={autostartEnabled}
              assistantMode={assistantMode}
              userName={userName}
              onOpenCustomizer={() => {
                soundEngine.play("open", muted);
                setShowCustomizer(true);
              }}
              onNavigate={onNavigate}
              onDataChanged={onDataChanged}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

interface ConfiguracoesViewProps {
  counts: DashboardCounts;
  autostartEnabled: boolean;
  autostartBusy: boolean;
  autostartFeedback: string | null;
  autostartWarning?: string | null;
  authUser?: AuthUserPublic | null;
  avatarBusy?: boolean;
  avatarFeedback?: { kind: "ok" | "error"; text: string } | null;
  onChangeProfilePhoto?: (file: File) => void;
  onResetProfilePhoto?: () => void;
  weatherSnapshot?: WeatherSnapshot | null;
  weatherBusy?: boolean;
  weatherFeedback?: { kind: "ok" | "error"; text: string } | null;
  onApplyWeatherLocation?: () => void;
  onDetectWeatherLocation?: () => void;
  onLogout?: () => void;
  onOpenLogin?: () => void;
  muted: boolean;
  morningBriefingEnabled: boolean;
  assistantMode: AssistantMode;
  aiConfig: AiConfig;
  aiSaveFeedback: string | null;
  aiTesting: boolean;
  aiTestResult: AiConnectionTestResult | null;
  aiHistoryCount: number;
  openRouterBusy: boolean;
  detectingLocalAi: boolean;
  localAiServers: LocalAiServerInfo[];
  notificationFeedback: string | null;
  onToggleAutostart: () => void;
  onToggleMuted: () => void;
  onToggleMorningBriefing: () => void;
  onChangeMode: (mode: AssistantMode) => void;
  onUpdateAiConfig: (partial: Partial<AiConfig>) => void;
  onSaveAiConfig: () => void;
  onTestAiConnection: () => void;
  onConnectOpenRouter: () => void;
  onDetectLocalAi: () => void;
  onSelectLocalAiModel: (server: LocalAiServerInfo, model: string) => void;
  onPasteAndConnectKey: () => void;
  onOpenFreeKeyPortal: (portal: keyof typeof FREE_KEY_PORTALS) => void;
  onClearAiHistory: () => void;
  onTestNotification: () => void;
}

const CUSTOM_PROVIDER_QUICK_PRESETS = [
  { label: "Ollama", baseUrl: "http://localhost:11434/v1", model: "qwen2.5:14b" },
  { label: "Groq", baseUrl: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile" },
  { label: "DeepSeek", baseUrl: "https://api.deepseek.com/v1", model: "deepseek-chat" },
  { label: "OpenRouter", baseUrl: "https://openrouter.ai/api/v1", model: "openai/gpt-4.1-mini" },
] as const;

export function ConfiguracoesView({
  counts,
  autostartEnabled,
  autostartBusy,
  autostartFeedback,
  autostartWarning,
  authUser,
  avatarBusy = false,
  avatarFeedback = null,
  onChangeProfilePhoto,
  onResetProfilePhoto,
  weatherSnapshot = null,
  weatherBusy = false,
  weatherFeedback = null,
  onApplyWeatherLocation,
  onDetectWeatherLocation,
  onLogout,
  onOpenLogin,
  muted,
  morningBriefingEnabled,
  assistantMode,
  aiConfig,
  aiSaveFeedback,
  aiTesting,
  aiTestResult,
  aiHistoryCount,
  openRouterBusy,
  detectingLocalAi,
  localAiServers,
  notificationFeedback,
  onToggleAutostart,
  onToggleMuted,
  onToggleMorningBriefing,
  onChangeMode,
  onUpdateAiConfig,
  onSaveAiConfig,
  onTestAiConnection,
  onConnectOpenRouter,
  onDetectLocalAi,
  onSelectLocalAiModel,
  onPasteAndConnectKey,
  onOpenFreeKeyPortal,
  onClearAiHistory,
  onTestNotification,
}: ConfiguracoesViewProps) {
  const [showApiKey, setShowApiKey] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const currentPreset = AI_PROVIDER_PRESETS[aiConfig.provider];

  const handleSelectProvider = (nextProvider: AiProviderId) => {
    onUpdateAiConfig({
      provider: nextProvider,
      model: AI_PROVIDER_PRESETS[nextProvider].defaultModel,
    });
  };
  return (
    <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5">
      <div className="border-b border-white/[0.07] pb-4">
        <h2 className="text-xl font-semibold tracking-[-0.025em] text-[#F4F4F8]">
          Configurações do Sistema
        </h2>
        <p className="mt-1 text-[13px] text-[#8E8EA6]">
          Preferências salvas localmente no SQLite e sincronizadas em tempo real com a Ilha Dinâmica.
        </p>
      </div>

      {/* Conta, Sessao e Foto de Perfil */}
      <section
        data-testid="profile-settings-card"
        className="flex flex-col gap-4 rounded-2xl border border-white/[0.07] bg-[#111119] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <UserAvatar
              name={authUser?.name ?? "Sexta-Feira"}
              avatarUrl={authUser?.avatarUrl}
              size="lg"
              testId="settings-user-avatar"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[14.5px] font-semibold text-[#F4F4F8]">
                  {authUser ? authUser.name : "Conta e Login único"}
                </p>
                {authUser && (
                  <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[10.5px] font-medium text-[#B8B8CE]">
                    {authUser.avatarSource === "custom"
                      ? "Foto personalizada"
                      : authUser.avatarSource === "email"
                        ? "Foto do e-mail"
                        : "Iniciais"}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[12.5px] text-[#8888A0]">
                {authUser
                  ? `${authUser.email} · Usa a foto da conta de e-mail automaticamente ou uma imagem personalizada.`
                  : "Crie sua conta local ou entre com Google para sincronizar sua foto de perfil."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onChangeProfilePhoto && (
              <>
                <input
                  ref={avatarInputRef}
                  data-testid="profile-photo-file-input"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) onChangeProfilePhoto(file);
                  }}
                />
                <button
                  type="button"
                  disabled={avatarBusy}
                  onClick={() => avatarInputRef.current?.click()}
                  className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-violet-500/18 px-3.5 text-[12px] font-medium text-violet-100 transition-colors hover:bg-violet-500/30 disabled:opacity-50"
                >
                  {avatarBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Camera className="h-3.5 w-3.5" />
                  )}
                  <span>{avatarBusy ? "Salvando..." : "Alterar foto"}</span>
                </button>
              </>
            )}

            {authUser?.avatarSource === "custom" && onResetProfilePhoto && (
              <button
                type="button"
                disabled={avatarBusy}
                onClick={onResetProfilePhoto}
                className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-white/[0.06] px-3.5 text-[12px] font-medium text-[#D6D6E8] transition-colors hover:bg-white/[0.12] disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>
                  {authUser.emailAvatarUrl ? "Usar foto do e-mail" : "Remover foto"}
                </span>
              </button>
            )}

            {authUser && onLogout ? (
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-rose-500/14 px-4 text-[12px] font-medium text-rose-200 transition-colors hover:bg-rose-500/24"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sair da conta</span>
              </button>
            ) : onOpenLogin ? (
              <button
                type="button"
                onClick={onOpenLogin}
                className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-violet-500/18 px-4 text-[12px] font-medium text-violet-200 transition-colors hover:bg-violet-500/28"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Entrar / Criar conta</span>
              </button>
            ) : null}
          </div>
        </div>

        {avatarFeedback && (
          <p
            role="status"
            className={`text-[12px] ${
              avatarFeedback.kind === "ok" ? "text-emerald-300" : "text-rose-300"
            }`}
          >
            {avatarFeedback.text}
          </p>
        )}
      </section>

      {/* Sistema e Windows */}
      <section className="flex flex-col divide-y divide-white/[0.06] rounded-2xl border border-white/[0.07] bg-[#111119]">
        <div className="flex items-center justify-between gap-4 p-5">
          <div className="flex items-start gap-3.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
              <Power className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[14px] font-medium text-[#F4F4F8]">Iniciar com o Windows</p>
              <p
                className={`mt-0.5 text-[12.5px] ${
                  autostartFeedback?.startsWith("Não foi possível")
                    ? "text-rose-300"
                    : autostartWarning && !autostartFeedback
                      ? "text-amber-300"
                      : "text-[#8888A0]"
                }`}
              >
                {autostartFeedback ??
                  autostartWarning ??
                  "Mantém a Ilha Dinâmica leve no topo da tela e na bandeja do sistema desde o boot."}
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={autostartEnabled}
            disabled={autostartBusy}
            onClick={onToggleAutostart}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-150 disabled:opacity-50 ${
              autostartEnabled ? "bg-violet-500" : "bg-white/15"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full bg-white transition-transform duration-150 ${
                autostartEnabled ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 p-5">
          <div className="flex items-start gap-3.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300">
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </div>
            <div>
              <p className="text-[14px] font-medium text-[#F4F4F8]">Efeitos sonoros da Ilha</p>
              <p className="mt-0.5 text-[12.5px] text-[#8888A0]">
                Micro-sons sutis ao abrir, recolher, alternar estados e receber lembretes.
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={!muted}
            onClick={onToggleMuted}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-150 ${
              !muted ? "bg-violet-500" : "bg-white/15"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full bg-white transition-transform duration-150 ${
                !muted ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 p-5">
          <div className="flex items-start gap-3.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300">
              <Sunrise className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[14px] font-medium text-[#F4F4F8]">
                Resumo proativo ao iniciar o app
              </p>
              <p className="mt-0.5 text-[12.5px] text-[#8888A0]">
                A Sexta-Feira pergunta automaticamente se você quer um resumo do dia (clima,
                agenda, treinos, finanças e mensagens) logo ao abrir.
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-label="Resumo proativo ao iniciar o app"
            aria-checked={morningBriefingEnabled}
            onClick={onToggleMorningBriefing}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-150 ${
              morningBriefingEnabled ? "bg-violet-500" : "bg-white/15"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full bg-white transition-transform duration-150 ${
                morningBriefingEnabled ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="flex items-start gap-3.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300">
              <Bell className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[14px] font-medium text-[#F4F4F8]">Notificações nativas do Windows</p>
              <p className="mt-0.5 text-[12.5px] text-[#8888A0]">
                {notificationFeedback ?? "Envie uma notificação de teste para validar as permissões."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onTestNotification}
            className="rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2 text-[12.5px] font-medium text-[#E8E8F2] transition-colors duration-150 hover:bg-white/[0.1] active:scale-95"
          >
            Testar notificação
          </button>
        </div>
      </section>

      {/* Modo de Inteligencia Hibrida (Sem IA + IA na Nuvem estilo Antigravity) */}
      <section className="flex flex-col gap-4 rounded-2xl border border-white/[0.07] bg-[#111119] p-5">
        <div>
          <p className="text-[14.5px] font-semibold text-[#F4F4F8]">
            Inteligência Híbrida do Sexta-Feira
          </p>
          <p className="mt-0.5 text-[12.5px] text-[#8888A0]">
            Alterne a qualquer momento entre o motor local gratuito (estilo Alexa) e IA na Nuvem com
            provedor, modelo, nível de pensamento e tool calling nos módulos locais.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onChangeMode("no-ai")}
            className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors duration-150 ${
              assistantMode === "no-ai"
                ? "border-sky-400/50 bg-sky-500/10"
                : "border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.05]"
            }`}
          >
            <Cpu className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
            <div>
              <p className="text-[13.5px] font-medium text-[#F4F4F8]">Sem IA (Estilo Alexa)</p>
              <p className="mt-0.5 text-[12px] text-[#8C8CA4]">
                Gratuito e instantâneo: clima Open-Meteo, hora, timers, cálculos e ações locais.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onChangeMode("cloud-ai")}
            className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors duration-150 ${
              assistantMode === "cloud-ai"
                ? "border-violet-400/50 bg-violet-500/12"
                : "border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.05]"
            }`}
          >
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-violet-300" />
            <div>
              <p className="text-[13.5px] font-medium text-[#F4F4F8]">IA na Nuvem (Antigravity)</p>
              <p className="mt-0.5 text-[12px] text-[#8C8CA4]">
                Escolha provedor, modelo e nível de pensamento integrado a Agenda, Treinos e Financeiro.
              </p>
            </div>
          </button>
        </div>

        {/* Conexão Expressa (OpenRouter 1-clique, Ollama/LM Studio local, Colar e conectar) */}
        <div
          data-testid="ai-express-connect-card"
          className="flex flex-col gap-3 rounded-2xl bg-[#161622] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[13px] font-semibold text-[#F4F4F8]">
                Conexão Expressa (sem complicação)
              </p>
              <p className="text-[11.5px] text-[#8E8EA6]">
                Entre em 1 clique pelo OpenRouter (modelos grátis), detecte IA local no PC ou cole
                sua chave para detectar o provedor automaticamente.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onOpenFreeKeyPortal("gemini")}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-[#D4D4E4] transition-colors hover:bg-white/[0.12]"
              >
                <ExternalLink className="h-3 w-3 text-violet-300" />
                <span>Chave grátis Gemini</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenFreeKeyPortal("groq")}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-[#D4D4E4] transition-colors hover:bg-white/[0.12]"
              >
                <ExternalLink className="h-3 w-3 text-emerald-300" />
                <span>Chave grátis Groq</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <LiquidGlassButton
              variant="accent"
              disabled={openRouterBusy}
              onClick={onConnectOpenRouter}
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12px] font-semibold"
            >
              {openRouterBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>
                {openRouterBusy ? "Aguardando navegador..." : "Conectar OpenRouter (1 clique)"}
              </span>
            </LiquidGlassButton>

            <LiquidGlassButton
              variant="emerald"
              disabled={aiTesting}
              onClick={onPasteAndConnectKey}
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12px] font-medium"
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              <span>Colar chave e conectar</span>
            </LiquidGlassButton>

            <LiquidGlassButton
              variant="clear"
              disabled={detectingLocalAi}
              onClick={onDetectLocalAi}
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-medium"
            >
              {detectingLocalAi ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Laptop className="h-3.5 w-3.5 text-sky-300" />
              )}
              <span>{detectingLocalAi ? "Procurando..." : "Detectar Ollama / LM Studio"}</span>
            </LiquidGlassButton>
          </div>

          {localAiServers.length > 0 && (
            <div className="flex flex-col gap-2 rounded-xl bg-[#101018] p-3">
              {localAiServers.map((srv) => (
                <div key={srv.id} className="flex flex-wrap items-center gap-2">
                  <span className="text-[11.5px] font-semibold text-sky-300">{srv.label}:</span>
                  {srv.models.slice(0, 6).map((m) => (
                    <button
                      key={`${srv.id}-${m}`}
                      type="button"
                      onClick={() => onSelectLocalAiModel(srv, m)}
                      className="cursor-pointer rounded-full bg-sky-500/14 px-2.5 py-1 text-[11px] font-medium text-sky-200 transition-colors hover:bg-sky-500/26"
                    >
                      {m}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Configuracoes de Provedor, Modelo, Pensamento, Clima e Voz */}
        <div className="grid grid-cols-1 gap-3.5 rounded-xl border border-white/[0.06] bg-[#0B0B12] p-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className="text-[11.5px] font-medium text-[#9898AD]">Provedor de IA</span>
            <select
              aria-label="Provedor de IA"
              value={aiConfig.provider}
              onChange={(e) => handleSelectProvider(e.target.value as AiProviderId)}
              className="rounded-xl border border-white/[0.08] bg-[#12121B] px-3 py-2 text-[12.5px] text-[#F4F4F8] outline-none focus:border-violet-400/50"
            >
              {AI_PROVIDER_ORDER.map((id) => (
                <option key={id} value={id}>
                  {AI_PROVIDER_PRESETS[id].label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[11.5px] font-medium text-[#9898AD]">Modelo</span>
            {aiConfig.provider === "custom" ? (
              <input
                type="text"
                aria-label="Nome do modelo customizado"
                value={aiConfig.model}
                onChange={(e) => onUpdateAiConfig({ model: e.target.value })}
                placeholder="ex.: llama-3.3-70b-versatile"
                className="rounded-xl border border-white/[0.08] bg-[#12121B] px-3 py-2 text-[12.5px] text-[#F4F4F8] outline-none focus:border-violet-400/50"
              />
            ) : (
              <select
                aria-label="Modelo de IA"
                value={aiConfig.model}
                onChange={(e) => onUpdateAiConfig({ model: e.target.value })}
                className="rounded-xl border border-white/[0.08] bg-[#12121B] px-3 py-2 text-[12.5px] text-[#F4F4F8] outline-none focus:border-violet-400/50"
              >
                {currentPreset.models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            )}
          </label>

          {/* Nivel de pensamento (Thinking / Reasoning) */}
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#9898AD]">
              <Brain className="h-3.5 w-3.5 text-violet-300" />
              <span>Nível de Pensamento (Thinking / Reasoning)</span>
            </span>
            <div className="grid grid-cols-4 gap-2">
              {THINKING_LEVEL_ORDER.map((lvl) => {
                const active = aiConfig.thinkingLevel === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => onUpdateAiConfig({ thinkingLevel: lvl })}
                    className={`rounded-xl border px-3 py-2 text-[12px] font-medium transition-colors ${
                      active
                        ? "border-violet-400/55 bg-violet-500/20 text-[#F4F4F8]"
                        : "border-white/[0.07] bg-[#12121B] text-[#8E8EA6] hover:text-[#E4E4F0]"
                    }`}
                  >
                    {THINKING_LEVEL_META[lvl].label}
                  </button>
                );
              })}
            </div>
          </div>

          {aiConfig.provider === "custom" && (
            <div className="flex flex-col gap-2 sm:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11.5px] font-medium text-[#9898AD]">
                  Base URL OpenAI-Compatível
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {CUSTOM_PROVIDER_QUICK_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        onUpdateAiConfig({
                          customBaseUrl: preset.baseUrl,
                          model: preset.model,
                        })
                      }
                      className="cursor-pointer rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-medium text-[#D4D4E4] transition-colors hover:bg-violet-500/20 hover:text-violet-200"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="url"
                aria-label="Base URL OpenAI-Compatível"
                value={aiConfig.customBaseUrl}
                onChange={(e) => onUpdateAiConfig({ customBaseUrl: e.target.value })}
                placeholder="http://localhost:11434/v1"
                className="rounded-xl border border-white/[0.08] bg-[#12121B] px-3 py-2 text-[12.5px] text-[#F4F4F8] outline-none focus:border-violet-400/50"
              />
            </div>
          )}

          {/* Chave de API local */}
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#9898AD]">
              <KeyRound className="h-3.5 w-3.5 text-amber-300" />
              <span>Chave de API ({currentPreset.shortLabel}) — salva apenas no seu SQLite local</span>
            </span>
            <div className="flex items-center gap-2">
              <input
                type={showApiKey ? "text" : "password"}
                aria-label="Chave de API"
                value={aiConfig.apiKey}
                onChange={(e) => onUpdateAiConfig({ apiKey: e.target.value })}
                placeholder={currentPreset.apiKeyPlaceholder}
                autoComplete="off"
                className="min-w-0 flex-1 rounded-xl border border-white/[0.08] bg-[#12121B] px-3 py-2 text-[12.5px] text-[#F4F4F8] placeholder-[#5F5F75] outline-none focus:border-violet-400/50"
              />
              <button
                type="button"
                onClick={() => setShowApiKey((v) => !v)}
                aria-label={showApiKey ? "Ocultar chave de API" : "Mostrar chave de API"}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-[#12121B] text-[#9898AD] hover:text-[#F4F4F8]"
              >
                {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </label>

          {/* Cidade / Localização Exata do Clima + Detecção Automática + Voz */}
          <div className="flex flex-col gap-2 sm:col-span-2 rounded-xl border border-white/[0.06] bg-[#12121B] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-[12px] font-medium text-[#E4E4F2]">
                <CloudSun className="h-3.5 w-3.5 text-sky-300" />
                <span>Localização exata & Clima (Open-Meteo · Dia/Noite no Início)</span>
              </span>
              {weatherSnapshot && (
                <span className="tabular-nums inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[11px] text-[#D8D8EC]">
                  {weatherSnapshot.isDay ? (
                    <Sun className="h-3 w-3 text-amber-300" />
                  ) : (
                    <Moon className="h-3 w-3 text-sky-300" />
                  )}
                  <span>
                    {weatherSnapshot.cityLabel} · {weatherSnapshot.temperature}°C
                    {weatherSnapshot.sunrise && weatherSnapshot.sunset
                      ? ` · Sol ${weatherSnapshot.sunrise}–${weatherSnapshot.sunset}`
                      : ""}
                  </span>
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                aria-label="Cidade padrão do clima"
                value={aiConfig.weatherCity}
                onChange={(e) => onUpdateAiConfig({ weatherCity: e.target.value })}
                placeholder="Ex.: Rio de Janeiro, RJ ou São Paulo"
                className="min-w-[200px] flex-1 rounded-xl border border-white/[0.08] bg-[#171724] px-3 py-2 text-[12.5px] text-[#F4F4F8] outline-none focus:border-sky-400/50"
              />
              {onApplyWeatherLocation && (
                <button
                  type="button"
                  disabled={weatherBusy}
                  onClick={onApplyWeatherLocation}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-sky-500/20 px-3.5 text-[12px] font-medium text-sky-100 transition-colors hover:bg-sky-500/30 disabled:opacity-50"
                >
                  {weatherBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <MapPin className="h-3.5 w-3.5" />
                  )}
                  <span>Aplicar local</span>
                </button>
              )}
              {onDetectWeatherLocation && (
                <button
                  type="button"
                  disabled={weatherBusy}
                  onClick={onDetectWeatherLocation}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-white/[0.07] px-3.5 text-[12px] font-medium text-[#D8D8EC] transition-colors hover:bg-white/[0.13] disabled:opacity-50"
                >
                  <Navigation className="h-3.5 w-3.5 text-amber-300" />
                  <span>Detectar região</span>
                </button>
              )}
            </div>

            <p className="text-[11px] text-[#84849C]">
              Você também pode dizer à Sexta-Feira no chat: &ldquo;Minha localização é Rio de Janeiro&rdquo;.
            </p>

            {weatherFeedback && (
              <p
                role="status"
                className={`text-[11.5px] ${
                  weatherFeedback.kind === "ok" ? "text-emerald-300" : "text-rose-300"
                }`}
              >
                {weatherFeedback.text}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#12121B] px-3.5 py-2 sm:col-span-2">
            <div>
              <p className="text-[12.5px] font-medium text-[#F4F4F8]">Leitura por voz (TTS)</p>
              <p className="text-[11px] text-[#808098]">Lê respostas em português na Ilha</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-label="Ativar leitura de respostas por voz"
              aria-checked={aiConfig.voiceOutputEnabled}
              onClick={() =>
                onUpdateAiConfig({ voiceOutputEnabled: !aiConfig.voiceOutputEnabled })
              }
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-150 ${
                aiConfig.voiceOutputEnabled ? "bg-violet-500" : "bg-white/15"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white transition-transform duration-150 ${
                  aiConfig.voiceOutputEnabled ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
          </div>
        </div>

        {aiTestResult && (
          <div
            role="status"
            data-testid="ai-connection-test-result"
            className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-[12.5px] ${
              aiTestResult.ok
                ? "bg-emerald-500/14 text-emerald-200"
                : "bg-amber-500/14 text-amber-100"
            }`}
          >
            {aiTestResult.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
            )}
            <span>{aiTestResult.message}</span>
          </div>
        )}

        {aiSaveFeedback && (
          <p role="status" className="text-[12px] text-emerald-300">
            {aiSaveFeedback}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="tabular-nums text-[12px] text-[#8A8AA2]">
              Histórico local: {aiHistoryCount} {aiHistoryCount === 1 ? "mensagem" : "mensagens"}
            </span>
            {aiHistoryCount > 0 && (
              <button
                type="button"
                onClick={onClearAiHistory}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-[#C8C8DA] transition-colors hover:bg-rose-500/16 hover:text-rose-200"
              >
                <Trash2 className="h-3 w-3" />
                <span>Limpar histórico</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <LiquidGlassButton
              variant="clear"
              disabled={aiTesting}
              onClick={onTestAiConnection}
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12px] font-medium"
            >
              {aiTesting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <PlugZap className="h-3.5 w-3.5 text-violet-300" />
              )}
              <span>{aiTesting ? "Testando..." : "Testar conexão"}</span>
            </LiquidGlassButton>

            <LiquidGlassButton
              variant="accent"
              onClick={onSaveAiConfig}
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Salvar configurações de IA</span>
            </LiquidGlassButton>
          </div>
        </div>
      </section>

      {/* Banco local */}
      <section className="flex items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-[#101018] px-5 py-4">
        <div className="flex items-center gap-3">
          <Database className="h-4 w-4 text-emerald-400" />
          <div>
            <p className="text-[13px] font-medium text-[#E8E8F2]">
              Armazenamento SQLite (`sqlite:sexta_feira.db`)
            </p>
            <p className="text-[12px] text-[#7D7D95]">
              {counts.engine === "sqlite"
                ? "Banco inicializado com 14 tabelas e migrações v1–v6 aplicadas com sucesso."
                : "Executando fora do Tauri (modo preview no navegador)."}
            </p>
          </div>
        </div>
        <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
          Offline-first
        </span>
      </section>
    </div>
  );
}
