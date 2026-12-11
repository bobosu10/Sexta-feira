import { useId } from "react";
import { motion } from "motion/react";
import type { MascotState } from "@/stores/assistantStore";

export interface MiniAgentSpec {
  id: string;
  label: string;
  hex: string;
  rimHex: string;
  rgb: string;
}

export const MINI_MASCOT_AGENTS: MiniAgentSpec[] = [
  {
    id: "inicio",
    label: "Núcleo",
    hex: "#8B5CF6",
    rimHex: "#DDD6FE",
    rgb: "139, 92, 246",
  },
  {
    id: "treinos",
    label: "Treinos",
    hex: "#10B981",
    rimHex: "#A7F3D0",
    rgb: "16, 185, 129",
  },
  {
    id: "agenda",
    label: "Agenda",
    hex: "#F59E0B",
    rimHex: "#FDE68A",
    rgb: "245, 158, 11",
  },
  {
    id: "financeiro",
    label: "Financeiro",
    hex: "#38BDF8",
    rimHex: "#BAE6FD",
    rgb: "56, 189, 248",
  },
];

interface SingleMiniMascotProps {
  agent: MiniAgentSpec;
  size: number;
  index: number;
  state: MascotState;
  introMode?: boolean;
}

function SingleMiniMascot({
  agent,
  size,
  index,
  state,
  introMode = false,
}: SingleMiniMascotProps) {
  const uid = useId().replace(/:/g, "");
  const happy = introMode || state === "celebrating" || state === "waving";
  const excited = state === "celebrating" || state === "thinking" || introMode;
  // Sem mãozinhas no modo repouso (idle / focus)
  const showHands = introMode || (state !== "idle" && state !== "focus");

  return (
    <motion.div
      data-testid={`mini-mascot-${agent.id}`}
      title={`Mini Sexta-Feira · ${agent.label}`}
      className="relative flex shrink-0 items-center justify-center select-none"
      style={{ width: size, height: size }}
      initial={introMode ? { opacity: 0, scale: 0.88, y: 6 } : false}
      animate={{
        opacity: 1,
        scale: 1,
        y: excited ? [0, -2.5, 0] : [0, -1.2, 0],
      }}
      transition={{
        opacity: { duration: 0.22, delay: introMode ? 0.14 + index * 0.08 : 0 },
        scale: { duration: 0.26, delay: introMode ? 0.14 + index * 0.08 : 0 },
        y: {
          duration: excited ? 1.15 : 2.5,
          delay: index * 0.18,
          repeat: Infinity,
          ease: "easeInOut",
        },
      }}
    >
      {/* Brilho suave da cor do sub-agente */}
      <span
        className="pointer-events-none absolute inset-0 rounded-full blur-[3px]"
        style={{
          background: `radial-gradient(circle, rgba(${agent.rgb}, 0.42) 0%, transparent 72%)`,
        }}
      />

      <svg
        viewBox="0 0 60 52"
        width={size * 1.14}
        height={size}
        className="relative z-10 overflow-visible"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`mini-body-${uid}`} cx="42%" cy="28%" r="74%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="68%" stopColor="#F2F1FA" />
            <stop offset="100%" stopColor={agent.rimHex} />
          </radialGradient>
          <radialGradient id={`mini-rim-${uid}`} cx="50%" cy="88%" r="70%">
            <stop offset="0%" stopColor={agent.hex} stopOpacity="0.62" />
            <stop offset="100%" stopColor={agent.hex} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Mãozinhas apenas quando ativos (ocultas em repouso) */}
        {showHands && (
          <g data-testid={`mini-mascot-hands-${agent.id}`}>
            <circle
              cx="9.5"
              cy="33"
              r="4.2"
              fill={`url(#mini-body-${uid})`}
              stroke={agent.hex}
              strokeOpacity="0.45"
              strokeWidth="0.8"
            />
            <circle
              cx="50.5"
              cy={happy ? "24" : "33"}
              r="4.2"
              fill={`url(#mini-body-${uid})`}
              stroke={agent.hex}
              strokeOpacity="0.45"
              strokeWidth="0.8"
            />
          </g>
        )}

        {/* Topinho fofo (Poro) */}
        <path d="M 25 12 Q 28 7 30.5 11.5 Q 33 8 35 12" fill={`url(#mini-body-${uid})`} />

        {/* Corpo squircle */}
        <rect x="13" y="11" width="34" height="29" rx="13.5" fill={`url(#mini-body-${uid})`} />
        <rect x="13" y="11" width="34" height="29" rx="13.5" fill={`url(#mini-rim-${uid})`} />
        <rect
          x="13.75"
          y="11.75"
          width="32.5"
          height="27.5"
          rx="12.75"
          stroke={agent.hex}
          strokeOpacity="0.72"
          strokeWidth="1.4"
        />

        {/* Olhos minimalistas */}
        {happy ? (
          <g stroke="#171422" strokeWidth="2.8" strokeLinecap="round" fill="none">
            <path d="M 21 26.5 Q 24 22.5 27 26.5" />
            <path d="M 33 26.5 Q 36 22.5 39 26.5" />
          </g>
        ) : (
          <g>
            <ellipse cx="24" cy="25.5" rx="2.5" ry="3.1" fill="#161321" />
            <circle cx="23.2" cy="24.4" r="0.9" fill="#FFFFFF" opacity="0.9" />
            <ellipse cx="36" cy="25.5" rx="2.5" ry="3.1" fill="#161321" />
            <circle cx="35.2" cy="24.4" r="0.9" fill="#FFFFFF" opacity="0.9" />
          </g>
        )}
      </svg>
    </motion.div>
  );
}

interface MiniMascotSquadProps {
  state: MascotState;
  variant?: "compact" | "intro";
  agents?: MiniAgentSpec[];
}

/**
 * Pequenos mascotes inspirados na Sexta-Feira em formação 2x2 (2 em cima e 2 embaixo),
 * simbolizando os módulos/sub-agentes orquestrados por ela.
 */
export function MiniMascotSquad({
  state,
  variant = "compact",
  agents = MINI_MASCOT_AGENTS,
}: MiniMascotSquadProps) {
  const isIntro = variant === "intro";
  const mascotSize = isIntro ? 22 : 16;

  return (
    <div
      data-testid="mini-mascot-squad"
      className={
        isIntro
          ? "grid grid-cols-1 gap-1.5"
          : "grid grid-cols-2 place-items-center gap-x-1.5 gap-y-0.5"
      }
      aria-label="Mini-mascotes orquestrados pela Sexta-Feira"
    >
      {agents.map((agent, idx) => (
        <SingleMiniMascot
          key={agent.id}
          agent={agent}
          size={mascotSize}
          index={idx}
          state={state}
          introMode={isIntro}
        />
      ))}
    </div>
  );
}
