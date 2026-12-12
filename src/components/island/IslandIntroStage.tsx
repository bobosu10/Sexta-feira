import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { MascotRenderer } from "@/components/mascot/MascotRenderer";
import { MiniMascotSquad } from "@/components/mascot/MiniMascotSquad";

export type IntroStagePhase = "smile" | "wave" | "charm" | "march";

export const INTRO_TIMINGS_MS = {
  wave: 1050,
  charm: 2150,
  march: 2700,
  complete: 4450,
} as const;

// Partículas sutis em órbita elíptica ao redor do pet na chegada (referência visual 1)
const SPARKLE_RING_DOTS: ReadonlyArray<{
  cx: number;
  cy: number;
  r: number;
  delay: number;
  duration: number;
  tint: string;
}> = [
  { cx: 66, cy: 52, r: 1.15, delay: 0.05, duration: 1.7, tint: "#FFFFFF" },
  { cx: 80, cy: 40, r: 0.9, delay: 0.35, duration: 1.9, tint: "#DDD6FE" },
  { cx: 98, cy: 31, r: 1.35, delay: 0.12, duration: 1.6, tint: "#FFFFFF" },
  { cx: 118, cy: 25, r: 1.0, delay: 0.45, duration: 2.0, tint: "#E9D5FF" },
  { cx: 142, cy: 21, r: 1.2, delay: 0.22, duration: 1.8, tint: "#FFFFFF" },
  { cx: 168, cy: 19, r: 0.95, delay: 0.55, duration: 1.7, tint: "#C4B5FD" },
  { cx: 196, cy: 20, r: 1.3, delay: 0.18, duration: 1.9, tint: "#FFFFFF" },
  { cx: 222, cy: 23, r: 1.0, delay: 0.4, duration: 1.6, tint: "#DDD6FE" },
  { cx: 246, cy: 29, r: 1.35, delay: 0.08, duration: 1.8, tint: "#FFFFFF" },
  { cx: 266, cy: 38, r: 1.05, delay: 0.5, duration: 2.0, tint: "#E9D5FF" },
  { cx: 280, cy: 49, r: 1.2, delay: 0.28, duration: 1.7, tint: "#FFFFFF" },
  { cx: 274, cy: 64, r: 0.95, delay: 0.62, duration: 1.8, tint: "#C4B5FD" },
  { cx: 258, cy: 76, r: 1.3, delay: 0.16, duration: 1.6, tint: "#FFFFFF" },
  { cx: 236, cy: 84, r: 1.0, delay: 0.48, duration: 1.9, tint: "#DDD6FE" },
  { cx: 210, cy: 90, r: 1.25, delay: 0.24, duration: 1.7, tint: "#FFFFFF" },
  { cx: 182, cy: 93, r: 0.9, delay: 0.58, duration: 2.0, tint: "#E9D5FF" },
  { cx: 152, cy: 92, r: 1.35, delay: 0.1, duration: 1.8, tint: "#FFFFFF" },
  { cx: 126, cy: 87, r: 1.0, delay: 0.42, duration: 1.6, tint: "#C4B5FD" },
  { cx: 102, cy: 79, r: 1.2, delay: 0.2, duration: 1.9, tint: "#FFFFFF" },
  { cx: 82, cy: 69, r: 0.95, delay: 0.52, duration: 1.7, tint: "#DDD6FE" },
  { cx: 70, cy: 59, r: 1.1, delay: 0.3, duration: 1.8, tint: "#FFFFFF" },
  { cx: 112, cy: 46, r: 0.85, delay: 0.65, duration: 1.5, tint: "#F5F3FF" },
  { cx: 234, cy: 52, r: 0.85, delay: 0.38, duration: 1.6, tint: "#F5F3FF" },
  { cx: 162, cy: 31, r: 0.8, delay: 0.26, duration: 1.5, tint: "#FFFFFF" },
];

interface IslandIntroStageProps {
  onComplete: () => void;
}

/**
 * Coreografia de abertura da Ilha Dinâmica Sexta-Feira:
 * 1. "smile": Apenas o pet centralizado com glow envolvente + poeira estelar, sorrindo.
 * 2. "wave": Olhos expressivos abrem e o pet acena animadamente com a mãozinha.
 * 3. "charm": Bolinha expressiva (...) aparece no pet antes de chamar a equipe.
 * 4. "march": O pet desliza para a esquerda e só então os 4 mini-pets coloridos
 *    surgem e caminham até o lado direito onde descansam naturalmente em 2x2.
 */
export function IslandIntroStage({ onComplete }: IslandIntroStageProps) {
  const [phase, setPhase] = useState<IntroStagePhase>("smile");

  useEffect(() => {
    const waveTimer = window.setTimeout(() => setPhase("wave"), INTRO_TIMINGS_MS.wave);
    const charmTimer = window.setTimeout(() => setPhase("charm"), INTRO_TIMINGS_MS.charm);
    const marchTimer = window.setTimeout(() => setPhase("march"), INTRO_TIMINGS_MS.march);
    const doneTimer = window.setTimeout(() => onComplete(), INTRO_TIMINGS_MS.complete);

    return () => {
      window.clearTimeout(waveTimer);
      window.clearTimeout(charmTimer);
      window.clearTimeout(marchTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  const isMarching = phase === "march";
  const showSparkles = phase === "smile" || phase === "wave";

  const mascotState =
    phase === "smile" || phase === "wave" ? "waving" : "idle";

  const expressionOverride =
    phase === "smile" || phase === "march" ? "happy" : "open";

  const handsOverride = phase === "wave";
  const lookX = phase === "wave" ? 0.22 : phase === "charm" ? 0.62 : 0;
  const lookY = phase === "wave" ? -0.1 : phase === "charm" ? 0.08 : 0;

  return (
    <motion.div
      key="intro"
      data-testid="island-intro-stage"
      data-intro-phase={phase}
      initial={{ opacity: 0, scale: 0.95, y: -5 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.26, ease: [0.23, 1, 0.32, 1] }}
      className="relative z-10 flex h-full w-full items-center justify-center overflow-visible"
    >
      {/* Glow envolvente suave ao redor do pet (acompanha o pet quando desliza para a esquerda) */}
      <motion.div
        data-testid="intro-pet-glow"
        className="pointer-events-none absolute h-[144px] w-[224px] rounded-full blur-2xl"
        initial={{ opacity: 0, scale: 0.84, x: 0 }}
        animate={{
          opacity: isMarching ? 0.42 : 0.88,
          scale: isMarching ? 0.72 : [0.95, 1.06, 0.95],
          x: isMarching ? -142 : 0,
        }}
        transition={{
          x: { type: "spring", stiffness: 210, damping: 24 },
          opacity: { duration: 0.45, ease: [0.23, 1, 0.32, 1] },
          scale: isMarching
            ? { duration: 0.45 }
            : { duration: 2.6, repeat: Infinity, ease: "easeInOut" },
        }}
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(255, 255, 255, 0.22) 0%, rgba(139, 92, 246, 0.44) 36%, rgba(168, 85, 247, 0.14) 64%, transparent 82%)",
        }}
      />

      {/* Nuvem elíptica de poeira estelar cintilando em volta do pet na abertura */}
      <motion.svg
        data-testid="intro-sparkle-ring"
        viewBox="0 0 340 112"
        className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
        fill="none"
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.92 }}
        animate={{
          opacity: showSparkles ? 1 : 0,
          scale: showSparkles ? 1 : 0.96,
        }}
        transition={{ duration: 0.38, ease: [0.23, 1, 0.32, 1] }}
      >
        <g transform="rotate(-7 170 56)">
          {SPARKLE_RING_DOTS.map((dot, idx) => (
            <motion.circle
              key={idx}
              cx={dot.cx}
              cy={dot.cy}
              r={dot.r}
              fill={dot.tint}
              animate={{
                opacity: [0.15, 0.92, 0.22],
                scale: [0.85, 1.25, 0.85],
              }}
              transition={{
                duration: dot.duration,
                delay: dot.delay,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              style={{ transformOrigin: `${dot.cx}px ${dot.cy}px` }}
            />
          ))}
        </g>
      </motion.svg>

      {/* Pet principal da Sexta-Feira — começa centralizado e só vai para a esquerda no final */}
      <motion.div
        data-testid="intro-main-pet"
        initial={{ opacity: 0, scale: 0.88, y: 6, x: 0 }}
        animate={{
          opacity: 1,
          x: isMarching ? -144 : 0,
          y: phase === "charm" ? [0, -5, 0] : 0,
          scale: isMarching ? 0.62 : 1,
        }}
        transition={{
          opacity: { duration: 0.34, ease: [0.23, 1, 0.32, 1] },
          x: { type: "spring", stiffness: 220, damping: 25, mass: 0.9 },
          scale: { type: "spring", stiffness: 240, damping: 26 },
          y:
            phase === "charm"
              ? { duration: 0.46, ease: "easeInOut" }
              : { duration: 0.32, ease: [0.23, 1, 0.32, 1] },
        }}
        className="relative z-20 flex items-center justify-center"
      >
        <MascotRenderer
          state={mascotState}
          size={60}
          lookX={lookX}
          lookY={lookY}
          expressionOverride={expressionOverride}
          handsOverride={handsOverride}
          wavingHandStyle="pill"
          badgeBubble={phase === "charm"}
          glowIntensity={isMarching ? "normal" : "intense"}
        />
      </motion.div>

      {/* Só na etapa final ("march") surgem os 4 mini-pets coloridos caminhando até o lado direito */}
      {isMarching && (
        <div
          data-testid="intro-marching-squad"
          className="pointer-events-none absolute right-1 top-1/2 z-20 -translate-y-1/2"
        >
          <MiniMascotSquad state="idle" variant="march" />
        </div>
      )}
    </motion.div>
  );
}
