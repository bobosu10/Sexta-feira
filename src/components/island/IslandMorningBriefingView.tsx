import { motion } from "motion/react";
import {
  CalendarDays,
  CloudSun,
  Dumbbell,
  Loader2,
  Mail,
  MessageCircle,
  RefreshCw,
  Sparkles,
  Square,
  Sunrise,
  TrendingUp,
  Volume2,
} from "lucide-react";
import { MascotRenderer } from "@/components/mascot/MascotRenderer";
import { LiquidGlassButton } from "@/components/ui/LiquidGlassButton";
import {
  getTimeGreeting,
  type DailyBriefingSnapshot,
} from "@/lib/dailyBriefingService";
import { formatBRL } from "@/lib/financeUtils";
import type { HubTabId } from "@/lib/tauriBridge";
import type { AssistantMode } from "@/stores/assistantStore";

export type MorningBriefingStage = "prompt" | "summary";

interface IslandMorningBriefingViewProps {
  stage: MorningBriefingStage;
  snapshot: DailyBriefingSnapshot | null;
  loading: boolean;
  speaking: boolean;
  aiSummary: string | null;
  aiRefining: boolean;
  assistantMode: AssistantMode;
  canRefineWithAi: boolean;
  onAccept: () => void;
  onDecline: () => void;
  onRefresh: () => void;
  onToggleSpeak: () => void;
  onRefineWithAi: () => void;
  onOpenHubTab: (tab: HubTabId) => void;
  onOpenWhatsAppView: () => void;
  onOpenEmailView?: () => void;
  onOpenChatView: () => void;
}

const BRIEFING_MASCOT_ACCENT = {
  hex: "#A78BFA",
  rimHex: "#FDE68A",
  rgb: "167, 139, 250",
};

export function IslandMorningBriefingView({
  stage,
  snapshot,
  loading,
  speaking,
  aiSummary,
  aiRefining,
  assistantMode,
  canRefineWithAi,
  onAccept,
  onDecline,
  onRefresh,
  onToggleSpeak,
  onRefineWithAi,
  onOpenHubTab,
  onOpenWhatsAppView,
  onOpenEmailView,
  onOpenChatView,
}: IslandMorningBriefingViewProps) {
  const { promptQuestion, periodLabel } = getTimeGreeting();

  if (stage === "prompt") {
    return (
      <motion.div
        data-testid="island-morning-briefing-prompt"
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
        className="flex items-center gap-4 rounded-2xl bg-[#1C1C24] px-4 py-4"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 80% 110% at 14% 50%, rgba(167, 139, 250, 0.22) 0%, rgba(251, 191, 36, 0.08) 48%, transparent 78%)",
        }}
      >
        <div className="shrink-0 pl-1">
          <MascotRenderer
            state="waving"
            size={68}
            interactive
            trackPointer
            accentOverride={BRIEFING_MASCOT_ACCENT}
            glowIntensity="intense"
          />
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-amber-300/90">
              <Sunrise className="h-3.5 w-3.5" />
              <span>Sexta-Feira · {periodLabel}</span>
            </p>
            <h3 className="mt-1 text-[14.5px] font-semibold leading-snug tracking-[-0.015em] text-[#F4F4F8]">
              {promptQuestion}
            </h3>
            <p className="mt-0.5 text-[11.5px] text-white/55">
              Clima, Agenda de hoje, Treinos, Financeiro e mensagens em um resumo rápido.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <LiquidGlassButton
              variant="accent"
              accentRgb="167, 139, 250"
              onClick={onAccept}
              className="inline-flex h-8 items-center gap-1.5 rounded-full px-4 text-[12px] font-semibold"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Quero o resumo</span>
            </LiquidGlassButton>

            <LiquidGlassButton
              variant="clear"
              onClick={onDecline}
              className="inline-flex h-8 items-center rounded-full px-3.5 text-[12px] font-medium"
            >
              Agora não
            </LiquidGlassButton>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      data-testid="island-morning-briefing-summary"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
      className="flex max-h-[452px] flex-col gap-2.5 overflow-y-auto pr-0.5"
    >
      {/* Cabeçalho do resumo */}
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#1C1C24] px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <MascotRenderer
            state={loading || aiRefining ? "thinking" : speaking ? "waving" : "idle"}
            size={44}
            interactive
            trackPointer
            handsOverride={false}
            accentOverride={BRIEFING_MASCOT_ACCENT}
          />
          <div className="min-w-0">
            <p className="truncate text-[13.5px] font-semibold text-[#F4F4F8]">
              {snapshot ? `${snapshot.greeting}! Seu resumo de hoje` : "Preparando seu resumo..."}
            </p>
            <p className="truncate text-[11px] capitalize text-white/55">
              {snapshot?.dateLabel ?? "Reunindo clima, agenda, treinos e finanças"}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {snapshot && (
            <button
              type="button"
              onClick={onToggleSpeak}
              aria-label={speaking ? "Parar leitura do resumo" : "Ouvir resumo do dia"}
              title={speaking ? "Parar leitura" : "Ouvir resumo"}
              className={`flex h-7 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11px] font-medium transition-colors ${
                speaking
                  ? "bg-violet-500/28 text-violet-100"
                  : "bg-white/[0.08] text-white/80 hover:bg-white/[0.14] hover:text-white"
              }`}
            >
              {speaking ? <Square className="h-3 w-3" /> : <Volume2 className="h-3.5 w-3.5" />}
              <span>{speaking ? "Parar" : "Ouvir"}</span>
            </button>
          )}

          {snapshot && canRefineWithAi && (
            <button
              type="button"
              disabled={aiRefining}
              onClick={onRefineWithAi}
              aria-label="Refinar resumo com IA"
              className="flex h-7 cursor-pointer items-center gap-1 rounded-full bg-violet-500/20 px-2.5 text-[11px] font-medium text-violet-200 transition-colors hover:bg-violet-500/30 disabled:opacity-50"
            >
              {aiRefining ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Sparkles className="h-3 w-3" />
              )}
              <span>IA</span>
            </button>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={onRefresh}
            aria-label="Atualizar resumo do dia"
            title="Atualizar resumo"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-white/[0.07] text-white/70 transition-colors hover:bg-white/[0.14] hover:text-white disabled:opacity-45"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Síntese refinada por IA (quando acionada no modo Cloud AI) */}
      {aiSummary && (
        <div className="rounded-2xl bg-violet-500/14 px-3.5 py-2.5 text-[12px] leading-relaxed text-violet-100">
          <p className="mb-0.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.07em] text-violet-300">
            <Sparkles className="h-3 w-3" />
            <span>Resumo Inteligente ({assistantMode === "cloud-ai" ? "IA" : "Local"})</span>
          </p>
          <p>{aiSummary}</p>
        </div>
      )}

      {loading && !snapshot ? (
        <div className="grid grid-cols-2 gap-2.5">
          <div className="h-24 animate-pulse rounded-2xl bg-[#212129]" />
          <div className="h-24 animate-pulse rounded-2xl bg-[#212129]" />
          <div className="h-24 animate-pulse rounded-2xl bg-[#212129]" />
          <div className="h-24 animate-pulse rounded-2xl bg-[#212129]" />
        </div>
      ) : snapshot ? (
        <>
          <div className="grid grid-cols-2 gap-2.5">
            {/* Clima */}
            <div className="flex flex-col justify-between rounded-2xl bg-[#212129] p-3">
              <div className="flex items-center justify-between text-sky-300">
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.07em]">
                  Clima
                </span>
                <CloudSun className="h-4 w-4" />
              </div>

              {snapshot.weather.available && snapshot.weather.temperature !== null ? (
                <div className="mt-1.5">
                  <div className="flex items-baseline gap-1.5">
                    <span className="tabular-nums text-xl font-semibold text-[#F4F4F8]">
                      {snapshot.weather.temperature}°C
                    </span>
                    <span className="truncate text-[11px] text-white/65">
                      {snapshot.weather.condition}
                    </span>
                  </div>
                  <p className="tabular-nums mt-0.5 truncate text-[10.5px] text-white/45">
                    {snapshot.weather.cityLabel}
                    {snapshot.weather.minToday !== null && snapshot.weather.maxToday !== null
                      ? ` · ${snapshot.weather.minToday}° / ${snapshot.weather.maxToday}°`
                      : ""}
                  </p>
                </div>
              ) : (
                <p className="mt-2 text-[11.5px] text-white/55">
                  {snapshot.weather.fallbackText ?? "Clima indisponível"}
                </p>
              )}
            </div>

            {/* Agenda de hoje */}
            <button
              type="button"
              onClick={() => onOpenHubTab("agenda")}
              className="flex cursor-pointer flex-col justify-between rounded-2xl bg-[#212129] p-3 text-left transition-colors hover:bg-[#292934]"
            >
              <div className="flex items-center justify-between text-amber-300">
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.07em]">
                  Agenda hoje ({snapshot.agenda.totalToday})
                </span>
                <CalendarDays className="h-4 w-4" />
              </div>

              {snapshot.agenda.nextItems.length > 0 ? (
                <div className="mt-1.5 flex flex-col gap-1">
                  {snapshot.agenda.nextItems.slice(0, 2).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-1.5 text-[11.5px]"
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span
                          className={`truncate ${
                            item.completed ? "text-white/40 line-through" : "text-[#F4F4F8]"
                          }`}
                        >
                          {item.title}
                        </span>
                      </span>
                      <span className="tabular-nums shrink-0 text-[10.5px] text-white/50">
                        {item.time}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-[11.5px] text-white/55">Dia livre na agenda.</p>
              )}
            </button>

            {/* Treinos */}
            <button
              type="button"
              onClick={() => onOpenHubTab("treinos")}
              className="flex cursor-pointer flex-col justify-between rounded-2xl bg-[#212129] p-3 text-left transition-colors hover:bg-[#292934]"
            >
              <div className="flex items-center justify-between text-emerald-300">
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.07em]">
                  Treino do dia
                </span>
                <Dumbbell className="h-4 w-4" />
              </div>

              <div className="mt-1.5">
                <p className="truncate text-[12.5px] font-semibold text-[#F4F4F8]">
                  {snapshot.workouts.suggestedPlanName ?? "Nenhuma ficha criada"}
                </p>
                <p className="mt-0.5 truncate text-[10.5px] text-white/50">
                  {snapshot.workouts.lastSessionTitle
                    ? `Último: ${snapshot.workouts.lastSessionTitle} (${snapshot.workouts.lastSessionDate})`
                    : `${snapshot.workouts.totalPlans} fichas cadastradas`}
                </p>
              </div>
            </button>

            {/* Financeiro */}
            <button
              type="button"
              onClick={() => onOpenHubTab("financeiro")}
              className="flex cursor-pointer flex-col justify-between rounded-2xl bg-[#212129] p-3 text-left transition-colors hover:bg-[#292934]"
            >
              <div className="flex items-center justify-between text-sky-300">
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.07em]">
                  Financeiro
                </span>
                <TrendingUp className="h-4 w-4" />
              </div>

              <div className="mt-1.5">
                <p
                  className={`tabular-nums text-[14px] font-semibold ${
                    snapshot.finance.monthBalance >= 0 ? "text-[#F4F4F8]" : "text-rose-300"
                  }`}
                >
                  {formatBRL(snapshot.finance.monthBalance)}
                </p>
                <p className="tabular-nums mt-0.5 truncate text-[10.5px] text-white/50">
                  {snapshot.finance.cardsInvoiceTotal > 0
                    ? `Faturas ${formatBRL(snapshot.finance.cardsInvoiceTotal)} · `
                    : snapshot.finance.bankAccountsCount > 0
                      ? `Bancos ${formatBRL(snapshot.finance.bankAccountsBalance)} · `
                      : `Carteira ${formatBRL(snapshot.finance.portfolioValue)} · `}
                  {snapshot.finance.activeGoalsCount}{" "}
                  {snapshot.finance.activeGoalsCount === 1 ? "meta" : "metas"}
                </p>
              </div>
            </button>
          </div>

          {/* Faixa compacta: WhatsApp + encaixe E-mail */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenWhatsAppView}
              className="flex cursor-pointer items-center justify-between gap-2 rounded-2xl bg-[#212129] px-3 py-2.5 text-left transition-colors hover:bg-[#292934]"
            >
              <div className="flex min-w-0 items-center gap-2">
                <MessageCircle className="h-3.5 w-3.5 shrink-0 text-[#25D366]" />
                <span className="truncate text-[11.5px] font-medium text-[#E8E8F4]">
                  {snapshot.whatsapp.unreadMessagesCount > 0
                    ? `${snapshot.whatsapp.unreadMessagesCount} não lidas`
                    : "WhatsApp em dia"}
                </span>
              </div>
              {snapshot.whatsapp.unreadChatsCount > 0 && (
                <span className="tabular-nums rounded-full bg-[#25D366]/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#6EE7A0]">
                  {snapshot.whatsapp.unreadChatsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => (onOpenEmailView ? onOpenEmailView() : onOpenHubTab("email"))}
              className="flex cursor-pointer items-center justify-between gap-2 rounded-2xl bg-[#212129] px-3 py-2.5 text-left transition-colors hover:bg-[#292934]"
            >
              <div className="flex min-w-0 items-center gap-2">
                <Mail className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                <span className="truncate text-[11.5px] font-medium text-[#E8E8F4]">
                  {snapshot.email.connected
                    ? snapshot.email.unreadCount > 0
                      ? `${snapshot.email.unreadCount} e-mail${snapshot.email.unreadCount === 1 ? "" : "s"} não lido${snapshot.email.unreadCount === 1 ? "" : "s"}`
                      : "E-mail em dia"
                    : "Conectar E-mail"}
                </span>
              </div>
              {snapshot.email.connected && snapshot.email.unreadCount > 0 && (
                <span className="tabular-nums rounded-full bg-sky-400/20 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
                  {snapshot.email.unreadCount}
                </span>
              )}
            </button>
          </div>

          <div className="flex items-center justify-end gap-2 pt-0.5">
            <button
              type="button"
              onClick={onOpenChatView}
              className="cursor-pointer rounded-full bg-white/[0.08] px-3 py-1 text-[11px] font-medium text-white/80 transition-colors hover:bg-white/[0.15] hover:text-white"
            >
              Ir para o Chat
            </button>
            <button
              type="button"
              onClick={onDecline}
              className="cursor-pointer rounded-full bg-white/[0.05] px-3 py-1 text-[11px] font-medium text-white/60 transition-colors hover:bg-white/[0.12] hover:text-white"
            >
              Concluir
            </button>
          </div>
        </>
      ) : null}
    </motion.div>
  );
}
