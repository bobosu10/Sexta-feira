import { useId, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowDownLeft, ArrowUpRight, Check, ChevronRight, X } from "lucide-react";
import { MascotRenderer } from "@/components/mascot/MascotRenderer";
import { AI_PROVIDER_PRESETS, type AiConfig, type AiProviderId } from "@/lib/ai/aiConfig";
import type {
  AiActivityStep,
  PendingAiPermission,
  PermissionDecision,
} from "@/stores/aiActivityStore";
import type { AssistantMode, MascotState } from "@/stores/assistantStore";

export interface PowerSourceSpec {
  provider: AiProviderId;
  label: string;
  hex: string;
  rimHex: string;
  rgb: string;
}

export const AI_POWER_SOURCES: ReadonlyArray<PowerSourceSpec> = [
  {
    provider: "gemini",
    label: "Gemini",
    hex: "#8B5CF6",
    rimHex: "#DDD6FE",
    rgb: "139, 92, 246",
  },
  {
    provider: "openai",
    label: "OpenAI",
    hex: "#2DD4BF",
    rimHex: "#CCFBF1",
    rgb: "45, 212, 191",
  },
  {
    provider: "anthropic",
    label: "Claude",
    hex: "#F59E0B",
    rimHex: "#FDE68A",
    rgb: "245, 158, 11",
  },
  {
    provider: "custom",
    label: "Local",
    hex: "#38BDF8",
    rimHex: "#BAE6FD",
    rgb: "56, 189, 248",
  },
];

export function getPowerSourceMeta(provider: AiProviderId): PowerSourceSpec {
  return AI_POWER_SOURCES.find((p) => p.provider === provider) ?? AI_POWER_SOURCES[0];
}

interface PowerMiniMascotIconProps {
  source: PowerSourceSpec;
  selected: boolean;
  celebrateBurst: number;
  size?: number;
}

/**
 * Mini-mascote da Sexta-Feira dedicado a uma fonte de poder.
 * Ao ser selecionado executa mini-animação elástica com olhos felizes (~ ~),
 * partículas estelares e selo de check verde (sem trocar de lugar com a Sexta-Feira).
 */
function PowerMiniMascotIcon({
  source,
  selected,
  celebrateBurst,
  size = 24,
}: PowerMiniMascotIconProps) {
  const uid = useId().replace(/:/g, "");
  const isBursting = selected && celebrateBurst > 0;

  return (
    <motion.div
      key={isBursting ? `burst-${celebrateBurst}` : "steady"}
      data-testid={`power-mini-mascot-${source.provider}`}
      data-selected={selected ? "true" : "false"}
      className="relative flex shrink-0 items-center justify-center select-none"
      style={{ width: size, height: size }}
      initial={isBursting ? { scale: 0.86, y: 2, rotate: -6 } : false}
      animate={
        isBursting
          ? {
              scale: [0.86, 1.18, 0.94, 1.05, 1],
              y: [2, -5.5, 1, -1.8, 0],
              rotate: [-6, 8, -5, 2, 0],
            }
          : selected
            ? { scale: 1.03, y: [0, -1.4, 0], rotate: 0 }
            : { scale: 1, y: 0, rotate: 0 }
      }
      transition={
        isBursting
          ? { duration: 0.56, ease: [0.22, 1, 0.36, 1] }
          : selected
            ? { y: { duration: 2.3, repeat: Infinity, ease: "easeInOut" } }
            : { duration: 0.18 }
      }
    >
      {/* Brilho suave da cor do mini-mascote */}
      <span
        className="pointer-events-none absolute -inset-1 rounded-full blur-[5px] transition-opacity duration-200"
        style={{
          opacity: selected ? 0.8 : 0.32,
          background: `radial-gradient(circle, rgba(${source.rgb}, 0.72) 0%, transparent 72%)`,
        }}
      />

      {/* Partículas estelares sutis no instante da seleção */}
      {isBursting && (
        <span className="pointer-events-none absolute inset-0" aria-hidden="true">
          {[
            { x: -6, y: -11, delay: 0 },
            { x: 9, y: -12, delay: 0.06 },
            { x: 1, y: -14, delay: 0.1 },
          ].map((pt, idx) => (
            <motion.span
              key={idx}
              initial={{ opacity: 0, x: 0, y: 0, scale: 0.4 }}
              animate={{ opacity: [0, 1, 0], x: pt.x, y: pt.y, scale: [0.4, 1.1, 0.3] }}
              transition={{ duration: 0.55, delay: pt.delay, ease: "easeOut" }}
              className="absolute left-1/2 top-1/2 h-1.5 w-1.5 rounded-full bg-white"
            />
          ))}
        </span>
      )}

      <svg
        viewBox="0 0 60 52"
        width={size * 1.15}
        height={size}
        className="relative z-10 overflow-visible"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`pwr-body-${uid}`} cx="42%" cy="28%" r="76%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="56%" stopColor={source.rimHex} />
            <stop offset="100%" stopColor={source.hex} />
          </radialGradient>
        </defs>

        {/* Topinho fofo (Poro) */}
        <path d="M 25 12 Q 28 7 30.5 11.5 Q 33 8 35 12" fill={`url(#pwr-body-${uid})`} />

        {/* Corpo squircle colorido suave */}
        <rect x="12" y="11" width="36" height="30" rx="14" fill={`url(#pwr-body-${uid})`} />

        {/* Olhos: ondinhas felizes quando selecionado, olhinhos expressivos quando em repouso */}
        {selected ? (
          <g stroke="#111018" strokeWidth="3.1" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M 19.5 27 Q 22.8 22.2 26.2 26.8" />
            <path d="M 33.8 26.8 Q 37.2 22.2 40.5 27" />
          </g>
        ) : (
          <g>
            <ellipse cx="23.5" cy="26" rx="2.7" ry="3.3" fill="#111018" />
            <circle cx="22.7" cy="24.8" r="0.9" fill="#FFFFFF" opacity="0.88" />
            <ellipse cx="36.5" cy="26" rx="2.7" ry="3.3" fill="#111018" />
            <circle cx="35.7" cy="24.8" r="0.9" fill="#FFFFFF" opacity="0.88" />
          </g>
        )}
      </svg>

      {/* Selo de check verde ao ativar a fonte de poder (inspirado na Referência 3) */}
      <AnimatePresence>
        {selected && (
          <motion.span
            data-testid={`power-selected-check-${source.provider}`}
            initial={{ opacity: 0, scale: 0.4, y: 2 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.4 }}
            transition={{ type: "spring", stiffness: 520, damping: 24 }}
            className="absolute -right-1 -top-1 z-20 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-emerald-400 text-[#04140D] shadow-[0_0_10px_rgba(52,211,153,0.75)]"
          >
            <Check className="h-2.5 w-2.5" strokeWidth={3.2} />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

interface IslandAiHomeViewProps {
  mascotState: MascotState;
  assistantMode: AssistantMode;
  aiConfig: AiConfig;
  isSpotifyPlaying: boolean;
  isExpandedPanel: boolean;
  isRunning: boolean;
  steps: AiActivityStep[];
  alwaysAllowedTools: string[];
  pendingPermission: PendingAiPermission | null;
  statusHint: string;
  onToggleExpandPanel: () => void;
  onSelectPowerSource: (provider: AiProviderId) => void;
  onResolvePermission: (decision: PermissionDecision) => void;
  onRevokeAlwaysTool: (toolName: string) => void;
}

export function IslandAiHomeView({
  mascotState,
  assistantMode,
  aiConfig,
  isSpotifyPlaying,
  isExpandedPanel,
  isRunning,
  steps,
  alwaysAllowedTools,
  pendingPermission,
  statusHint,
  onToggleExpandPanel,
  onSelectPowerSource,
  onResolvePermission,
  onRevokeAlwaysTool,
}: IslandAiHomeViewProps) {
  const [burstCounter, setBurstCounter] = useState(0);
  const [channelPulse, setChannelPulse] = useState(0);

  const activePower = getPowerSourceMeta(aiConfig.provider);
  const isCloud = assistantMode === "cloud-ai";
  const effectiveExpanded = isExpandedPanel || pendingPermission !== null;

  // Iluminação ambiente do cartão principal baseada no que a Sexta-Feira está fazendo
  const ambientColor = pendingPermission
    ? { hex: "#F59E0B", rimHex: "#FDE68A", rgb: "245, 158, 11" }
    : isCloud
      ? { hex: activePower.hex, rimHex: activePower.rimHex, rgb: activePower.rgb }
      : { hex: "#8B5CF6", rimHex: "#DDD6FE", rgb: "139, 92, 246" };

  const activeModelMeta = AI_PROVIDER_PRESETS[aiConfig.provider].models.find(
    (m) => m.id === aiConfig.model
  );
  const activeEngineCompactLabel = isCloud ? activePower.label : "Sem IA";
  const activeEngineFullLabel = isCloud
    ? activeModelMeta?.label ?? AI_PROVIDER_PRESETS[aiConfig.provider].shortLabel
    : "Sem IA";

  const doneCount = steps.filter((s) => s.status === "done").length;
  const recentSteps = steps.slice(-2);

  const handlePickPower = (provider: AiProviderId) => {
    setBurstCounter((n) => n + 1);
    setChannelPulse((n) => n + 1);
    onSelectPowerSource(provider);
  };

  return (
    <motion.div
      key="view-home"
      data-testid="island-home-view"
      data-home-expanded={effectiveExpanded ? "true" : "false"}
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 4 }}
      transition={{ duration: 0.18 }}
      className="flex items-stretch gap-2.5"
    >
      {/* Painel esquerdo (expande quando clicado ↗ ou quando há permissão pendente) */}
      <motion.div
        layout
        transition={{ type: "spring", stiffness: 420, damping: 34 }}
        data-testid="island-home-main-card"
        className="relative flex min-w-0 flex-1 items-center gap-3.5 overflow-hidden rounded-2xl bg-[#212129] px-4 py-3"
        style={{
          backgroundImage: `radial-gradient(ellipse 85% 110% at 18% 52%, rgba(${ambientColor.rgb}, ${
            pendingPermission ? 0.28 : isRunning ? 0.24 : 0.16
          }) 0%, rgba(${ambientColor.rgb}, ${
            pendingPermission ? 0.08 : 0.04
          }) 52%, transparent 80%)`,
        }}
      >
        {/* Onda luminosa de energia ao trocar a fonte de poder */}
        <AnimatePresence>
          {channelPulse > 0 && (
            <motion.div
              key={channelPulse}
              data-testid="power-channel-glow"
              initial={{ opacity: 0.72, scale: 0.65 }}
              animate={{ opacity: 0, scale: 1.7 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.68, ease: "easeOut" }}
              className="pointer-events-none absolute left-7 top-1/2 h-28 w-28 -translate-y-1/2 rounded-full blur-2xl"
              style={{
                background: `radial-gradient(circle, rgba(${ambientColor.rgb}, 0.85) 0%, rgba(255,255,255,0.28) 42%, transparent 72%)`,
              }}
            />
          )}
        </AnimatePresence>

        {/* Mascote principal da Sexta-Feira (nunca troca de lugar; recebe a cor/energia da fonte ativa) */}
        <div className="relative z-10 shrink-0">
          <MascotRenderer
            state={pendingPermission ? "alert" : mascotState}
            size={effectiveExpanded ? 74 : 66}
            interactive
            trackPointer
            musicVibing={isSpotifyPlaying}
            accentOverride={ambientColor}
            badgeBubble={Boolean(pendingPermission) || isRunning}
            badgeVariant={pendingPermission ? "alert" : "dots"}
            glowIntensity={pendingPermission || channelPulse > 0 ? "intense" : "normal"}
          />
        </div>

        {/* Conteúdo da atividade / pedido de permissão */}
        <div className="relative z-10 flex min-w-0 flex-1 flex-col gap-1.5">
          {pendingPermission ? (
            /* ================= PEDIDO DE PERMISSÃO (DENY / ALLOW / ALWAYS) ================= */
            <div
              data-testid="island-ai-permission-prompt"
              className="flex flex-col gap-2"
            >
              <div className="flex items-center gap-1.5 text-[12.5px]">
                <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.8)]" />
                <span className="font-semibold text-white">Sexta-Feira</span>
                <span className="truncate text-white/55">precisa de permissão</span>
              </div>

              <div className="truncate rounded-xl bg-white/[0.08] px-3 py-1.5 font-mono text-[11.5px] text-white/95">
                {pendingPermission.commandPreview}
              </div>

              <div className="flex items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => onResolvePermission("deny")}
                  aria-label="Negar ação da IA (Deny)"
                  className="inline-flex h-8 items-center justify-center rounded-full bg-white/[0.09] px-4 text-[12px] font-medium text-white/90 transition-colors hover:bg-white/[0.16] active:scale-95"
                >
                  Deny
                </button>
                <button
                  type="button"
                  onClick={() => onResolvePermission("allow")}
                  aria-label="Permitir ação da IA (Allow)"
                  className="inline-flex h-8 items-center justify-center rounded-full bg-white px-4 text-[12px] font-semibold text-[#08080D] shadow-sm transition-transform hover:scale-[1.02] hover:bg-white/95 active:scale-95"
                >
                  Allow
                </button>
                <button
                  type="button"
                  onClick={() => onResolvePermission("always")}
                  aria-label="Sempre permitir esta ação da IA (Always)"
                  className="inline-flex h-8 items-center justify-center rounded-full bg-white/[0.09] px-4 text-[12px] font-medium text-white/90 transition-colors hover:bg-white/[0.16] active:scale-95"
                >
                  Always
                </button>
              </div>
            </div>
          ) : (
            /* ================= ATIVIDADE EM ANDAMENTO / EXPANDIDA ================= */
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{
                      backgroundColor: ambientColor.hex,
                      boxShadow: `0 0 8px rgba(${ambientColor.rgb}, 0.85)`,
                    }}
                  />
                  <span className="shrink-0 text-[13px] font-semibold tracking-[-0.015em] text-white">
                    Sexta-Feira
                  </span>
                  <span className="truncate text-[11.5px] text-white/55">
                    {effectiveExpanded ? activeEngineFullLabel : activeEngineCompactLabel}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {steps.length > 0 && (
                    <span className="tabular-nums text-[10.5px] font-medium text-white/45">
                      {doneCount}/{steps.length}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={onToggleExpandPanel}
                    aria-expanded={effectiveExpanded}
                    aria-label={
                      effectiveExpanded
                        ? "Recolher atividade da IA"
                        : "Expandir atividade da IA"
                    }
                    title={effectiveExpanded ? "Recolher" : "Expandir atividade"}
                    className="flex h-6 w-6 items-center justify-center rounded-full bg-white/[0.07] text-white/75 transition-colors hover:bg-white/[0.15] hover:text-white active:scale-95"
                  >
                    {effectiveExpanded ? (
                      <ArrowDownLeft className="h-3.5 w-3.5" />
                    ) : (
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {effectiveExpanded ? (
                <div
                  data-testid="island-home-expanded-details"
                  className="flex flex-col gap-2 pt-0.5"
                >
                  <div className="island-scroll flex max-h-[108px] flex-col gap-1 overflow-y-auto pr-1">
                    {steps.length > 0 ? (
                      steps.map((step) => (
                        <div
                          key={step.id}
                          className="flex items-center gap-1.5 text-[11.5px]"
                        >
                          {step.status === "done" ? (
                            <Check className="h-3 w-3 shrink-0 text-emerald-400" />
                          ) : step.status === "denied" || step.status === "error" ? (
                            <X className="h-3 w-3 shrink-0 text-rose-400" />
                          ) : (
                            <ChevronRight className="h-3 w-3 shrink-0 text-white/80" />
                          )}
                          <span
                            className={`truncate ${
                              step.status === "running"
                                ? "font-medium text-white"
                                : "text-white/60"
                            }`}
                          >
                            {step.label}
                            {step.detail ? ` · ${step.detail}` : ""}
                          </span>
                        </div>
                      ))
                    ) : (
                      <p className="text-[11.5px] text-white/60">{statusHint}</p>
                    )}
                  </div>

                  {alwaysAllowedTools.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1 pt-0.5">
                      {alwaysAllowedTools.map((tool) => (
                        <button
                          key={tool}
                          type="button"
                          onClick={() => onRevokeAlwaysTool(tool)}
                          title={`Revogar permissão Always para ${tool}`}
                          className="inline-flex items-center gap-1 rounded-full bg-white/[0.08] px-2 py-0.5 text-[10px] text-white/75 transition-colors hover:bg-rose-500/20 hover:text-rose-200"
                        >
                          <span>Always: {tool}</span>
                          <X className="h-2.5 w-2.5" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-0.5">
                  {recentSteps.length > 0 ? (
                    recentSteps.map((step) => (
                      <div
                        key={step.id}
                        className="flex items-center gap-1.5 text-[11px]"
                      >
                        {step.status === "done" ? (
                          <Check className="h-3 w-3 shrink-0 text-white/45" />
                        ) : (
                          <ChevronRight className="h-3 w-3 shrink-0 text-white/85" />
                        )}
                        <span
                          className={`truncate ${
                            step.status === "running"
                              ? "font-medium text-white/95"
                              : "text-white/55"
                          }`}
                        >
                          {step.label}
                          {step.detail ? ` · ${step.detail}` : ""}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="truncate text-[11.5px] text-white/55">{statusHint}</p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </motion.div>

      {/* Painel direito: Grade 2x2 de 4 mini-mascotes (normal) OU pilha vertical à direita (expandido) */}
      {effectiveExpanded ? (
        <motion.div
          layout
          transition={{ type: "spring", stiffness: 420, damping: 34 }}
          data-testid="island-home-power-stack"
          className="flex w-[42px] shrink-0 flex-col items-center justify-center gap-2 rounded-2xl bg-[#212129] py-2"
        >
          {AI_POWER_SOURCES.map((source) => {
            const isSelected = isCloud && aiConfig.provider === source.provider;
            const isBursting = isSelected && burstCounter > 0;
            return (
              <button
                key={source.provider}
                type="button"
                onClick={() => handlePickPower(source.provider)}
                aria-pressed={isSelected}
                aria-label={`Selecionar fonte de poder ${source.label}`}
                title={source.label}
                className="relative flex h-7 w-7 items-center justify-center rounded-full transition-transform hover:scale-110 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                style={{
                  backgroundColor: isSelected
                    ? `rgba(${source.rgb}, 0.24)`
                    : "transparent",
                  boxShadow: isSelected
                    ? `0 0 16px -1px rgba(${source.rgb}, 0.65)`
                    : "none",
                }}
              >
                {isBursting && (
                  <motion.span
                    key={`stack-glow-${burstCounter}`}
                    initial={{ opacity: 0.85, scale: 0.7 }}
                    animate={{ opacity: 0, scale: 1.85 }}
                    transition={{ duration: 0.55, ease: "easeOut" }}
                    className="pointer-events-none absolute inset-0 rounded-full"
                    style={{
                      boxShadow: `0 0 14px 2px rgba(${source.rgb}, 0.85)`,
                    }}
                  />
                )}
                <PowerMiniMascotIcon
                  source={source}
                  selected={isSelected}
                  celebrateBurst={isSelected ? burstCounter : 0}
                  size={20}
                />
              </button>
            );
          })}
        </motion.div>
      ) : (
        <motion.div
          layout
          transition={{ type: "spring", stiffness: 420, damping: 34 }}
          data-testid="island-home-power-grid"
          className="grid w-[258px] shrink-0 grid-cols-2 place-content-center gap-2 rounded-2xl bg-[#212129] px-2.5 py-2"
        >
          {AI_POWER_SOURCES.map((source) => {
            const isSelected = isCloud && aiConfig.provider === source.provider;
            const isBursting = isSelected && burstCounter > 0;
            return (
              <button
                key={source.provider}
                type="button"
                onClick={() => handlePickPower(source.provider)}
                aria-pressed={isSelected}
                aria-label={`Selecionar fonte de poder ${source.label}`}
                className="group relative flex h-[30px] items-center gap-2 overflow-visible rounded-full px-2.5 text-left transition-all duration-200 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                style={{
                  backgroundColor: isSelected
                    ? `rgba(${source.rgb}, 0.24)`
                    : "rgba(9, 9, 13, 0.78)",
                  boxShadow: isSelected
                    ? `0 0 24px -3px rgba(${source.rgb}, 0.68), 0 0 10px -2px rgba(255, 255, 255, 0.16), inset 0 0 0 1px rgba(${source.rgb}, 0.5)`
                    : "inset 0 0 0 1px rgba(255, 255, 255, 0.05)",
                }}
              >
                {/* Feixe de brilho deslizante (shimmer sweep) e halo luminoso ao selecionar */}
                {isSelected && (
                  <span
                    data-testid={`power-glow-effect-${source.provider}`}
                    className="pointer-events-none absolute inset-0 overflow-hidden rounded-full"
                    aria-hidden="true"
                  >
                    <motion.span
                      key={`shimmer-${burstCounter}`}
                      initial={{ x: "-120%", opacity: 0.95 }}
                      animate={{ x: "145%", opacity: [0, 0.95, 0] }}
                      transition={{ duration: 0.68, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-y-0 w-1/2 -skew-x-12"
                      style={{
                        background: `linear-gradient(90deg, transparent, rgba(255,255,255,0.55), rgba(${source.rgb},0.65), transparent)`,
                      }}
                    />
                    <span
                      className="absolute inset-0 rounded-full opacity-55"
                      style={{
                        background: `radial-gradient(ellipse 80% 100% at 24% 50%, rgba(${source.rgb}, 0.42), transparent 74%)`,
                      }}
                    />
                  </span>
                )}

                {/* Anel de expansão luminosa no instante do clique */}
                {isBursting && (
                  <motion.span
                    key={`ring-${burstCounter}`}
                    initial={{ opacity: 0.85, scale: 0.94 }}
                    animate={{ opacity: 0, scale: 1.14 }}
                    transition={{ duration: 0.55, ease: "easeOut" }}
                    className="pointer-events-none absolute inset-0 rounded-full"
                    style={{
                      boxShadow: `0 0 22px 2px rgba(${source.rgb}, 0.72)`,
                    }}
                  />
                )}

                <PowerMiniMascotIcon
                  source={source}
                  selected={isSelected}
                  celebrateBurst={isSelected ? burstCounter : 0}
                  size={19}
                />
                <span
                  className={`relative z-10 flex-1 truncate pr-1.5 text-center text-[11px] transition-colors ${
                    isSelected
                      ? "font-semibold text-white"
                      : "font-medium text-white/70 group-hover:text-white"
                  }`}
                >
                  {source.label}
                </span>
              </button>
            );
          })}
        </motion.div>
      )}
    </motion.div>
  );
}
