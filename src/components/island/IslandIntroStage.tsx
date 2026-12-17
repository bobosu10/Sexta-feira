import { useEffect, useRef, useState, type RefObject } from "react";
import gsap from "gsap";
import {
  COMPACT_PILL_HEIGHT,
  COMPACT_PILL_WIDTH,
  createInitialIntroScene,
  createStarfield,
  drawIntroScene,
  INTRO_PILL_HEIGHT,
  INTRO_PILL_WIDTH,
} from "./introCanvasRenderer";

export type IntroStagePhase = "smile" | "wave" | "charm" | "march" | "dock";

export const INTRO_TIME_SCALE = 1.75;

export const INTRO_TIMINGS_SEC = {
  wave: 1.18,
  charm: 2.35,
  march: 3.05,
  dock: 4.72,
  complete: 5.3,
} as const;

interface IslandIntroStageProps {
  pillRef: RefObject<HTMLDivElement | null>;
  onComplete: () => void;
}

/**
 * Palco cinematográfico da introdução da Sexta-Feira em Canvas 2D HiDPI + GSAP:
 * - Uma única timeline contínua (60–120fps) sem cortes nem filtros SVG pesados.
 * - 1. "smile": Pet solo centralizado com glow envolvente e nuvem 3D de estrelas, sorrindo.
 * - 2. "wave": Piscada-morph contínua para olhos brilhantes + aceno fluido com mãozinha.
 * - 3. "charm": Bolinha expressiva (...) + pulinho elástico de antecipação.
 * - 4. "march": Pet desliza para a esquerda e só então os 4 mini-pets coloridos
 *      caminham em fila com passinhos parabólicos até o lado direito (formação 2x2).
 * - 5. "dock": A própria pílula contrai continuamente (420x120 → 264x48) enquanto
 *      todos os personagens pousam exatamente nas coordenadas finais do modo compacto.
 */
export function IslandIntroStage({ pillRef, onComplete }: IslandIntroStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [phase, setPhase] = useState<IntroStagePhase>("smile");

  useEffect(() => {
    const canvas = canvasRef.current;
    const pill = pillRef.current;
    const ctx = canvas ? canvas.getContext("2d") : null;
    const stars = createStarfield(76);
    const scene = createInitialIntroScene();

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Configura buffer HiDPI fixo em 420x120 (zero realocação de textura durante o shrink!)
    if (canvas && ctx) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(INTRO_PILL_WIDTH * dpr);
      canvas.height = Math.round(INTRO_PILL_HEIGHT * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    // Aplica dimensões e superfície iniciais diretamente no container do notch integrado ao topo
    const applyPillGeometry = () => {
      if (!pill) return;
      const d = scene.dockProgress;
      const bottomRadius = 28 - d * 6; // 28px → 22px (cantos superiores sempre 0px rente à borda da tela)
      const borderAlpha = 0.24 - d * 0.16; // 0.24 → 0.08
      const violetMix = 1 - d;
      const borderColor =
        violetMix > 0.04
          ? `rgba(${Math.round(139 + 116 * d)}, ${Math.round(92 + 163 * d)}, ${Math.round(246 + 9 * d)}, ${borderAlpha.toFixed(3)})`
          : "rgba(255, 255, 255, 0.08)";

      pill.style.width = `${scene.pillWidth}px`;
      pill.style.height = `${scene.pillHeight}px`;
      pill.style.borderRadius = `0px 0px ${bottomRadius}px ${bottomRadius}px`;
      pill.style.borderColor = borderColor;
      pill.parentElement?.style.setProperty("--notch-border", borderColor);
      pill.style.boxShadow =
        violetMix > 0.04
          ? `0 10px 26px -8px rgba(0, 0, 0, ${(0.65 - 0.1 * d).toFixed(2)}), 0 4px 16px -6px rgba(139, 92, 246, ${(0.22 * violetMix).toFixed(3)})`
          : "0 8px 20px -6px rgba(0, 0, 0, 0.55)";
    };

    applyPillGeometry();

    const startTimeMs = performance.now();
    const renderFrame = () => {
      applyPillGeometry();
      if (!ctx) return;
      const elapsedSec = (performance.now() - startTimeMs) / 1000;
      drawIntroScene(ctx, scene, stars, elapsedSec);
    };

    // Desenha o primeiro frame imediatamente
    renderFrame();

    if (prefersReducedMotion) {
      scene.petAlpha = 1;
      scene.petX = COMPACT_PILL_WIDTH / 2;
      scene.petY = COMPACT_PILL_HEIGHT / 2;
      scene.petSize = 32;
      scene.pillWidth = COMPACT_PILL_WIDTH;
      scene.pillHeight = COMPACT_PILL_HEIGHT;
      scene.dockProgress = 1;
      renderFrame();

      const fastTimer = window.setTimeout(() => {
        onCompleteRef.current();
      }, 450);

      return () => {
        window.clearTimeout(fastTimer);
        if (pill) {
          pill.parentElement?.style.removeProperty("--notch-border");
          gsap.set(pill, {
            clearProps: "width,height,borderRadius,borderColor,boxShadow",
          });
        }
      };
    }

    const tl = gsap.timeline({
      defaults: { overwrite: "auto" },
      onUpdate: renderFrame,
      onComplete: () => {
        onCompleteRef.current();
      },
    });

    // ================= FASE 1: "smile" (0.00s → 1.18s) =================
    // Apenas o pet da Sexta-Feira no centro com glow envolvente + galáxia de estrelas, sorrindo
    tl.to(
      scene,
      {
        glowAlpha: 1,
        glowScale: 1,
        duration: 0.72,
        ease: "power2.out",
      },
      0
    )
      .to(
        scene,
        {
          sparkleAlpha: 1,
          sparkleSpread: 1,
          duration: 0.85,
          ease: "power2.out",
        },
        0.05
      )
      .to(
        scene,
        {
          petAlpha: 1,
          petY: INTRO_PILL_HEIGHT / 2,
          duration: 0.62,
          ease: "power3.out",
        },
        0.04
      )
      .to(
        scene,
        {
          petScaleX: 1,
          petScaleY: 1,
          duration: 0.7,
          ease: "back.out(1.65)",
        },
        0.04
      )
      // Balanço gentil e alegre enquanto sorri no centro
      .to(
        scene,
        {
          petRotate: -0.045,
          duration: 0.32,
          ease: "sine.inOut",
        },
        0.58
      )
      .to(
        scene,
        {
          petRotate: 0.035,
          duration: 0.34,
          ease: "sine.inOut",
        },
        0.9
      );

    // ================= FASE 2: "wave" (1.18s → 2.35s) =================
    // Piscada-morph suave (^ ^ → piscada → • •) + mãozinhas emergindo + aceno fluido
    tl.call(() => setPhase("wave"), undefined, INTRO_TIMINGS_SEC.wave)
      .to(
        scene,
        {
          eyeBlink: 1,
          duration: 0.11,
          ease: "power2.in",
        },
        INTRO_TIMINGS_SEC.wave
      )
      .to(
        scene,
        {
          eyeSmile: 0,
          duration: 0.06,
          ease: "none",
        },
        INTRO_TIMINGS_SEC.wave + 0.09
      )
      .to(
        scene,
        {
          eyeBlink: 0,
          duration: 0.16,
          ease: "power2.out",
        },
        INTRO_TIMINGS_SEC.wave + 0.12
      )
      .to(
        scene,
        {
          gazeX: 0.24,
          gazeY: -0.1,
          duration: 0.28,
          ease: "power2.out",
        },
        INTRO_TIMINGS_SEC.wave + 0.12
      )
      .to(
        scene,
        {
          leftHandScale: 1,
          rightHandScale: 1,
          duration: 0.32,
          ease: "back.out(2.1)",
        },
        INTRO_TIMINGS_SEC.wave + 0.08
      )
      // 3 oscilações contínuas do aceno com inclinação orgânica do corpo
      .to(
        scene,
        {
          rightHandWave: -0.14,
          petRotate: -0.055,
          petScaleX: 0.97,
          petScaleY: 1.03,
          duration: 0.22,
          ease: "sine.inOut",
        },
        INTRO_TIMINGS_SEC.wave + 0.22
      )
      .to(
        scene,
        {
          rightHandWave: -0.74,
          petRotate: 0.045,
          petScaleX: 1.02,
          petScaleY: 0.98,
          duration: 0.22,
          ease: "sine.inOut",
        },
        INTRO_TIMINGS_SEC.wave + 0.44
      )
      .to(
        scene,
        {
          rightHandWave: -0.16,
          petRotate: -0.045,
          petScaleX: 0.98,
          petScaleY: 1.02,
          duration: 0.22,
          ease: "sine.inOut",
        },
        INTRO_TIMINGS_SEC.wave + 0.66
      )
      .to(
        scene,
        {
          rightHandWave: -0.66,
          petRotate: 0,
          petScaleX: 1,
          petScaleY: 1,
          duration: 0.24,
          ease: "sine.inOut",
        },
        INTRO_TIMINGS_SEC.wave + 0.88
      );

    // ================= FASE 3: "charm" (2.35s → 3.05s) =================
    // Mãozinhas recolhem, bolinha azul (...) surge, pet olha para a direita e dá pulinho elástico
    tl.call(() => setPhase("charm"), undefined, INTRO_TIMINGS_SEC.charm)
      .to(
        scene,
        {
          leftHandScale: 0,
          rightHandScale: 0,
          duration: 0.22,
          ease: "power2.in",
        },
        INTRO_TIMINGS_SEC.charm - 0.05
      )
      .to(
        scene,
        {
          bubbleScale: 1,
          duration: 0.32,
          ease: "back.out(2.25)",
        },
        INTRO_TIMINGS_SEC.charm + 0.06
      )
      .to(
        scene,
        {
          gazeX: 0.64,
          gazeY: 0.06,
          duration: 0.28,
          ease: "power2.out",
        },
        INTRO_TIMINGS_SEC.charm + 0.08
      )
      // Antecipação (squash) → pulinho animado (stretch) → pouso macio
      .to(
        scene,
        {
          petScaleX: 1.08,
          petScaleY: 0.92,
          petY: INTRO_PILL_HEIGHT / 2 + 3,
          duration: 0.14,
          ease: "power2.in",
        },
        INTRO_TIMINGS_SEC.charm + 0.22
      )
      .to(
        scene,
        {
          petScaleX: 0.94,
          petScaleY: 1.07,
          petY: INTRO_PILL_HEIGHT / 2 - 6.5,
          duration: 0.18,
          ease: "power2.out",
        },
        INTRO_TIMINGS_SEC.charm + 0.36
      )
      .to(
        scene,
        {
          petScaleX: 1,
          petScaleY: 1,
          petY: INTRO_PILL_HEIGHT / 2,
          duration: 0.18,
          ease: "power2.inOut",
        },
        INTRO_TIMINGS_SEC.charm + 0.54
      );

    // ================= FASE 4: "march" (3.05s → 4.72s) =================
    // Pet desliza para a esquerda e SOMENTE AGORA os 4 mini-pets coloridos caminham até a direita
    tl.call(() => setPhase("march"), undefined, INTRO_TIMINGS_SEC.march)
      .to(
        scene,
        {
          bubbleScale: 0,
          duration: 0.18,
          ease: "power2.in",
        },
        INTRO_TIMINGS_SEC.march
      )
      .to(
        scene,
        {
          sparkleAlpha: 0,
          sparkleSpread: 1.15,
          duration: 0.48,
          ease: "power2.out",
        },
        INTRO_TIMINGS_SEC.march
      )
      .to(
        scene,
        {
          glowAlpha: 0.52,
          glowScale: 0.72,
          duration: 0.56,
          ease: "power2.out",
        },
        INTRO_TIMINGS_SEC.march
      )
      .to(
        scene,
        {
          petX: 62,
          petSize: 46,
          gazeX: 0.2,
          gazeY: 0,
          eyeSmile: 1,
          duration: 0.66,
          ease: "power3.inOut",
        },
        INTRO_TIMINGS_SEC.march + 0.04
      )
      .to(
        scene,
        {
          petRotate: -0.085,
          duration: 0.24,
          ease: "sine.out",
        },
        INTRO_TIMINGS_SEC.march + 0.06
      )
      .to(
        scene,
        {
          petRotate: 0.03,
          duration: 0.26,
          ease: "sine.inOut",
        },
        INTRO_TIMINGS_SEC.march + 0.3
      )
      .to(
        scene,
        {
          petRotate: 0,
          duration: 0.18,
          ease: "sine.out",
        },
        INTRO_TIMINGS_SEC.march + 0.56
      );

    // Caminhada escalonada dos 4 mini-pets coloridos da esquerda até a formação 2x2 na direita
    scene.minis.forEach((mini, idx) => {
      const startAt = INTRO_TIMINGS_SEC.march + 0.18 + idx * 0.13;
      const walkDuration = 1.02;

      tl.to(
        mini,
        {
          alpha: 1,
          strideAlpha: 1,
          duration: 0.18,
          ease: "power2.out",
        },
        startAt
      )
        .to(
          mini,
          {
            walkProgress: 1,
            duration: walkDuration,
            ease: "power1.inOut",
          },
          startAt
        )
        // Pouso elástico + recolhimento suave dos pezinhos e mãozinhas ao chegar na direita
        .to(
          mini,
          {
            landBounce: 1,
            duration: 0.1,
            ease: "power2.out",
          },
          startAt + walkDuration - 0.05
        )
        .to(
          mini,
          {
            landBounce: 0,
            strideAlpha: 0,
            duration: 0.2,
            ease: "power2.out",
          },
          startAt + walkDuration + 0.05
        );
    });

    // ================= FASE 5: "dock" (4.72s → 5.30s) =================
    // Contração contínua da pílula (420x120 → 264x48) alinhando tudo pixel a pixel com o modo compacto
    tl.call(() => setPhase("dock"), undefined, INTRO_TIMINGS_SEC.dock)
      .to(
        scene,
        {
          pillWidth: COMPACT_PILL_WIDTH,
          pillHeight: COMPACT_PILL_HEIGHT,
          dockProgress: 1,
          petX: 28,
          petY: (COMPACT_PILL_HEIGHT - 2) / 2,
          petSize: 32,
          gazeX: 0,
          gazeY: 0,
          eyeSmile: 0,
          glowAlpha: 0,
          duration: 0.54,
          ease: "power3.inOut",
        },
        INTRO_TIMINGS_SEC.dock
      )
      .to(
        scene.minis,
        {
          size: 16,
          duration: 0.54,
          ease: "power3.inOut",
        },
        INTRO_TIMINGS_SEC.dock
      )
      .to(
        scene,
        {
          labelAlpha: 1,
          labelOffsetX: 0,
          duration: 0.34,
          ease: "power2.out",
        },
        INTRO_TIMINGS_SEC.dock + 0.2
      );

    // Acelera a timeline mantendo 100% das 5 fases fluidas em ~3.0s
    tl.timeScale(INTRO_TIME_SCALE);

    // Loop contínuo sincronizado com o ticker do GSAP (60–120fps nativos)
    gsap.ticker.add(renderFrame);

    return () => {
      gsap.ticker.remove(renderFrame);
      tl.kill();
      if (pill) {
        pill.parentElement?.style.removeProperty("--notch-border");
        gsap.set(pill, {
          clearProps: "width,height,borderRadius,borderColor,boxShadow",
        });
      }
    };
  }, [pillRef]);

  return (
    <div
      data-testid="island-intro-stage"
      data-intro-phase={phase}
      className="relative z-10 h-full w-full overflow-hidden select-none"
      aria-label="Animação de abertura da Sexta-Feira"
    >
      <canvas
        ref={canvasRef}
        data-testid="intro-canvas"
        width={INTRO_PILL_WIDTH}
        height={INTRO_PILL_HEIGHT}
        className="pointer-events-none block"
        style={{
          width: `${INTRO_PILL_WIDTH}px`,
          height: `${INTRO_PILL_HEIGHT}px`,
        }}
      />
    </div>
  );
}
