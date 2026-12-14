import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  DEFAULT_MASCOT_APPEARANCE,
  type MascotAppearance,
  type MascotFunAnimation,
} from "@/lib/mascotCustomization";
import { soundEngine } from "@/lib/soundEngine";
import { MASCOT_STATE_META, type MascotState, useAssistantStore } from "@/stores/assistantStore";
import { useMascotCustomizationStore } from "@/stores/mascotCustomizationStore";
import { renderMascot25DFrame, type Mascot25DFrameState } from "./mascot25DRenderer";

export interface MascotPresentationProps {
  expressionOverride?: "happy" | "open" | "closed";
  handsOverride?: boolean;
  wavingHandStyle?: "circle" | "pill";
  badgeBubble?: boolean;
  badgeVariant?: "dots" | "alert";
  /** Sobrescreve a cor de energia/iluminação do mascote (ex.: fonte de poder ativa) */
  accentOverride?: { hex: string; rimHex: string; rgb: string } | null;
  glowIntensity?: "normal" | "intense";
  /** Permite clicar no pet para fazer carinho (reação feliz com estrelas) */
  interactive?: boolean;
  /** Faz cabeça, olhos e acessórios acompanharem o mouse em projeção esférica 2.5D */
  trackPointer?: boolean;
  /** Exibe headset no pet com balanço ritmado curtindo a música quando Spotify estiver tocando */
  musicVibing?: boolean;
  /** Exibe o headset musical do Spotify mesmo quando a música estiver pausada (ex.: aba Música) */
  showHeadset?: boolean;
  /** Exibe bandana esportiva de exercício na testa da Sexta-Feira (ex.: aba Academia/Treinos) */
  workoutHeadband?: boolean;
  /** Sobrescreve o visual equipado (útil para miniaturas do catálogo de customização) */
  appearanceOverride?: MascotAppearance | null;
  /** Desativa acessórios salvos neste render específico */
  disableCustomization?: boolean;
  /** Executa uma animação divertida/expressiva especial (Estúdio de Customização) */
  funAnimation?: MascotFunAnimation;
  /** Probabilidade (0..1) de disparar o efeito de carregar o Ki ao clicar com cabelo Super Saiyajin */
  kiTriggerChance?: number;
  /** Renderiza 1 único frame estático HiDPI sem loop rAF (0% CPU nos cards do catálogo) */
  staticPreview?: boolean;
  onPet?: () => void;
  onKiCharge?: () => void;
}

interface MinimalistPoroMascotProps extends MascotPresentationProps {
  state: MascotState;
  size?: number;
  lookX?: number;
  lookY?: number;
}

export function MinimalistPoroMascot({
  state,
  size = 44,
  lookX = 0,
  lookY = 0,
  expressionOverride,
  handsOverride,
  wavingHandStyle = "circle",
  badgeBubble = false,
  badgeVariant = "dots",
  accentOverride = null,
  glowIntensity = "normal",
  interactive = false,
  trackPointer = false,
  musicVibing = false,
  showHeadset = false,
  workoutHeadband = false,
  appearanceOverride,
  disableCustomization = false,
  funAnimation = "none",
  kiTriggerChance = 0.42,
  staticPreview = false,
  onPet,
  onKiCharge,
}: MinimalistPoroMascotProps) {
  const storeAppearance = useMascotCustomizationStore((s) => s.appearance);
  const appearance: MascotAppearance = disableCustomization
    ? DEFAULT_MASCOT_APPEARANCE
    : appearanceOverride !== undefined && appearanceOverride !== null
      ? appearanceOverride
      : storeAppearance;

  const baseMeta = MASCOT_STATE_META[state];
  const meta = accentOverride
    ? {
        ...baseMeta,
        hex: accentOverride.hex,
        rimHex: accentOverride.rimHex,
        rgb: accentOverride.rgb,
      }
    : baseMeta;

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const petTimerRef = useRef<number | null>(null);
  const kiTimerRef = useRef<number | null>(null);
  const petStartMsRef = useRef<number>(0);
  const kiStartMsRef = useRef<number>(0);
  const funStartMsRef = useRef<number>(0);

  const [isBlinking, setIsBlinking] = useState(false);
  const [isPetted, setIsPetted] = useState(false);
  const [isKiCharging, setIsKiCharging] = useState(false);

  const effectiveKiCharging = isKiCharging || funAnimation === "ki-charge";
  const activeFunAnimation: MascotFunAnimation = effectiveKiCharging
    ? "ki-charge"
    : isPetted
      ? "none"
      : funAnimation;

  // Marca início de uma nova funAnimation para cinemática pontual (ex.: pulo de surpresa)
  useEffect(() => {
    funStartMsRef.current = performance.now();
  }, [activeFunAnimation]);

  // Limpa timers de carinho e Ki ao desmontar
  useEffect(() => {
    return () => {
      if (petTimerRef.current) window.clearTimeout(petTimerRef.current);
      if (kiTimerRef.current) window.clearTimeout(kiTimerRef.current);
    };
  }, []);

  // Ângulos esféricos suaves (yaw/pitch) sem causar re-render React no mousemove
  const baseYaw = staticPreview ? 0.11 : Math.max(-0.38, Math.min(0.38, lookX * 0.36));
  const basePitch = staticPreview ? -0.02 : Math.max(-0.24, Math.min(0.24, lookY * 0.24));

  const targetYawRef = useRef(baseYaw);
  const targetPitchRef = useRef(basePitch);
  const currentYawRef = useRef(baseYaw);
  const currentPitchRef = useRef(basePitch);

  useEffect(() => {
    if (isPetted || effectiveKiCharging) {
      targetYawRef.current = 0;
      targetPitchRef.current = 0;
      return;
    }
    if (!trackPointer || state === "thinking" || state === "typing") {
      targetYawRef.current = baseYaw;
      targetPitchRef.current = basePitch;
    }
  }, [trackPointer, state, baseYaw, basePitch, isPetted, effectiveKiCharging]);

  // Rastreamento esférico 2.5D do cursor relativo ao centro do mascote
  useEffect(() => {
    if (!trackPointer || staticPreview || isPetted || effectiveKiCharging) return;

    const handleMove = (e: MouseEvent) => {
      const el = wrapperRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);

      if (dist < 1) {
        targetYawRef.current = 0;
        targetPitchRef.current = 0;
        return;
      }

      const mag = Math.tanh(dist / 145);
      targetYawRef.current = (dx / dist) * mag * 0.42;
      targetPitchRef.current = (dy / dist) * mag * 0.25;
    };

    const handleReset = () => {
      targetYawRef.current = baseYaw;
      targetPitchRef.current = basePitch;
    };

    window.addEventListener("mousemove", handleMove, { passive: true });
    document.addEventListener("mouseleave", handleReset);
    window.addEventListener("blur", handleReset);

    return () => {
      window.removeEventListener("mousemove", handleMove);
      document.removeEventListener("mouseleave", handleReset);
      window.removeEventListener("blur", handleReset);
    };
  }, [trackPointer, staticPreview, isPetted, effectiveKiCharging, baseYaw, basePitch]);

  // Piscar orgânico em intervalos variados (desligado em staticPreview)
  useEffect(() => {
    if (
      staticPreview ||
      state === "focus" ||
      state === "waving" ||
      state === "celebrating" ||
      isPetted ||
      effectiveKiCharging
    ) {
      setIsBlinking(false);
      return;
    }

    let timeoutId: number;
    let blinkEndId: number;

    const scheduleBlink = () => {
      const nextDelay = 2800 + Math.random() * 2600;
      timeoutId = window.setTimeout(() => {
        setIsBlinking(true);
        blinkEndId = window.setTimeout(() => {
          setIsBlinking(false);
          scheduleBlink();
        }, 125);
      }, nextDelay);
    };

    scheduleBlink();
    return () => {
      window.clearTimeout(timeoutId);
      window.clearTimeout(blinkEndId);
    };
  }, [staticPreview, state, isPetted, effectiveKiCharging]);

  // Dispara carinho — ou chance de carregar o Ki Super Saiyajin quando com o cabelo do Goku!
  const triggerPetting = useCallback(() => {
    targetYawRef.current = 0;
    targetPitchRef.current = 0;

    const hasSuperSaiyanHair = appearance.head === "super-saiyan";
    const shouldTriggerKi = hasSuperSaiyanHair && Math.random() < kiTriggerChance;

    if (shouldTriggerKi) {
      setIsPetted(false);
      setIsKiCharging(true);
      kiStartMsRef.current = performance.now();
      soundEngine.play("ki", useAssistantStore.getState().muted);
      onKiCharge?.();

      if (kiTimerRef.current) window.clearTimeout(kiTimerRef.current);
      kiTimerRef.current = window.setTimeout(() => {
        setIsKiCharging(false);
      }, 2850);
      return;
    }

    setIsKiCharging(false);
    setIsPetted(true);
    petStartMsRef.current = performance.now();
    soundEngine.play("pet", useAssistantStore.getState().muted);
    onPet?.();

    if (petTimerRef.current) window.clearTimeout(petTimerRef.current);
    petTimerRef.current = window.setTimeout(() => {
      setIsPetted(false);
    }, 1750);
  }, [appearance.head, kiTriggerChance, onKiCharge, onPet]);

  // Snapshot mutável lido dentro do loop rAF sem reiniciar o loop a cada render
  const framePropsRef = useRef({
    state,
    meta,
    appearance,
    isBlinking,
    isPetted,
    effectiveKiCharging,
    activeFunAnimation,
    expressionOverride,
    handsOverride,
    wavingHandStyle,
    badgeBubble,
    badgeVariant,
    glowIntensity,
    musicVibing,
    showHeadset,
    workoutHeadband,
  });

  framePropsRef.current = {
    state,
    meta,
    appearance,
    isBlinking,
    isPetted,
    effectiveKiCharging,
    activeFunAnimation,
    expressionOverride,
    handsOverride,
    wavingHandStyle,
    badgeBubble,
    badgeVariant,
    glowIntensity,
    musicVibing,
    showHeadset,
    workoutHeadband,
  };

  // Tamanho lógico do canvas com margem generosa (1.92x) para cabelo alto do Goku e aura Ki sem corte
  const canvasLogicalSize = Math.max(52, Math.round(size * 1.92));

  // Motor de renderização 2.5D HiDPI (estático nos thumbnails ou 60fps suave no mascote vivo)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext("2d");
    } catch {
      ctx = null;
    }
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pxSize = Math.round(canvasLogicalSize * dpr);
    if (canvas.width !== pxSize || canvas.height !== pxSize) {
      canvas.width = pxSize;
      canvas.height = pxSize;
    }

    const drawOne = (nowMs: number) => {
      if (!ctx) return;
      const p = framePropsRef.current;

      // Amortecimento suave de rotação da cabeça em 2.5D
      if (staticPreview) {
        currentYawRef.current = targetYawRef.current;
        currentPitchRef.current = targetPitchRef.current;
      } else {
        currentYawRef.current += (targetYawRef.current - currentYawRef.current) * 0.16;
        currentPitchRef.current += (targetPitchRef.current - currentPitchRef.current) * 0.16;
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const frameState: Mascot25DFrameState = {
        timeSec: staticPreview ? 0.35 : nowMs / 1000,
        state: p.state,
        meta: p.meta,
        appearance: p.appearance,
        yaw: currentYawRef.current,
        pitch: currentPitchRef.current,
        isBlinking: p.isBlinking,
        isPetted: p.isPetted,
        petElapsedSec: p.isPetted ? Math.max(0, (nowMs - petStartMsRef.current) / 1000) : 0,
        isKiCharging: p.effectiveKiCharging,
        kiElapsedSec: p.effectiveKiCharging ? Math.max(0, (nowMs - kiStartMsRef.current) / 1000) : 0,
        funAnimation: p.activeFunAnimation,
        funElapsedSec: Math.max(0, (nowMs - funStartMsRef.current) / 1000),
        expressionOverride: p.expressionOverride,
        handsOverride: p.handsOverride,
        wavingHandStyle: p.wavingHandStyle,
        badgeBubble: p.badgeBubble,
        badgeVariant: p.badgeVariant,
        glowIntensity: p.glowIntensity,
        musicVibing: p.musicVibing,
        showHeadset: p.showHeadset,
        workoutHeadband: p.workoutHeadband,
      };

      renderMascot25DFrame(ctx, canvasLogicalSize, canvasLogicalSize, frameState);
      ctx.restore();
    };

    if (staticPreview) {
      drawOne(performance.now());
      return;
    }

    let rafId = 0;
    const loop = (nowMs: number) => {
      if (typeof document === "undefined" || !document.hidden) {
        drawOne(nowMs);
      }
      rafId = window.requestAnimationFrame(loop);
    };

    drawOne(performance.now());
    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [
    canvasLogicalSize,
    staticPreview,
    appearance.head,
    appearance.eyes,
    appearance.neck,
    appearance.costume,
    state,
    meta.hex,
    showHeadset,
    workoutHeadband,
  ]);

  const showHands =
    handsOverride !== undefined
      ? handsOverride
      : activeFunAnimation === "greeting" || (state !== "idle" && state !== "focus");
  const isIntenseGlow = glowIntensity === "intense";

  return (
    <div
      ref={wrapperRef}
      data-testid={interactive ? "mascot-pet-trigger" : undefined}
      data-render-engine="canvas-2.5d"
      data-petted={isPetted ? "true" : "false"}
      data-ki-charging={effectiveKiCharging ? "true" : "false"}
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      title={
        interactive
          ? appearance.head === "super-saiyan"
            ? "Clique na Sexta-Feira (carinho ou chance de carregar o Ki Super Saiyajin!)"
            : "Clique para fazer carinho na Sexta-Feira"
          : undefined
      }
      aria-label={
        interactive
          ? `Fazer carinho na Sexta-Feira (estado ${meta.label})`
          : `Mascote Sexta-Feira no estado ${meta.label}`
      }
      onClick={
        interactive
          ? (e) => {
              e.stopPropagation();
              triggerPetting();
            }
          : undefined
      }
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                e.stopPropagation();
                triggerPetting();
              }
            }
          : undefined
      }
      className={`relative flex shrink-0 items-center justify-center select-none ${
        interactive
          ? "cursor-pointer rounded-full outline-none transition-transform duration-150 hover:scale-[1.04] active:scale-[0.94] focus-visible:ring-2 focus-visible:ring-violet-400/70"
          : ""
      }`}
      style={{ width: size, height: size }}
    >
      {/* Halo ambiente suave (em repouso estático nos thumbnails para zero custo de GPU) */}
      {staticPreview ? (
        <div
          className="pointer-events-none absolute inset-0 rounded-full blur-md"
          style={{
            opacity: 0.48,
            background: `radial-gradient(circle, rgba(${meta.rgb}, 0.56) 0%, rgba(${meta.rgb}, 0.1) 58%, transparent 78%)`,
          }}
        />
      ) : (
        <motion.div
          className={`pointer-events-none absolute rounded-full ${
            effectiveKiCharging
              ? "-inset-7 blur-2xl"
              : isIntenseGlow || isPetted
                ? "-inset-4 blur-xl"
                : "inset-0 blur-md"
          }`}
          animate={{
            opacity: effectiveKiCharging
              ? [0.78, 1, 0.84, 1, 0.78]
              : isPetted
                ? [0.68, 0.94, 0.68]
                : isIntenseGlow
                  ? [0.62, 0.92, 0.62]
                  : state === "focus"
                    ? [0.22, 0.34, 0.22]
                    : [0.42, 0.68, 0.42],
            scale: effectiveKiCharging
              ? [1.02, 1.24, 1.06, 1.26, 1.02]
              : isPetted
                ? [0.98, 1.16, 1.02]
                : isIntenseGlow
                  ? [0.96, 1.12, 0.96]
                  : state === "listening"
                    ? [0.92, 1.18, 0.92]
                    : [0.94, 1.06, 0.94],
          }}
          transition={{
            duration: effectiveKiCharging
              ? 0.34
              : isPetted
                ? 0.9
                : state === "listening"
                  ? 1.2
                  : 2.6,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          style={{
            background: effectiveKiCharging
              ? "radial-gradient(circle, rgba(254, 249, 195, 0.65) 0%, rgba(250, 204, 21, 0.62) 38%, rgba(245, 158, 11, 0.26) 68%, transparent 86%)"
              : isPetted
                ? "radial-gradient(circle, rgba(255, 255, 255, 0.32) 0%, rgba(244, 114, 182, 0.42) 34%, rgba(139, 92, 246, 0.45) 62%, transparent 84%)"
                : isIntenseGlow
                  ? `radial-gradient(circle, rgba(255, 255, 255, 0.36) 0%, rgba(${meta.rgb}, 0.68) 38%, rgba(${meta.rgb}, 0.16) 68%, transparent 84%)`
                  : `radial-gradient(circle, rgba(${meta.rgb}, 0.62) 0%, rgba(${meta.rgb}, 0.14) 58%, transparent 78%)`,
          }}
        />
      )}

      {/* Canvas 2.5D HiDPI (cy = 60% do canvas compensado com -translate-y-[60%] para centralizar o corpo exato no modo repouso!) */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-[60%]"
        style={{ width: canvasLogicalSize, height: canvasLogicalSize }}
      />

      {/* Marcadores semânticos invisíveis (acessibilidade + compatibilidade de testes sem custo visual) */}
      <span data-testid="mascot-eyes" className="sr-only" />
      {showHands && <span data-testid="mascot-hands" className="sr-only" />}
      {isPetted && <span data-testid="mascot-pet-sparkles" className="sr-only" />}
      {effectiveKiCharging && (
        <>
          <span data-testid="mascot-ki-aura" className="sr-only" />
          <span data-testid="mascot-ki-eyes" className="sr-only" />
        </>
      )}
      {(musicVibing || showHeadset) && <span data-testid="mascot-music-headset" className="sr-only" />}
      {workoutHeadband && <span data-testid="mascot-workout-headband" className="sr-only" />}
      {badgeBubble && (
        <span
          data-testid="mascot-badge-bubble"
          data-badge-variant={badgeVariant}
          className="sr-only"
        />
      )}
      {appearance.head !== "none" && (
        <span data-testid={`mascot-accessory-${appearance.head}`} className="sr-only" />
      )}
      {appearance.eyes !== "none" && (
        <span data-testid={`mascot-accessory-${appearance.eyes}`} className="sr-only" />
      )}
      {appearance.neck !== "none" && (
        <span data-testid={`mascot-accessory-${appearance.neck}`} className="sr-only" />
      )}
      {appearance.costume !== "none" && (
        <span data-testid={`mascot-costume-${appearance.costume}`} className="sr-only" />
      )}
    </div>
  );
}
