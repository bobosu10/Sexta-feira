import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Brain,
  Calendar as CalendarIcon,
  CheckCircle2,
  ClipboardPaste,
  CloudSun,
  Cpu,
  Database,
  Dumbbell,
  ExternalLink,
  Eye,
  EyeOff,
  Keyboard,
  KeyRound,
  Laptop,
  Loader2,
  LogOut,
  PlugZap,
  Power,
  Save,
  ShieldCheck,
  Sparkles,
  Sunrise,
  Trash2,
  TrendingUp,
  UserCheck,
  Volume2,
  VolumeX,
  Wand2,
} from "lucide-react";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { MascotRenderer } from "@/components/mascot/MascotRenderer";
import { LiquidGlassButton } from "@/components/ui/LiquidGlassButton";
import type { AuthUserPublic } from "@/lib/auth/authService";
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
}: SharedViewProps & {
  autostartEnabled: boolean;
  assistantMode: AssistantMode;
  userName?: string | null;
}) {
  const muted = useAssistantStore((s) => s.muted);
  const [showCustomizer, setShowCustomizer] = useState(false);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
  const firstName = userName?.trim().split(/\s+/)[0] ?? null;

  const cards = [
    {
      tab: "treinos" as HubTabId,
      label: "Treinos",
      value: counts.workoutPlans,
      unit: counts.workoutPlans === 1 ? "ficha criada" : "fichas criadas",
      sub: `${counts.workoutLogs} sessões registradas`,
      icon: Dumbbell,
      accent: "#10B981",
    },
    {
      tab: "agenda" as HubTabId,
      label: "Agenda",
      value: counts.agendaEvents,
      unit: counts.agendaEvents === 1 ? "evento ativo" : "eventos ativos",
      sub: "Lembretes integrados à Ilha",
      icon: CalendarIcon,
      accent: "#F59E0B",
    },
    {
      tab: "financeiro" as HubTabId,
      label: "Financeiro",
      value: counts.financeTransactions,
      unit: counts.financeTransactions === 1 ? "lançamento" : "lançamentos",
      sub: `${counts.financeInvestments} ativos · ${counts.financeGoals} metas`,
      icon: TrendingUp,
      accent: "#38BDF8",
    },
  ];

  return (
    <div style={{ perspective: 1400 }} className="mx-auto w-full max-w-5xl">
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
            className="flex flex-col gap-6"
          >
            {/* Banner de boas-vindas com o mascote */}
            <section className="relative overflow-hidden rounded-3xl bg-[#181820] p-6">
              <div
                className="pointer-events-none absolute -top-16 right-12 h-44 w-72 rounded-full blur-3xl"
                style={{ background: "rgba(139, 92, 246, 0.24)" }}
              />

              <div className="relative z-10 flex flex-wrap items-center justify-between gap-6">
                <div className="flex items-center gap-5">
                  <MascotRenderer state="idle" size={72} interactive trackPointer />
                  <div>
                    <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-violet-300/90">
                      Central Pessoal · Sexta-Feira
                    </p>
                    <h1 className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-[#F4F4F8]">
                      {firstName ? `${greeting}, ${firstName}!` : `${greeting}!`} Tudo pronto no seu espaço.
                    </h1>
                    <p className="mt-1 text-[13.5px] text-[#9898AD]">
                      A Ilha Dinâmica continua leve no topo da tela. Ao fechar este Hub, a memória
                      dele é liberada automaticamente.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <LiquidGlassButton
                    variant="accent"
                    onClick={() => {
                      soundEngine.play("open", muted);
                      setShowCustomizer(true);
                    }}
                    className="inline-flex h-10 items-center gap-2 rounded-full px-5 text-[13px] font-medium"
                  >
                    <Wand2 className="h-4 w-4" />
                    <span>Customizar Sexta-Feira</span>
                  </LiquidGlassButton>

                  <LiquidGlassButton
                    variant="clear"
                    onClick={() => onNavigate("configuracoes")}
                    className="inline-flex h-10 items-center gap-2 rounded-full px-4 text-[13px] font-medium"
                  >
                    <span>Ajustar sistema</span>
                    <ArrowRight className="h-4 w-4" />
                  </LiquidGlassButton>
                </div>
              </div>
            </section>

            {/* Resumo dos 3 pilares */}
            <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {cards.map((card) => {
                const Icon = card.icon;
                return (
                  <button
                    key={card.tab}
                    type="button"
                    onClick={() => onNavigate(card.tab)}
                    className="group flex flex-col justify-between rounded-2xl border border-white/[0.07] bg-[#111119] p-5 text-left transition-colors duration-150 hover:border-white/15 hover:bg-[#151520] active:scale-[0.99]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] font-medium text-[#B8B8CC]">{card.label}</span>
                      <div
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08]"
                        style={{ backgroundColor: `${card.accent}18`, color: card.accent }}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                    </div>

                    <div className="mt-5">
                      <div className="flex items-baseline gap-2">
                        <span className="tabular-nums text-3xl font-semibold tracking-[-0.03em] text-[#F4F4F8]">
                          {card.value}
                        </span>
                        <span className="text-[12.5px] text-[#8A8AA2]">{card.unit}</span>
                      </div>
                      <p className="mt-1.5 text-[12px] text-[#75758D]">{card.sub}</p>
                    </div>
                  </button>
                );
              })}
            </section>

            {/* Barra de status 24/7 */}
            <section className="grid grid-cols-1 gap-3 rounded-2xl border border-white/[0.07] bg-[#101018] p-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatusItem
                icon={Database}
                label="Banco SQLite"
                value={counts.engine === "sqlite" ? "Conectado (11 tabelas)" : "Modo Preview"}
                ok={counts.engine === "sqlite"}
              />
              <StatusItem
                icon={Power}
                label="Iniciar com Windows"
                value={autostartEnabled ? "Ativado" : "Desativado"}
                ok={autostartEnabled}
              />
              <StatusItem
                icon={assistantMode === "cloud-ai" ? Sparkles : Cpu}
                label="Modo Inteligência"
                value={assistantMode === "cloud-ai" ? "IA na Nuvem" : "Sem IA (Alexa)"}
                ok
              />
              <StatusItem icon={Keyboard} label="Atalho Global" value="Ctrl + Shift + Espaço" ok />
            </section>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StatusItem({
  icon: Icon,
  label,
  value,
  ok,
}: {
  icon: typeof Database;
  label: string;
  value: string;
  ok: boolean;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl px-2 py-1.5">
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
          ok ? "bg-violet-500/15 text-violet-300" : "bg-white/[0.05] text-[#808098]"
        }`}
      >
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] text-[#7B7B93]">{label}</p>
        <p className="truncate text-[12.5px] font-medium text-[#E4E4F0]">{value}</p>
      </div>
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
  const currentPreset = AI_PROVIDER_PRESETS[aiConfig.provider];

  const handleSelectProvider = (nextProvider: AiProviderId) => {
    onUpdateAiConfig({
      provider: nextProvider,
      model: AI_PROVIDER_PRESETS[nextProvider].defaultModel,
    });
  };
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <div className="border-b border-white/[0.07] pb-4">
        <h2 className="text-xl font-semibold tracking-[-0.025em] text-[#F4F4F8]">
          Configurações do Sistema
        </h2>
        <p className="mt-1 text-[13px] text-[#8E8EA6]">
          Preferências salvas localmente no SQLite e sincronizadas em tempo real com a Ilha Dinâmica.
        </p>
      </div>

      {/* Conta e Sessao */}
      <section className="flex items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-[#111119] p-5">
        <div className="flex items-start gap-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
            {authUser ? <UserCheck className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
          </div>
          <div>
            <p className="text-[14px] font-medium text-[#F4F4F8]">
              {authUser ? `Conta conectada · ${authUser.name}` : "Conta e Login único"}
            </p>
            <p className="mt-0.5 text-[12.5px] text-[#8888A0]">
              {authUser
                ? `${authUser.email} · Sessão permanente ativa até você clicar em Sair.`
                : "Crie sua conta local para proteger o acesso com login feito apenas uma vez."}
            </p>
          </div>
        </div>

        {authUser && onLogout ? (
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-rose-500/14 px-4 text-[12.5px] font-medium text-rose-200 transition-colors hover:bg-rose-500/24"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sair da conta</span>
          </button>
        ) : onOpenLogin ? (
          <button
            type="button"
            onClick={onOpenLogin}
            className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-violet-500/18 px-4 text-[12.5px] font-medium text-violet-200 transition-colors hover:bg-violet-500/28"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Entrar / Criar conta</span>
          </button>
        ) : null}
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

          {/* Cidade do Clima + Voz */}
          <label className="flex flex-col gap-1">
            <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#9898AD]">
              <CloudSun className="h-3.5 w-3.5 text-sky-300" />
              <span>Cidade padrão do Clima (Open-Meteo)</span>
            </span>
            <input
              type="text"
              aria-label="Cidade padrão do clima"
              value={aiConfig.weatherCity}
              onChange={(e) => onUpdateAiConfig({ weatherCity: e.target.value })}
              placeholder="São Paulo"
              className="rounded-xl border border-white/[0.08] bg-[#12121B] px-3 py-2 text-[12.5px] text-[#F4F4F8] outline-none focus:border-sky-400/50"
            />
          </label>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#12121B] px-3.5 py-2">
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
