import {
  forwardRef,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";
import { motion, useReducedMotion, type HTMLMotionProps } from "motion/react";
import {
  mountLiquidGlassWebGL,
  parseRgbTriplet,
  type LiquidGlassCanvasHandle,
} from "./liquidGlassShader";

export type LiquidGlassVariant =
  | "clear"
  | "accent"
  | "bright"
  | "emerald"
  | "amber"
  | "danger";

export interface LiquidGlassButtonProps
  extends Omit<
    ButtonHTMLAttributes<HTMLButtonElement>,
    "onAnimationStart" | "onDrag" | "onDragStart" | "onDragEnd" | "style"
  > {
  variant?: LiquidGlassVariant;
  /** Tripla RGB opcional (ex.: "139, 92, 246") para tingimento dinâmico quando `variant="accent"`. */
  accentRgb?: string;
  /** Habilita camada WebGL2 óptica sob demanda (apenas durante hover/press, zero custo em repouso). */
  enableWebGL?: boolean;
  style?: CSSProperties;
  children: ReactNode;
}

const VARIANT_PRESETS: Record<
  LiquidGlassVariant,
  { rgb: string; bgAlpha: number; textClass: string; specularAlpha: number }
> = {
  clear: {
    rgb: "255, 255, 255",
    bgAlpha: 0.1,
    textClass: "text-white/95",
    specularAlpha: 0.3,
  },
  accent: {
    rgb: "139, 92, 246",
    bgAlpha: 0.24,
    textClass: "text-white",
    specularAlpha: 0.34,
  },
  bright: {
    rgb: "255, 255, 255",
    bgAlpha: 0.9,
    textClass: "text-[#07070C]",
    specularAlpha: 0.45,
  },
  emerald: {
    rgb: "37, 211, 102",
    bgAlpha: 0.26,
    textClass: "text-[#DCFCE7]",
    specularAlpha: 0.34,
  },
  amber: {
    rgb: "245, 158, 11",
    bgAlpha: 0.22,
    textClass: "text-amber-100",
    specularAlpha: 0.32,
  },
  danger: {
    rgb: "244, 63, 94",
    bgAlpha: 0.18,
    textClass: "text-rose-100",
    specularAlpha: 0.28,
  },
};

const LIQUID_SPRING = {
  type: "spring" as const,
  stiffness: 460,
  damping: 25,
  mass: 0.65,
};

/**
 * Botão com estética Liquid Glass inspirada em `github.com/bilalgursen/liquid-glass`:
 * - Superfície translúcida com menisco especular, brilho Fresnel e aberração cromática sutil (sem borda rígida)
 * - Física de mola (swell no hover + compressão de gel no clique)
 * - Lente WebGL2 sob demanda montada apenas durante interação e suspensa em idle para consumo 24/7 mínimo
 */
export const LiquidGlassButton = forwardRef<HTMLButtonElement, LiquidGlassButtonProps>(
  function LiquidGlassButton(
    {
      variant = "clear",
      accentRgb,
      enableWebGL = true,
      className = "",
      style,
      disabled,
      onPointerEnter,
      onPointerMove,
      onPointerLeave,
      onPointerDown,
      onPointerUp,
      onPointerCancel,
      children,
      type = "button",
      ...rest
    },
    forwardedRef
  ) {
    const prefersReducedMotion = useReducedMotion();
    const localBtnRef = useRef<HTMLButtonElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const glHandleRef = useRef<LiquidGlassCanvasHandle | null>(null);
    const pointerRef = useRef({ x: 0.5, y: 0.32, hovered: false, pressed: false });
    const unmountTimerRef = useRef<number | null>(null);

    const [canvasMounted, setCanvasMounted] = useState(false);

    const preset = VARIANT_PRESETS[variant];
    const resolvedRgb = variant === "accent" && accentRgb ? accentRgb : preset.rgb;

    const assignRefs = useCallback(
      (node: HTMLButtonElement | null) => {
        localBtnRef.current = node;
        if (typeof forwardedRef === "function") {
          forwardedRef(node);
        } else if (forwardedRef) {
          forwardedRef.current = node;
        }
      },
      [forwardedRef]
    );

    // Monta/desmonta o contexto WebGL2 apenas enquanto o botão está ativo (0 recursos em idle)
    useEffect(() => {
      if (!canvasMounted || !enableWebGL || prefersReducedMotion || !canvasRef.current) {
        return;
      }
      const handle = mountLiquidGlassWebGL(canvasRef.current, parseRgbTriplet(resolvedRgb));
      glHandleRef.current = handle;
      if (handle) {
        const p = pointerRef.current;
        handle.updateTargets(p.x, p.y, p.hovered ? 1 : 0, p.pressed ? 1 : 0);
      }
      return () => {
        handle?.dispose();
        glHandleRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [canvasMounted, enableWebGL, prefersReducedMotion]);

    useEffect(() => {
      glHandleRef.current?.setTint(parseRgbTriplet(resolvedRgb));
    }, [resolvedRgb]);

    useEffect(() => {
      return () => {
        if (unmountTimerRef.current !== null) {
          window.clearTimeout(unmountTimerRef.current);
        }
      };
    }, []);

    const syncPointerCss = (e: PointerEvent<HTMLButtonElement>) => {
      const el = localBtnRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      const ny = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
      pointerRef.current.x = nx;
      pointerRef.current.y = ny;
      el.style.setProperty("--lg-x", `${(nx * 100).toFixed(1)}%`);
      el.style.setProperty("--lg-y", `${(ny * 100).toFixed(1)}%`);
    };

    const handlePointerEnter = (e: PointerEvent<HTMLButtonElement>) => {
      if (unmountTimerRef.current !== null) {
        window.clearTimeout(unmountTimerRef.current);
        unmountTimerRef.current = null;
      }
      syncPointerCss(e);
      pointerRef.current.hovered = true;
      if (enableWebGL && !prefersReducedMotion && !disabled) {
        setCanvasMounted(true);
      }
      glHandleRef.current?.updateTargets(
        pointerRef.current.x,
        pointerRef.current.y,
        1,
        pointerRef.current.pressed ? 1 : 0
      );
      onPointerEnter?.(e);
    };

    const handlePointerMove = (e: PointerEvent<HTMLButtonElement>) => {
      syncPointerCss(e);
      glHandleRef.current?.updateTargets(
        pointerRef.current.x,
        pointerRef.current.y,
        pointerRef.current.hovered ? 1 : 0,
        pointerRef.current.pressed ? 1 : 0
      );
      onPointerMove?.(e);
    };

    const handlePointerLeave = (e: PointerEvent<HTMLButtonElement>) => {
      pointerRef.current.hovered = false;
      pointerRef.current.pressed = false;
      glHandleRef.current?.updateTargets(pointerRef.current.x, pointerRef.current.y, 0, 0);
      if (unmountTimerRef.current !== null) {
        window.clearTimeout(unmountTimerRef.current);
      }
      unmountTimerRef.current = window.setTimeout(() => {
        if (!pointerRef.current.hovered && !pointerRef.current.pressed) {
          setCanvasMounted(false);
        }
      }, 320);
      onPointerLeave?.(e);
    };

    const handlePointerDown = (e: PointerEvent<HTMLButtonElement>) => {
      syncPointerCss(e);
      pointerRef.current.pressed = true;
      glHandleRef.current?.updateTargets(pointerRef.current.x, pointerRef.current.y, 1, 1);
      onPointerDown?.(e);
    };

    const handlePointerUp = (e: PointerEvent<HTMLButtonElement>) => {
      pointerRef.current.pressed = false;
      glHandleRef.current?.updateTargets(
        pointerRef.current.x,
        pointerRef.current.y,
        pointerRef.current.hovered ? 1 : 0,
        0
      );
      onPointerUp?.(e);
    };

    const handlePointerCancel = (e: PointerEvent<HTMLButtonElement>) => {
      pointerRef.current.pressed = false;
      pointerRef.current.hovered = false;
      glHandleRef.current?.updateTargets(0.5, 0.35, 0, 0);
      onPointerCancel?.(e);
    };

    const mergedStyle: CSSProperties = {
      ["--lg-rgb" as string]: resolvedRgb,
      ["--lg-bg-alpha" as string]: String(preset.bgAlpha),
      ["--lg-spec-alpha" as string]: String(preset.specularAlpha),
      ...style,
    };

    const motionProps: HTMLMotionProps<"button"> = {
      type,
      disabled,
      whileHover: disabled || prefersReducedMotion ? undefined : { scale: 1.032 },
      whileTap: disabled || prefersReducedMotion ? undefined : { scale: 0.948 },
      transition: LIQUID_SPRING,
    };

    return (
      <motion.button
        ref={assignRefs}
        data-liquid-glass="true"
        data-glass-variant={variant}
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        style={mergedStyle}
        className={`liquid-glass-btn ${variant === "bright" ? "liquid-glass-btn--bright" : ""} ${preset.textClass} ${className}`}
        {...motionProps}
        {...rest}
      >
        {/* Camada óptica WebGL2 sob demanda (suspensa em idle) */}
        {canvasMounted && enableWebGL && !prefersReducedMotion && (
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[1] h-full w-full rounded-[inherit]"
          />
        )}

        {/* Conteúdo acima das camadas de refração e cáustica */}
        <span className="relative z-10 inline-flex items-center justify-center gap-[inherit]">
          {children}
        </span>
      </motion.button>
    );
  }
);
