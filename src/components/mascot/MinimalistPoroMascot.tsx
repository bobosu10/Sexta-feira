import { useCallback, useEffect, useId, useRef, useState } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import {
  DEFAULT_MASCOT_APPEARANCE,
  type MascotAppearance,
  type MascotFunAnimation,
} from "@/lib/mascotCustomization";
import { soundEngine } from "@/lib/soundEngine";
import { MASCOT_STATE_META, type MascotState, useAssistantStore } from "@/stores/assistantStore";
import { useMascotCustomizationStore } from "@/stores/mascotCustomizationStore";
import {
  isFullHeadCover,
  MascotEyeAccessoryLayer,
  MascotFunOverlay,
  MascotHeadAccessoryLayer,
  MascotKiAuraBack,
  MascotKiAuraFront,
  MascotNeckAccessoryLayer,
  MascotPumpkinBody,
  shouldHideDefaultTuft,
} from "./MascotAccessories";

// Estrela pontiaguda minimalista inspirada na referência de carinho
const PET_STAR_PATH =
  "M 0 -7.2 L 1.45 -1.8 L 6.8 -2.1 L 2.25 0.85 L 4.25 6.4 L 0 2.55 L -4.25 6.4 L -2.25 0.85 L -6.8 -2.1 L -1.45 -1.8 Z";

const PET_SPARKLES: ReadonlyArray<{
  x: number;
  yStart: number;
  yEnd: number;
  dx: number;
  scale: number;
  peakOpacity: number;
  rotateStart: number;
  rotateEnd: number;
  delay: number;
  fill: string;
}> = [
  { x: 64, yStart: 12, yEnd: -20, dx: 2, scale: 1.08, peakOpacity: 0.96, rotateStart: -8, rotateEnd: 14, delay: 0, fill: "#FFFFFF" },
  { x: 44, yStart: 6, yEnd: -26, dx: -5, scale: 0.78, peakOpacity: 0.86, rotateStart: 10, rotateEnd: -12, delay: 0.08, fill: "#FFFFFF" },
  { x: 75, yStart: 16, yEnd: -14, dx: 6, scale: 0.86, peakOpacity: 0.62, rotateStart: -14, rotateEnd: 12, delay: 0.14, fill: "#EDE9FE" },
  { x: 58, yStart: 18, yEnd: -12, dx: -2, scale: 0.72, peakOpacity: 0.56, rotateStart: 6, rotateEnd: 24, delay: 0.2, fill: "#FFFFFF" },
  { x: 83, yStart: 8, yEnd: -22, dx: 8, scale: 0.64, peakOpacity: 0.74, rotateStart: 16, rotateEnd: -8, delay: 0.26, fill: "#F5F3FF" },
];

const GAZE_SPRING = { stiffness: 280, damping: 22, mass: 0.45 };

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
  /** Faz olhos e leve inclinação acompanharem o mouse na interface sem re-renders */
  trackPointer?: boolean;
  /** Exibe headset no pet com balanço ritmado curtindo a música quando Spotify estiver tocando */
  musicVibing?: boolean;
  /** Sobrescreve o visual equipado (útil para miniaturas do catálogo de customização) */
  appearanceOverride?: MascotAppearance | null;
  /** Desativa acessórios salvos neste render específico */
  disableCustomization?: boolean;
  /** Executa uma animação divertida/expressiva especial (Estúdio de Customização) */
  funAnimation?: MascotFunAnimation;
  /** Probabilidade (0..1) de disparar o efeito de carregar o Ki ao clicar com cabelo Super Saiyajin */
  kiTriggerChance?: number;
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
  appearanceOverride,
  disableCustomization = false,
  funAnimation = "none",
  kiTriggerChance = 0.42,
  onPet,
  onKiCharge,
}: MinimalistPoroMascotProps) {
  const uid = useId().replace(/:/g, "");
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
  const petTimerRef = useRef<number | null>(null);
  const kiTimerRef = useRef<number | null>(null);
  const [isBlinking, setIsBlinking] = useState(false);
  const [isPetted, setIsPetted] = useState(false);
  const [petBurstId, setPetBurstId] = useState(0);
  const [isKiCharging, setIsKiCharging] = useState(false);
  const [kiBurstId, setKiBurstId] = useState(0);

  const effectiveKiCharging = isKiCharging || funAnimation === "ki-charge";
  const activeFunAnimation: MascotFunAnimation = effectiveKiCharging
    ? "ki-charge"
    : isPetted
      ? "none"
      : funAnimation;

  // MotionValues para rastreamento expressivo do cursor (60-120fps sem re-render React)
  const rawEyeX = useMotionValue(0);
  const rawEyeY = useMotionValue(0);
  const springEyeX = useSpring(rawEyeX, GAZE_SPRING);
  const springEyeY = useSpring(rawEyeY, GAZE_SPRING);

  // Micro-parallax suave nos reflexos dos olhos, bochechas e inclinação da cabecinha
  const highlightX = useTransform(springEyeX, (v) => v * 0.16);
  const highlightY = useTransform(springEyeY, (v) => v * 0.16);
  const cheekX = useTransform(springEyeX, (v) => v * 0.42);
  const cheekY = useTransform(springEyeY, (v) => v * 0.34);
  const headTrackX = useTransform(springEyeX, (v) => v * 0.26);
  const headTrackY = useTransform(springEyeY, (v) => v * 0.2);
  const headTrackRotate = useTransform(springEyeX, (v) => v * 0.38);

  // Limpa timers de carinho e Ki ao desmontar
  useEffect(() => {
    return () => {
      if (petTimerRef.current) window.clearTimeout(petTimerRef.current);
      if (kiTimerRef.current) window.clearTimeout(kiTimerRef.current);
    };
  }, []);

  // Dispara reação feliz de carinho — ou chance de carregar o Ki quando com cabelo Super Saiyajin!
  const triggerPetting = useCallback(() => {
    rawEyeX.set(0);
    rawEyeY.set(0);

    const hasSuperSaiyanHair = appearance.head === "super-saiyan";
    const shouldTriggerKi = hasSuperSaiyanHair && Math.random() < kiTriggerChance;

    if (shouldTriggerKi) {
      setIsPetted(false);
      setIsKiCharging(true);
      setKiBurstId((n) => n + 1);
      soundEngine.play("ki", useAssistantStore.getState().muted);
      onKiCharge?.();

      if (kiTimerRef.current) window.clearTimeout(kiTimerRef.current);
      kiTimerRef.current = window.setTimeout(() => {
        setIsKiCharging(false);
      }, 2400);
      return;
    }

    setIsKiCharging(false);
    setIsPetted(true);
    setPetBurstId((n) => n + 1);
    soundEngine.play("pet", useAssistantStore.getState().muted);
    onPet?.();

    if (petTimerRef.current) window.clearTimeout(petTimerRef.current);
    petTimerRef.current = window.setTimeout(() => {
      setIsPetted(false);
    }, 1750);
  }, [appearance.head, kiTriggerChance, onKiCharge, onPet, rawEyeX, rawEyeY]);

  // Piscar orgânico em intervalos variados
  useEffect(() => {
    if (state === "focus" || state === "waving" || state === "celebrating" || isPetted) {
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
  }, [state, isPetted]);

  // Offset base de olhar vindo do estado ou props explícitas lookX/lookY
  const baseGazeX =
    state === "thinking"
      ? 3.8
      : state === "alert"
        ? -2.0
        : Math.max(-7.5, Math.min(7.5, lookX * 7.5));
  const baseGazeY =
    state === "thinking"
      ? -3.2
      : state === "typing"
        ? 2.8
        : Math.max(-5.2, Math.min(5.2, lookY * 5.2));

  // Sincroniza lookX/lookY quando não está rastreando o cursor globalmente
  useEffect(() => {
    if (isPetted) {
      rawEyeX.set(0);
      rawEyeY.set(0);
      return;
    }
    if (!trackPointer || state === "thinking" || state === "typing") {
      rawEyeX.set(baseGazeX);
      rawEyeY.set(baseGazeY);
    }
  }, [trackPointer, state, baseGazeX, baseGazeY, isPetted, rawEyeX, rawEyeY]);

  // Rastreamento expressivo do cursor relativo ao centro do próprio mascote
  useEffect(() => {
    if (!trackPointer || isPetted) return;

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
        rawEyeX.set(0);
        rawEyeY.set(0);
        return;
      }

      // Curva tanh suave: responde com vida já perto do pet e alcança amplitude total sem travar
      const mag = Math.tanh(dist / 130);
      const ux = dx / dist;
      const uy = dy / dist;

      rawEyeX.set(ux * mag * 8.2);
      rawEyeY.set(uy * mag * 5.8);
    };

    const handleReset = () => {
      rawEyeX.set(baseGazeX);
      rawEyeY.set(baseGazeY);
    };

    window.addEventListener("mousemove", handleMove, { passive: true });
    document.addEventListener("mouseleave", handleReset);
    window.addEventListener("blur", handleReset);

    return () => {
      window.removeEventListener("mousemove", handleMove);
      document.removeEventListener("mouseleave", handleReset);
      window.removeEventListener("blur", handleReset);
    };
  }, [trackPointer, isPetted, baseGazeX, baseGazeY, rawEyeX, rawEyeY]);

  const bodyAnimate = (() => {
    if (effectiveKiCharging) {
      return {
        x: [-1.4, 1.4, -1.6, 1.5, -1, 1.2, 0],
        y: [0, -2.6, -1.1, -3.2, -1.5, 0],
        rotate: [-1.2, 1.2, -1.4, 1.2, 0],
        scaleX: [1, 1.03, 0.98, 1.04, 1],
        scaleY: [1, 0.98, 1.04, 0.99, 1],
      };
    }
    if (isPetted) {
      return {
        x: 0,
        y: [0, 5.2, -3.5, 0.8, -1.6, 0],
        rotate: [0, -2.5, 4.8, -4.2, 2.4, 0],
        scaleX: [1, 1.15, 0.94, 1.04, 0.98, 1],
        scaleY: [1, 0.83, 1.07, 0.96, 1.02, 1],
      };
    }
    if (activeFunAnimation !== "none") {
      switch (activeFunAnimation) {
        case "dancing":
          return {
            x: [-2.5, 2.5, -2.5],
            y: [0, -4.5, 0, -4.5, 0],
            rotate: [-6.5, 6.5, -6.5],
            scaleX: [1, 1.05, 0.96, 1.05, 1],
            scaleY: [1, 0.95, 1.05, 0.95, 1],
          };
        case "proud":
          return {
            x: 0,
            y: [0, -5, -1.5, -4, 0],
            rotate: [0, -2.5, 2.5, 0],
            scaleX: [1, 1.06, 0.98, 1.04, 1],
            scaleY: [1, 1.05, 0.97, 1.03, 1],
          };
        case "love":
          return {
            x: 0,
            y: [0, -3.5, 0],
            rotate: [-3, 3, -3],
            scaleX: [1, 1.03, 1],
            scaleY: [1, 1.02, 1],
          };
        case "wink":
          return {
            x: 0,
            y: [0, -2, 0],
            rotate: [0, 5.5, 3, 0],
            scaleX: [1, 1.03, 1],
            scaleY: [1, 0.98, 1],
          };
        case "greeting":
          return {
            x: 0,
            y: [0, -4, 0, -2.5, 0],
            rotate: [0, -4, 4, -2, 0],
            scaleX: 1,
            scaleY: 1,
          };
        case "surprised":
          return {
            x: 0,
            y: [0, -9, 1.5, -3, 0],
            rotate: [0, -2, 2, 0],
            scaleX: [1, 0.92, 1.09, 0.99, 1],
            scaleY: [1, 1.1, 0.9, 1.02, 1],
          };
        case "yawn":
          return {
            x: 0,
            y: [0, 1.6, 0],
            rotate: [-1.5, 1.5, -1.5],
            scaleX: [1, 1.05, 1],
            scaleY: [1, 0.95, 1],
          };
        case "dizzy":
          return {
            x: [-2, 2, -1.5, 1.5, 0],
            y: [0, -2.5, 1, -2, 0],
            rotate: [-7, 7, -5, 5, 0],
            scaleX: 1,
            scaleY: 1,
          };
      }
    }
    switch (state) {
      case "waving":
        return { x: 0, y: [0, -2.5, 0], rotate: [0, -3, 2, 0], scaleX: 1, scaleY: 1 };
      case "thinking":
        return { x: 0, y: [0, -2, 0], rotate: [-2.5, 2.5, -2.5], scaleX: 1, scaleY: 1 };
      case "typing":
        return { x: 0, y: [0, 1.2, 0], rotate: 0, scaleX: [1, 1.02, 1], scaleY: [1, 0.98, 1] };
      case "listening":
        return { x: 0, y: [0, -1.8, 0], rotate: 0, scaleX: [1, 1.03, 1], scaleY: [1, 1.03, 1] };
      case "celebrating":
        return {
          x: 0,
          y: [0, -7, 0, -4, 0],
          rotate: [0, -4, 4, 0],
          scaleX: [1, 0.94, 1.07, 0.98, 1],
          scaleY: [1, 1.08, 0.92, 1.03, 1],
        };
      case "alert":
        return { x: 0, y: [0, -2, 0], rotate: [0, -6, 5, -3, 0], scaleX: 1, scaleY: 1 };
      case "focus":
        return { x: 0, y: [0, -1.2, 0], rotate: 0, scaleX: 1, scaleY: [1, 0.985, 1] };
      default:
        if (musicVibing) {
          return {
            x: 0,
            y: [0, 2.2, -1.6, 2.2, 0],
            rotate: [-3.8, 3.8, -3.8],
            scaleX: [1, 1.035, 0.98, 1.035, 1],
            scaleY: [1, 0.965, 1.025, 0.965, 1],
          };
        }
        return { x: 0, y: [0, -1.8, 0], rotate: 0, scaleX: 1, scaleY: [1, 1.015, 1] };
    }
  })();

  const bodyTransition = (() => {
    if (effectiveKiCharging) {
      return { duration: 0.26, repeat: Infinity, ease: "linear" as const };
    }
    if (isPetted) {
      return { duration: 0.95, ease: "easeInOut" as const };
    }
    if (activeFunAnimation !== "none") {
      switch (activeFunAnimation) {
        case "dancing":
          return { duration: 0.92, repeat: Infinity, ease: "easeInOut" as const };
        case "surprised":
          return { duration: 0.72, ease: "easeInOut" as const };
        case "yawn":
          return { duration: 2.2, repeat: Infinity, ease: "easeInOut" as const };
        default:
          return { duration: 1.25, repeat: Infinity, ease: "easeInOut" as const };
      }
    }
    switch (state) {
      case "celebrating":
        return { duration: 1.05, repeat: Infinity, ease: "easeInOut" as const };
      case "typing":
        return { duration: 0.42, repeat: Infinity, ease: "easeInOut" as const };
      case "alert":
        return { duration: 1.4, repeat: Infinity, ease: "easeInOut" as const };
      case "focus":
        return { duration: 4.2, repeat: Infinity, ease: "easeInOut" as const };
      default:
        if (musicVibing) {
          return { duration: 0.96, repeat: Infinity, ease: "easeInOut" as const };
        }
        return { duration: 2.6, repeat: Infinity, ease: "easeInOut" as const };
    }
  })();

  const showHappyEyes = effectiveKiCharging
    ? false
    : isPetted
      ? true
      : activeFunAnimation === "dancing" ||
          activeFunAnimation === "proud" ||
          activeFunAnimation === "greeting"
        ? true
        : expressionOverride
          ? expressionOverride === "happy"
          : state === "waving" || state === "celebrating";
  const showClosedEyes = effectiveKiCharging
    ? false
    : isPetted
      ? false
      : activeFunAnimation === "yawn"
        ? true
        : expressionOverride
          ? expressionOverride === "closed"
          : state === "focus" || isBlinking;
  const showHands =
    handsOverride !== undefined
      ? handsOverride
      : activeFunAnimation === "greeting" ||
          (state !== "idle" && state !== "focus");
  const isIntenseGlow = glowIntensity === "intense";

  return (
    <div
      ref={wrapperRef}
      data-testid={interactive ? "mascot-pet-trigger" : undefined}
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
      {/* Luz ambiente suave que reluz sobre e ao redor do mascote */}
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
          duration: effectiveKiCharging ? 0.34 : isPetted ? 0.9 : state === "listening" ? 1.2 : 2.6,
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

      <svg
        viewBox="0 0 120 100"
        width={size * 1.18}
        height={size}
        className="relative z-10 overflow-visible"
        fill="none"
      >
        <defs>
          {/* Corpo branco macio estilo pelucia minimalista / soft-3D */}
          <radialGradient id={`body-${uid}`} cx="42%" cy="30%" r="72%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="68%" stopColor="#F3F2FA" />
            <stop offset="100%" stopColor="#DDD9EE" />
          </radialGradient>

          {/* Reflexo colorido da luz do estado sobre as bordas do mascote */}
          <radialGradient id={`rim-${uid}`} cx="50%" cy="85%" r="68%">
            <stop offset="0%" stopColor={meta.hex} stopOpacity="0.48" />
            <stop offset="55%" stopColor={meta.rimHex} stopOpacity="0.16" />
            <stop offset="100%" stopColor={meta.hex} stopOpacity="0" />
          </radialGradient>

          <radialGradient id={`hand-${uid}`} cx="38%" cy="32%" r="70%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#DFDCEB" />
          </radialGradient>
        </defs>

        {/* Efeito de ondas sonoras no estado Ouvindo */}
        {state === "listening" && (
          <g stroke={meta.hex} strokeWidth="2.4" strokeLinecap="round">
            <motion.path
              d="M 16 40 Q 10 50 16 60"
              animate={{ opacity: [0.25, 0.95, 0.25], x: [0, -2.5, 0] }}
              transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
            />
            <motion.path
              d="M 104 40 Q 110 50 104 60"
              animate={{ opacity: [0.25, 0.95, 0.25], x: [0, 2.5, 0] }}
              transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
            />
          </g>
        )}

        {/* Anel pulsante suave no estado Alerta */}
        {state === "alert" && (
          <motion.ellipse
            cx="60"
            cy="52"
            rx="42"
            ry="32"
            stroke={meta.hex}
            strokeWidth="2"
            animate={{ opacity: [0.65, 0, 0.65], scale: [0.95, 1.14, 0.95] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "easeOut" }}
            style={{ transformOrigin: "60px 52px" }}
          />
        )}

        {/* Particulas orbitando no estado Pensando */}
        {state === "thinking" && (
          <g>
            {[
              { cx: 88, cy: 19, r: 3.1, delay: 0 },
              { cx: 98, cy: 25, r: 2.3, delay: 0.22 },
              { cx: 105, cy: 33, r: 1.8, delay: 0.44 },
            ].map((dot, idx) => (
              <motion.circle
                key={idx}
                cx={dot.cx}
                cy={dot.cy}
                r={dot.r}
                fill={meta.rimHex}
                animate={{ opacity: [0.25, 1, 0.25], y: [0, -3.5, 0] }}
                transition={{
                  duration: 1.1,
                  delay: dot.delay,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              />
            ))}
          </g>
        )}

        {/* Faiscas minimalistas no estado Celebrando */}
        {state === "celebrating" && (
          <g fill={meta.rimHex}>
            {[
              { cx: 22, cy: 24, r: 2.5, delay: 0 },
              { cx: 99, cy: 21, r: 2.8, delay: 0.18 },
              { cx: 60, cy: 11, r: 2.2, delay: 0.35 },
            ].map((spark, idx) => (
              <motion.circle
                key={idx}
                cx={spark.cx}
                cy={spark.cy}
                r={spark.r}
                animate={{ opacity: [0, 1, 0], scale: [0.6, 1.3, 0.6], y: [2, -5, 2] }}
                transition={{
                  duration: 0.95,
                  delay: spark.delay,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
                style={{ transformOrigin: `${spark.cx}px ${spark.cy}px` }}
              />
            ))}
          </g>
        )}

        {/* Sombra sutil flutuante abaixo do corpo */}
        <motion.ellipse
          cx="60"
          cy="89"
          rx="24"
          ry="4.5"
          fill={meta.hex}
          animate={{
            opacity: state === "celebrating" ? [0.28, 0.12, 0.28] : [0.22, 0.32, 0.22],
            scaleX: state === "celebrating" ? [1, 0.78, 1] : [1, 0.94, 1],
          }}
          transition={{ duration: bodyTransition.duration, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "60px 89px" }}
        />

        {/* Estrelinhas cintilantes subindo acima da cabecinha durante o carinho (referência visual) */}
        {isPetted && (
          <g key={`pet-burst-${petBurstId}`} data-testid="mascot-pet-sparkles" className="pointer-events-none">
            {PET_SPARKLES.map((star, idx) => (
              <motion.g
                key={idx}
                initial={{
                  opacity: 0,
                  x: star.x,
                  y: star.yStart,
                  scale: 0.32,
                  rotate: star.rotateStart,
                }}
                animate={{
                  opacity: [0, star.peakOpacity, star.peakOpacity * 0.8, 0],
                  x: [star.x, star.x + star.dx * 0.6, star.x + star.dx],
                  y: [star.yStart, (star.yStart + star.yEnd) * 0.55, star.yEnd],
                  scale: [0.32, star.scale * 1.12, star.scale, star.scale * 0.55],
                  rotate: [star.rotateStart, (star.rotateStart + star.rotateEnd) * 0.5, star.rotateEnd],
                }}
                transition={{
                  duration: 1.48,
                  delay: star.delay,
                  ease: [0.22, 1, 0.36, 1],
                }}
              >
                <path d={PET_STAR_PATH} fill={star.fill} />
              </motion.g>
            ))}
          </g>
        )}

        {/* Aura flamejante de Ki Super Saiyajin atrás do mascote */}
        {effectiveKiCharging && <MascotKiAuraBack key={`ki-back-${kiBurstId}`} uid={uid} />}

        {/* Efeitos flutuantes divertidos das animações aleatórias */}
        {activeFunAnimation !== "none" && activeFunAnimation !== "ki-charge" && (
          <MascotFunOverlay animation={activeFunAnimation} />
        )}

        {/* Grupo de micro-inclinação seguindo o cursor */}
        <motion.g
          style={{
            x: headTrackX,
            y: headTrackY,
            rotate: headTrackRotate,
            transformOrigin: "60px 55px",
          }}
        >
        {/* Grupo principal animado (corpo + rosto + maozinhas) */}
        <motion.g
          key={
            effectiveKiCharging
              ? `ki-body-${kiBurstId}`
              : isPetted
                ? `pet-body-${petBurstId}`
                : activeFunAnimation !== "none"
                  ? `fun-body-${activeFunAnimation}`
                  : "idle-body"
          }
          animate={bodyAnimate}
          transition={bodyTransition}
          style={{ transformOrigin: "60px 62px" }}
        >
          {/* Maozinhas flutuantes: ocultas no modo repouso (idle/focus) e visiveis apenas em acoes ativas */}
          {showHands && (
            <g data-testid="mascot-hands">
              {/* Maozinha esquerda flutuante */}
              <motion.circle
                cx="19"
                cy="66"
                r="8.5"
                fill={`url(#hand-${uid})`}
                stroke={meta.rimHex}
                strokeOpacity="0.45"
                strokeWidth="1"
                initial={{ opacity: 0, scale: 0.7 }}
                animate={
                  state === "typing"
                    ? { opacity: 1, scale: 1, y: [0, -6, 0], x: [0, 3, 0] }
                    : state === "celebrating"
                      ? { opacity: 1, scale: 1, y: [-14, -20, -14], x: [0, -2, 0] }
                      : state === "waving"
                        ? { opacity: 1, scale: 1, y: [0, 1.5, 0] }
                        : { opacity: 1, scale: 1, y: [0, -2, 0] }
                }
                transition={{
                  opacity: { duration: 0.16 },
                  scale: { duration: 0.18 },
                  y: {
                    duration: state === "typing" ? 0.28 : 2.2,
                    repeat: Infinity,
                    ease: "easeInOut",
                  },
                }}
              />

              {/* Maozinha direita flutuante (acena no estado waving!) */}
              {state === "waving" && wavingHandStyle === "pill" ? (
                <motion.rect
                  x="96"
                  y="36"
                  width="20"
                  height="10.5"
                  rx="5.25"
                  fill={`url(#hand-${uid})`}
                  filter={`url(#soft-glow-${uid})`}
                  initial={{ opacity: 0, scale: 0.72, rotate: -26 }}
                  animate={{
                    opacity: 1,
                    scale: 1,
                    rotate: [-44, -18, -48, -20, -44],
                    y: [0, -3.5, -1, -3.5, 0],
                  }}
                  transition={{
                    opacity: { duration: 0.18 },
                    scale: { duration: 0.2 },
                    rotate: { duration: 0.85, repeat: Infinity, ease: "easeInOut" },
                    y: { duration: 0.85, repeat: Infinity, ease: "easeInOut" },
                  }}
                  style={{ transformOrigin: "99px 46px" }}
                />
              ) : (
                <motion.circle
                  cx="101"
                  cy={state === "waving" ? "39" : "64"}
                  r="8.5"
                  fill={`url(#hand-${uid})`}
                  filter={`url(#soft-glow-${uid})`}
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={
                    state === "waving"
                      ? { opacity: 1, scale: 1, x: [0, 4, -3, 4, 0], y: [0, -6, -2, -6, 0] }
                      : state === "typing"
                        ? { opacity: 1, scale: 1, y: [-6, 0, -6], x: [0, -3, 0] }
                        : state === "celebrating"
                          ? { opacity: 1, scale: 1, y: [-18, -24, -18], x: [0, 2, 0] }
                          : state === "thinking"
                            ? { opacity: 1, scale: 1, x: [-12, -12], y: [-6, -8, -6] }
                            : { opacity: 1, scale: 1, y: [0, -2.2, 0] }
                  }
                  transition={{
                    opacity: { duration: 0.16 },
                    scale: { duration: 0.18 },
                    x: {
                      duration:
                        state === "waving"
                          ? 0.75
                          : state === "typing"
                            ? 0.28
                            : 2.3,
                      repeat: Infinity,
                      ease: "easeInOut",
                    },
                    y: {
                      duration:
                        state === "waving"
                          ? 0.75
                          : state === "typing"
                            ? 0.28
                            : 2.3,
                      repeat: Infinity,
                      ease: "easeInOut",
                    },
                  }}
                />
              )}
            </g>
          )}

          {/* Corpo squircle fofo inspirado no Poro + fantasia de Abóbora opcional */}
          {appearance.costume === "pumpkin" ? (
            <MascotPumpkinBody uid={uid} showStem={!isFullHeadCover(appearance.head)} />
          ) : (
            <g>
              {/* Topinho sutil fofinho (oculto quando chapéu/cabelo está equipado) */}
              {!shouldHideDefaultTuft(appearance.head, appearance.costume) && (
                <path
                  d="M 52 24 Q 56 17 61 23 Q 65 18 68 24"
                  fill={`url(#body-${uid})`}
                />
              )}
              <rect
                x="25"
                y="22"
                width="70"
                height="56"
                rx="27"
                fill={`url(#body-${uid})`}
              />
              {/* Luz do estado reluzindo suavemente sobre o corpo (ou brilho dourado no Ki) */}
              <rect
                x="25"
                y="22"
                width="70"
                height="56"
                rx="27"
                fill={effectiveKiCharging ? "#FACC15" : `url(#rim-${uid})`}
                opacity={effectiveKiCharging ? 0.24 : 1}
              />
              {/* Brilho especular suave no topo */}
              <ellipse
                cx="53"
                cy="31"
                rx="18"
                ry="5.5"
                fill="#FFFFFF"
                opacity="0.65"
              />
              {/* Borda iluminada pelo estado */}
              <rect
                x="25.75"
                y="22.75"
                width="68.5"
                height="54.5"
                rx="26.25"
                stroke={effectiveKiCharging ? "#FDE047" : meta.rimHex}
                strokeOpacity={effectiveKiCharging ? "0.92" : state === "focus" ? "0.28" : "0.55"}
                strokeWidth={effectiveKiCharging ? "2" : "1.5"}
              />
            </g>
          )}

          {/* Cachecol listrado sobre a base do corpo */}
          <MascotNeckAccessoryLayer neck={appearance.neck} />

          {/* Bochechas sutis (coram suavemente no carinho e animações divertidas) */}
          <motion.g style={{ x: cheekX, y: cheekY }}>
            <motion.ellipse
              cx="40"
              cy="57"
              rx="5"
              ry="2.6"
              initial={false}
              animate={{
                scale: isPetted || activeFunAnimation === "love" || activeFunAnimation === "proud" ? 1.28 : 1,
                opacity:
                  isPetted || activeFunAnimation === "love"
                    ? 0.52
                    : activeFunAnimation === "proud"
                      ? 0.45
                      : 0.16,
              }}
              transition={{ duration: 0.22 }}
              style={{ transformOrigin: "40px 57px" }}
              fill={
                activeFunAnimation === "proud"
                  ? "#FACC15"
                  : isPetted || activeFunAnimation === "love" || activeFunAnimation === "dizzy"
                    ? "#F472B6"
                    : meta.hex
              }
            />
            <motion.ellipse
              cx="80"
              cy="57"
              rx="5"
              ry="2.6"
              initial={false}
              animate={{
                scale: isPetted || activeFunAnimation === "love" || activeFunAnimation === "proud" ? 1.28 : 1,
                opacity:
                  isPetted || activeFunAnimation === "love"
                    ? 0.52
                    : activeFunAnimation === "proud"
                      ? 0.45
                      : 0.16,
              }}
              transition={{ duration: 0.22 }}
              style={{ transformOrigin: "80px 57px" }}
              fill={
                activeFunAnimation === "proud"
                  ? "#FACC15"
                  : isPetted || activeFunAnimation === "love" || activeFunAnimation === "dizzy"
                    ? "#F472B6"
                    : meta.hex
              }
            />
          </motion.g>

          {/* Olhos expressivos minimalistas seguindo o mouse com mola contínua */}
          <motion.g
            data-testid="mascot-eyes"
            style={{ x: springEyeX, y: springEyeY }}
          >
            {effectiveKiCharging ? (
              <g data-testid="mascot-ki-eyes">
                {/* Olhos determinados verde-esmeralda estilo Super Saiyajin */}
                <ellipse cx="47" cy="51" rx="4.4" ry="5.1" fill="#0F766E" stroke="#161321" strokeWidth="1.2" />
                <circle cx="46.2" cy="49.3" r="1.7" fill="#5EEAD4" />
                <ellipse cx="73" cy="51" rx="4.4" ry="5.1" fill="#0F766E" stroke="#161321" strokeWidth="1.2" />
                <circle cx="72.2" cy="49.3" r="1.7" fill="#5EEAD4" />
                {/* Sobrancelhas douradas determinadas */}
                <path d="M 39.5 43.5 L 53.5 46.8" stroke="#CA8A04" strokeWidth="2.8" strokeLinecap="round" />
                <path d="M 80.5 43.5 L 66.5 46.8" stroke="#CA8A04" strokeWidth="2.8" strokeLinecap="round" />
              </g>
            ) : activeFunAnimation === "love" ? (
              <g fill="#EC4899">
                <path
                  d="M 47 54.4 C 46.4 53.8 41.2 50.4 41.2 47.4 C 41.2 45.4 42.8 44 44.6 44 C 45.7 44 46.6 44.6 47 45.4 C 47.4 44.6 48.3 44 49.4 44 C 51.2 44 52.8 45.4 52.8 47.4 C 52.8 50.4 47.6 53.8 47 54.4 Z"
                />
                <path
                  d="M 73 54.4 C 72.4 53.8 67.2 50.4 67.2 47.4 C 67.2 45.4 68.8 44 70.6 44 C 71.7 44 72.6 44.6 73 45.4 C 73.4 44.6 74.3 44 75.4 44 C 77.2 44 78.8 45.4 78.8 47.4 C 78.8 50.4 73.6 53.8 73 54.4 Z"
                />
              </g>
            ) : activeFunAnimation === "wink" ? (
              <g>
                <ellipse cx="47" cy="50" rx="4.4" ry="5.5" fill="#161321" />
                <circle cx="45.6" cy="48.1" r="1.45" fill="#FFFFFF" opacity="0.9" />
                <path
                  d="M 67 52 Q 73 44.5 79 52"
                  stroke="#181524"
                  strokeWidth="4.1"
                  strokeLinecap="round"
                  fill="none"
                />
              </g>
            ) : activeFunAnimation === "dizzy" ? (
              <g stroke="#181524" strokeWidth="2.8" strokeLinecap="round" fill="none">
                <path d="M 43 47 L 51 53 M 51 47 L 43 53" />
                <path d="M 69 47 L 77 53 M 77 47 L 69 53" />
              </g>
            ) : showHappyEyes ? (
              <g
                stroke="#181524"
                strokeWidth={isPetted ? "4.7" : "4.2"}
                strokeLinecap="round"
                fill="none"
              >
                <path d={isPetted ? "M 40 53.5 Q 47 43 54 53.5" : "M 41 53 Q 47 44 53 53"} />
                <path d={isPetted ? "M 66 53.5 Q 73 43 80 53.5" : "M 67 53 Q 73 44 79 53"} />
              </g>
            ) : showClosedEyes ? (
              <g stroke="#181524" strokeWidth="3.4" strokeLinecap="round" fill="none">
                <path d="M 42 51 Q 47 55 52 51" />
                <path d="M 68 51 Q 73 55 78 51" />
              </g>
            ) : (
              <g>
                {/* Olho esquerdo */}
                <ellipse
                  cx="47"
                  cy="50"
                  rx={activeFunAnimation === "surprised" ? "5" : "4.4"}
                  ry={activeFunAnimation === "surprised" ? "6.2" : "5.5"}
                  fill="#161321"
                />
                <motion.circle
                  cx="45.6"
                  cy="48.1"
                  r={activeFunAnimation === "surprised" ? "1.8" : "1.45"}
                  fill="#FFFFFF"
                  opacity="0.9"
                  style={{ x: highlightX, y: highlightY }}
                />
                {/* Olho direito */}
                <ellipse
                  cx="73"
                  cy="50"
                  rx={activeFunAnimation === "surprised" ? "5" : "4.4"}
                  ry={activeFunAnimation === "surprised" ? "6.2" : "5.5"}
                  fill="#161321"
                />
                <motion.circle
                  cx="71.6"
                  cy="48.1"
                  r={activeFunAnimation === "surprised" ? "1.8" : "1.45"}
                  fill="#FFFFFF"
                  opacity="0.9"
                  style={{ x: highlightX, y: highlightY }}
                />
              </g>
            )}

            {/* Óculos escuros ou redondos acompanhando suavemente o rosto */}
            <MascotEyeAccessoryLayer eyes={appearance.eyes} />
          </motion.g>

          {/* Acessórios de cabeça / cabelo (Coroa, Natal, Bruxa, Touca, Festa, Lacinho, Super Saiyajin) */}
          <MascotHeadAccessoryLayer
            head={appearance.head}
            uid={uid}
            isChargingKi={effectiveKiCharging}
          />

          {/* Headset estiloso quando o Spotify estiver tocando (curtindo a vibe da música) */}
          {musicVibing && (
            <motion.g
              data-testid="mascot-music-headset"
              initial={{ opacity: 0, y: -5, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: "spring", stiffness: 420, damping: 26 }}
              style={{ transformOrigin: "60px 44px" }}
            >
              {/* Arco superior do headset */}
              <path
                d="M 22 47 C 21 11, 99 11, 98 47"
                stroke="#1E222D"
                strokeWidth="6.4"
                strokeLinecap="round"
                fill="none"
              />
              {/* Brilho metálico suave no topo do arco */}
              <path
                d="M 35 23.5 C 49 16.5, 71 16.5, 85 23.5"
                stroke="#4D556E"
                strokeWidth="1.9"
                strokeLinecap="round"
                fill="none"
                opacity="0.85"
              />
              {/* Detalhe verde Spotify sutil no revestimento interno do arco */}
              <path
                d="M 43 20.5 C 54 17, 66 17, 77 20.5"
                stroke="#1DB954"
                strokeWidth="1.5"
                strokeLinecap="round"
                fill="none"
                opacity="0.92"
              />

              {/* Concha esquerda (almofada + cápsula + LED verde) */}
              <rect x="20.5" y="38.5" width="7.2" height="21" rx="3.6" fill="#14171F" />
              <rect
                x="14.2"
                y="40.2"
                width="9.2"
                height="17.6"
                rx="4.6"
                fill="#272C3A"
                stroke="#424960"
                strokeWidth="1.2"
              />
              <rect x="16.2" y="44.5" width="2.3" height="9" rx="1.15" fill="#1DB954" />

              {/* Concha direita (almofada + cápsula + LED verde) */}
              <rect x="92.3" y="38.5" width="7.2" height="21" rx="3.6" fill="#14171F" />
              <rect
                x="96.6"
                y="40.2"
                width="9.2"
                height="17.6"
                rx="4.6"
                fill="#272C3A"
                stroke="#424960"
                strokeWidth="1.2"
              />
              <rect x="101.5" y="44.5" width="2.3" height="9" rx="1.15" fill="#1DB954" />

              {/* Nota musical vetorial sutil flutuando no ritmo */}
              <motion.g
                animate={{
                  opacity: [0, 0.92, 0.85, 0],
                  y: [3, -4, -9, -13],
                  x: [0, 2, 4, 5],
                  rotate: [-8, 8, -4, 6],
                }}
                transition={{ duration: 1.92, repeat: Infinity, ease: "easeOut" }}
                style={{ transformOrigin: "102px 24px" }}
              >
                <path
                  d="M 101 25 L 101 16 L 107 14.5 L 107 22.5"
                  stroke="#4ADE80"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
                <circle cx="99.3" cy="25.2" r="2.1" fill="#4ADE80" />
                <circle cx="105.3" cy="22.8" r="2.1" fill="#4ADE80" />
              </motion.g>
            </motion.g>
          )}

          {/* Mini bolha expressiva (...) ou alerta (!) no topo esquerdo */}
          {badgeBubble && (
            <motion.g
              data-testid="mascot-badge-bubble"
              data-badge-variant={badgeVariant}
              initial={{ opacity: 0, scale: 0.65, y: 4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 460, damping: 24 }}
              style={{ transformOrigin: "34px 27px" }}
            >
              {badgeVariant === "alert" ? (
                <>
                  <circle
                    cx="34"
                    cy="27"
                    r="10.4"
                    fill="#F59E0B"
                    stroke="#07070C"
                    strokeWidth="2.4"
                  />
                  <rect x="32.6" y="21.4" width="2.8" height="7.4" rx="1.4" fill="#120B02" />
                  <circle cx="34" cy="31.8" r="1.55" fill="#120B02" />
                </>
              ) : (
                <>
                  <circle
                    cx="34"
                    cy="27"
                    r="10.2"
                    fill="#38BDF8"
                    stroke="#07070C"
                    strokeWidth="2.4"
                  />
                  <circle cx="29.6" cy="27" r="1.45" fill="#0B1220" />
                  <circle cx="34" cy="27" r="1.45" fill="#0B1220" />
                  <circle cx="38.4" cy="27" r="1.45" fill="#0B1220" />
                </>
              )}
            </motion.g>
          )}
        </motion.g>
        </motion.g>

        {/* Raios elétricos e partículas frontais de Ki Super Saiyajin */}
        {effectiveKiCharging && <MascotKiAuraFront />}
      </svg>
    </div>
  );
}
