import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowLeft,
  Check,
  RotateCcw,
  Shuffle,
  Sparkles,
} from "lucide-react";
import { MascotRenderer } from "@/components/mascot/MascotRenderer";
import {
  buildRandomMascotAppearance,
  countEquippedItems,
  DEFAULT_MASCOT_APPEARANCE,
  MASCOT_CATALOG,
  MASCOT_SLOT_LABELS,
  RANDOM_STUDIO_ANIMATIONS,
  type MascotAppearance,
  type MascotCatalogItem,
  type MascotFunAnimation,
  type MascotSlot,
} from "@/lib/mascotCustomization";
import { soundEngine } from "@/lib/soundEngine";
import { useAssistantStore } from "@/stores/assistantStore";
import { useMascotCustomizationStore } from "@/stores/mascotCustomizationStore";

interface MascotCustomizerStudioProps {
  onBack: () => void;
}

type CategoryFilter = "all" | MascotSlot;

const CATEGORY_TABS: ReadonlyArray<{ id: CategoryFilter; label: string }> = [
  { id: "all", label: "Todos" },
  { id: "head", label: MASCOT_SLOT_LABELS.head },
  { id: "eyes", label: MASCOT_SLOT_LABELS.eyes },
  { id: "neck", label: MASCOT_SLOT_LABELS.neck },
  { id: "costume", label: MASCOT_SLOT_LABELS.costume },
];

export function MascotCustomizerStudio({ onBack }: MascotCustomizerStudioProps) {
  const muted = useAssistantStore((s) => s.muted);
  const appearance = useMascotCustomizationStore((s) => s.appearance);
  const toggleSlotItem = useMascotCustomizationStore((s) => s.toggleSlotItem);
  const setAppearance = useMascotCustomizationStore((s) => s.setAppearance);
  const resetAppearance = useMascotCustomizationStore((s) => s.resetAppearance);

  const [category, setCategory] = useState<CategoryFilter>("all");
  const [activeFunAnim, setActiveFunAnim] = useState<MascotFunAnimation>("greeting");
  const [errorFeedback, setErrorFeedback] = useState<string | null>(null);

  const animTimerRef = useRef<number | null>(null);
  const randomIntervalRef = useRef<number | null>(null);
  const lastRandomIdxRef = useRef<number>(-1);

  const equippedCount = countEquippedItems(appearance);

  const triggerTemporaryAnim = useCallback(
    (anim: MascotFunAnimation, durationMs = 2200) => {
      setActiveFunAnim(anim);
      if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
      animTimerRef.current = window.setTimeout(() => {
        setActiveFunAnim("none");
      }, durationMs);
    },
    []
  );

  // Saudação inicial rápida ao abrir o estúdio
  useEffect(() => {
    animTimerRef.current = window.setTimeout(() => {
      setActiveFunAnim("none");
    }, 1800);

    return () => {
      if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
      if (randomIntervalRef.current) window.clearInterval(randomIntervalRef.current);
    };
  }, []);

  // Animações divertidas aleatórias periódicas enquanto o estúdio está aberto
  useEffect(() => {
    const pickAndPlayRandom = () => {
      if (typeof document !== "undefined" && document.hidden) return;
      let nextIdx = Math.floor(Math.random() * RANDOM_STUDIO_ANIMATIONS.length);
      if (nextIdx === lastRandomIdxRef.current) {
        nextIdx = (nextIdx + 1) % RANDOM_STUDIO_ANIMATIONS.length;
      }
      lastRandomIdxRef.current = nextIdx;
      const chosen = RANDOM_STUDIO_ANIMATIONS[nextIdx];
      triggerTemporaryAnim(chosen.id, 2250);
    };

    randomIntervalRef.current = window.setInterval(pickAndPlayRandom, 5200);
    return () => {
      if (randomIntervalRef.current) window.clearInterval(randomIntervalRef.current);
    };
  }, [triggerTemporaryAnim]);

  const handleToggleItem = async (item: MascotCatalogItem) => {
    setErrorFeedback(null);
    const willEquip = appearance[item.slot] !== item.value;
    try {
      await toggleSlotItem(item.slot, item.value as MascotAppearance[MascotSlot]);
      if (willEquip) {
        if (item.value === "super-saiyan") {
          soundEngine.play("ki", muted);
          triggerTemporaryAnim("ki-charge", 2850);
        } else {
          soundEngine.play("equip", muted);
          triggerTemporaryAnim(item.reaction, 2100);
        }
      } else {
        soundEngine.play("tick", muted);
        triggerTemporaryAnim("wink", 1500);
      }
    } catch (err) {
      setErrorFeedback(
        err instanceof Error ? `Erro ao salvar visual: ${err.message}` : "Erro ao salvar visual."
      );
    }
  };

  const handleRandomLook = async () => {
    setErrorFeedback(null);
    try {
      const next = buildRandomMascotAppearance();
      await setAppearance(next);
      if (next.head === "super-saiyan") {
        soundEngine.play("ki", muted);
        triggerTemporaryAnim("ki-charge", 2850);
      } else {
        soundEngine.play("equip", muted);
        triggerTemporaryAnim("dancing", 2100);
      }
    } catch (err) {
      setErrorFeedback(
        err instanceof Error ? `Erro ao sortear visual: ${err.message}` : "Erro ao sortear visual."
      );
    }
  };

  const handleResetLook = async () => {
    setErrorFeedback(null);
    try {
      await resetAppearance();
      soundEngine.play("tick", muted);
      triggerTemporaryAnim("greeting", 1700);
    } catch (err) {
      setErrorFeedback(
        err instanceof Error ? `Erro ao limpar visual: ${err.message}` : "Erro ao limpar visual."
      );
    }
  };

  const handlePlayRandomFun = () => {
    let nextIdx = Math.floor(Math.random() * RANDOM_STUDIO_ANIMATIONS.length);
    if (nextIdx === lastRandomIdxRef.current) {
      nextIdx = (nextIdx + 1) % RANDOM_STUDIO_ANIMATIONS.length;
    }
    lastRandomIdxRef.current = nextIdx;
    const chosen = RANDOM_STUDIO_ANIMATIONS[nextIdx];
    soundEngine.play("tick", muted);
    triggerTemporaryAnim(chosen.id, 2250);
  };

  const filteredItems =
    category === "all"
      ? MASCOT_CATALOG
      : MASCOT_CATALOG.filter((item) => item.slot === category);

  const stageGlowBg =
    activeFunAnim === "ki-charge"
      ? "radial-gradient(circle at 50% 52%, rgba(250, 204, 21, 0.28) 0%, rgba(245, 158, 11, 0.12) 44%, transparent 72%)"
      : appearance.costume === "pumpkin"
        ? "radial-gradient(circle at 50% 52%, rgba(249, 115, 22, 0.22) 0%, rgba(139, 92, 246, 0.08) 46%, transparent 74%)"
        : "radial-gradient(circle at 50% 52%, rgba(139, 92, 246, 0.22) 0%, rgba(99, 102, 241, 0.08) 46%, transparent 74%)";

  return (
    <div
      data-testid="mascot-customizer-studio"
      className="mx-auto flex w-full max-w-[1440px] flex-col gap-5"
    >
      {/* Cabeçalho do Estúdio */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-[#15151E] px-5 py-4">
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Voltar para o Início"
            className="inline-flex h-9 items-center gap-2 rounded-full bg-white/[0.06] px-3.5 text-[12.5px] font-medium text-[#E4E4F0] transition-colors duration-150 hover:bg-white/[0.12] hover:text-white active:scale-95"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Voltar</span>
          </button>

          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[17px] font-semibold tracking-[-0.025em] text-[#F4F4F8]">
                Estúdio da Sexta-Feira
              </h2>
              <span className="rounded-full bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-medium text-violet-200 tabular-nums">
                {equippedCount === 0
                  ? "Visual clássico"
                  : `${equippedCount} ${equippedCount === 1 ? "item" : "itens"}`}
              </span>
            </div>
            <p className="text-[12px] text-[#8A8AA2]">
              Personalize o visual do mascote — sincronizado em tempo real com a Ilha Dinâmica.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleRandomLook()}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/[0.07] px-3.5 text-[12px] font-medium text-[#E6E6F2] transition-colors duration-150 hover:bg-white/[0.13] hover:text-white active:scale-95"
          >
            <Shuffle className="h-3.5 w-3.5" />
            <span>Aleatório</span>
          </button>

          <button
            type="button"
            disabled={equippedCount === 0}
            onClick={() => void handleResetLook()}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/[0.05] px-3.5 text-[12px] font-medium text-[#A4A4BC] transition-colors duration-150 hover:bg-white/[0.11] hover:text-white active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Limpar</span>
          </button>
        </div>
      </div>

      {errorFeedback && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-500/15 px-4 py-2.5 text-[12.5px] font-medium text-rose-200"
        >
          {errorFeedback}
        </div>
      )}

      {/* Split principal: Palco grande limpo à esquerda + Catálogo de acessórios à direita */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(310px,0.92fr)_1.28fr]">
        {/* Esquerda: Palco interativo limpo com a Sexta-Feira grande */}
        <section
          data-testid="mascot-studio-stage"
          className="relative flex min-h-[390px] flex-col items-center justify-center overflow-hidden rounded-3xl bg-[#13131C] p-6"
        >
          <div
            className="pointer-events-none absolute inset-0 transition-opacity duration-300"
            style={{ background: stageGlowBg }}
          />

          {/* Botão discreto no topo direito para disparar uma animação divertida manualmente */}
          <div className="absolute right-4 top-4 z-10">
            <button
              type="button"
              onClick={handlePlayRandomFun}
              aria-label="Fazer animação divertida aleatória"
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/[0.06] px-3 text-[11.5px] font-medium text-[#C8C8DC] transition-colors duration-150 hover:bg-white/[0.12] hover:text-white active:scale-95"
            >
              <Sparkles className="h-3.5 w-3.5 text-violet-300" />
              <span>Animar</span>
            </button>
          </div>

          {/* Palco central limpo com espaço generoso para chapéus altos e cabelo Super Saiyajin */}
          <div className="relative z-10 flex w-full flex-1 items-center justify-center pt-6">
            <MascotRenderer
              state="idle"
              size={224}
              interactive
              trackPointer
              glowIntensity="intense"
              funAnimation={activeFunAnim}
            />
          </div>
        </section>

        {/* Direita: Catálogo de opções visuais */}
        <section
          data-testid="mascot-studio-catalog"
          className="flex flex-col gap-4 rounded-3xl bg-[#13131C] p-5"
        >
          {/* Filtros de categoria */}
          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORY_TABS.map((tab) => {
              const isActive = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setCategory(tab.id);
                    soundEngine.play("tick", muted);
                  }}
                  className={`h-8 rounded-full px-3.5 text-[12px] font-medium transition-colors duration-150 active:scale-95 ${
                    isActive
                      ? "bg-violet-500/25 text-violet-100"
                      : "bg-white/[0.05] text-[#9898B0] hover:bg-white/[0.1] hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Grade de itens com prévia 2.5D estática */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {filteredItems.map((item) => {
              const isEquipped = appearance[item.slot] === item.value;
              const previewAppearance: MascotAppearance = {
                ...DEFAULT_MASCOT_APPEARANCE,
                [item.slot]: item.value,
              };

              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`mascot-option-${item.slot}-${item.value}`}
                  aria-pressed={isEquipped}
                  onClick={() => void handleToggleItem(item)}
                  className={`group relative flex flex-col items-center gap-2 rounded-2xl p-3.5 text-center transition-colors duration-150 active:scale-[0.97] ${
                    isEquipped
                      ? "bg-[#212132] ring-2 ring-violet-400/75"
                      : "bg-[#1A1A26] hover:bg-[#222231]"
                  }`}
                >
                  {/* Check de equipado */}
                  {isEquipped && (
                    <motion.span
                      initial={{ scale: 0.7, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                      className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-400 text-[#071A12]"
                    >
                      <Check className="h-3 w-3 stroke-[3]" />
                    </motion.span>
                  )}

                  {/* Prévia viva 2.5D estática (0% CPU nos cards do catálogo) */}
                  <div className="flex h-[82px] w-full items-center justify-center pt-3">
                    <MascotRenderer
                      state="idle"
                      size={60}
                      staticPreview
                      appearanceOverride={previewAppearance}
                    />
                  </div>

                  <div className="w-full">
                    <p className="truncate text-[12.5px] font-semibold text-[#F4F4F8]">
                      {item.label}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[10.5px] leading-[1.35] text-[#8E8EA6]">
                      {item.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
