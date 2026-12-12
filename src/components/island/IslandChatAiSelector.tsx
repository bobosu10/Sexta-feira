import { AnimatePresence, motion } from "motion/react";
import { Brain, Check, ChevronDown, Cpu, Sparkles } from "lucide-react";
import {
  AI_PROVIDER_ORDER,
  AI_PROVIDER_PRESETS,
  THINKING_LEVEL_META,
  type AiConfig,
  type AiProviderId,
} from "@/lib/ai/aiConfig";
import type { AssistantMode } from "@/stores/assistantStore";

interface IslandChatAiSelectorProps {
  assistantMode: AssistantMode;
  aiConfig: AiConfig;
  pickerOpen: boolean;
  statusHint: string;
  onToggleMode: () => void;
  onTogglePicker: () => void;
  onSelectProvider: (provider: AiProviderId, model?: string) => void;
  onCycleThinkingLevel: () => void;
}

export function IslandChatAiSelector({
  assistantMode,
  aiConfig,
  pickerOpen,
  statusHint,
  onToggleMode,
  onTogglePicker,
  onSelectProvider,
  onCycleThinkingLevel,
}: IslandChatAiSelectorProps) {
  const activePreset = AI_PROVIDER_PRESETS[aiConfig.provider];
  const activeModelMeta = activePreset.models.find((m) => m.id === aiConfig.model);
  const activeModelLabel = activeModelMeta?.label ?? aiConfig.model;

  return (
    <div data-testid="island-chat-ai-selector" className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Alternador rápido Modo Sem IA / IA na Nuvem */}
          <button
            type="button"
            onClick={onToggleMode}
            title="Alternar entre Modo Sem IA (Alexa) e IA na Nuvem"
            className={`inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-[10.5px] font-medium transition-colors duration-150 active:scale-95 ${
              assistantMode === "cloud-ai"
                ? "border-violet-400/35 bg-violet-500/14 text-violet-100 hover:bg-violet-500/22"
                : "border-white/10 bg-white/[0.04] text-[#D4D4E0] hover:bg-white/[0.09]"
            }`}
          >
            {assistantMode === "cloud-ai" ? (
              <Sparkles className="h-3 w-3 text-violet-300" />
            ) : (
              <Cpu className="h-3 w-3 text-sky-400" />
            )}
            <span>{assistantMode === "cloud-ai" ? "IA Nuvem" : "Sem IA"}</span>
          </button>

          {/* Seletor de Provedor/Modelo + Nível de Pensamento quando em IA Nuvem */}
          {assistantMode === "cloud-ai" && (
            <>
              <button
                type="button"
                onClick={onTogglePicker}
                aria-expanded={pickerOpen}
                aria-label="Selecionar provedor e modelo de IA"
                title="Escolher provedor e modelo de IA"
                className="inline-flex h-6 max-w-[190px] items-center gap-1 rounded-full border border-white/12 bg-white/[0.05] px-2.5 text-[10.5px] font-medium text-[#E4E4F0] transition-colors hover:bg-white/[0.11] active:scale-95"
              >
                <span className="truncate">
                  {activePreset.shortLabel} · {activeModelLabel}
                </span>
                <ChevronDown
                  className={`h-3 w-3 shrink-0 text-[#9898AD] transition-transform duration-150 ${
                    pickerOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              <button
                type="button"
                onClick={onCycleThinkingLevel}
                title="Alternar nível de pensamento (Off / Baixo / Médio / Alto)"
                aria-label="Alternar nível de pensamento"
                className="inline-flex h-6 items-center gap-1 rounded-full border border-violet-400/30 bg-violet-500/12 px-2 text-[10.5px] font-medium text-violet-200 transition-colors hover:bg-violet-500/20 active:scale-95"
              >
                <Brain className="h-3 w-3" />
                <span>{THINKING_LEVEL_META[aiConfig.thinkingLevel].short}</span>
              </button>
            </>
          )}
        </div>

        <p className="min-w-0 truncate text-[10.5px] text-[#8E8EA6]">{statusHint}</p>
      </div>

      {/* Gaveta inline limpa para escolher Provedor e Modelo direto abaixo do chat */}
      <AnimatePresence initial={false}>
        {assistantMode === "cloud-ai" && pickerOpen && (
          <motion.div
            data-testid="island-ai-picker-panel"
            initial={{ opacity: 0, height: 0, y: -4 }}
            animate={{ opacity: 1, height: "auto", y: 0 }}
            exit={{ opacity: 0, height: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className="overflow-hidden"
          >
            <div className="flex flex-col gap-2 rounded-xl border border-white/10 bg-[#0A0A10]/95 p-2.5">
              {/* Seleção rápida dos 4 provedores */}
              <div className="grid grid-cols-4 gap-1.5">
                {AI_PROVIDER_ORDER.map((providerId) => {
                  const preset = AI_PROVIDER_PRESETS[providerId];
                  const selected = aiConfig.provider === providerId;
                  return (
                    <button
                      key={providerId}
                      type="button"
                      onClick={() => onSelectProvider(providerId, preset.defaultModel)}
                      aria-pressed={selected}
                      className={`inline-flex h-7 items-center justify-center gap-1 rounded-lg border px-2 text-[10.5px] font-medium transition-colors active:scale-95 ${
                        selected
                          ? "border-violet-400/50 bg-violet-500/20 text-white"
                          : "border-white/[0.07] bg-white/[0.03] text-[#B4B4C7] hover:bg-white/[0.08] hover:text-white"
                      }`}
                    >
                      <span>{preset.shortLabel}</span>
                    </button>
                  );
                })}
              </div>

              {/* Modelos do provedor ativo */}
              <div className="flex flex-wrap gap-1">
                {activePreset.models.map((m) => {
                  const isActiveModel = aiConfig.model === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSelectProvider(aiConfig.provider, m.id)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                        isActiveModel
                          ? "border-violet-400/45 bg-violet-500/18 text-violet-100"
                          : "border-white/[0.06] bg-white/[0.02] text-[#9898AD] hover:bg-white/[0.07] hover:text-[#F4F4F8]"
                      }`}
                    >
                      {isActiveModel && <Check className="h-2.5 w-2.5 text-violet-300" />}
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
