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
  marchMode?: boolean;
}

function SingleMiniMascot({
  agent,
  size,
  index,
  state,
  marchMode = false,
}: SingleMiniMascotProps) {
  const uid = useId().replace(/:/g, "");
  const happy = !marchMode && (state === "celebrating" || state === "waving");
  const excited = state === "celebrating" || state === "thinking";
  // Sem mãozinhas no modo repouso (idle / focus); visíveis na caminhada da intro e em ações ativas
  const showHands = marchMode || (state !== "idle" && state !== "focus");
  const marchDelay = index * 0.13;
  const marchDuration = 1.05;

  return (
    <motion.div
      data-testid={`mini-mascot-${agent.id}`}
      data-marching={marchMode ? "true" : "false"}
      title={`Mini Sexta-Feira · ${agent.label}`}
      className="relative flex shrink-0 items-center justify-center select-none"
      style={{ width: size, height: size }}
      initial={
        marchMode
          ? { opacity: 0, x: -235, y: 4, scale: 0.86, rotate: -6 }
          : false
      }
      animate={
        marchMode
          ? {
              opacity: 1,
              x: 0,
              scale: 1,
              y: [4, -7, 0, -6, 0, -5, 0, -2.5, 0],
              rotate: [0, -10, 9, -8, 6, -4, 3, 0],
            }
          : {
              opacity: 1,
              x: 0,
              scale: 1,
              rotate: 0,
              y: excited ? [0, -2.5, 0] : [0, -1.2, 0],
            }
      }
      transition={
        marchMode
          ? {
              opacity: { duration: 0.22, delay: marchDelay, ease: [0.23, 1, 0.32, 1] },
              scale: { duration: 0.28, delay: marchDelay, ease: [0.23, 1, 0.32, 1] },
              x: { duration: marchDuration, delay: marchDelay, ease: [0.22, 1, 0.36, 1] },
              y: { duration: marchDuration, delay: marchDelay, ease: "easeInOut" },
              rotate: { duration: marchDuration, delay: marchDelay, ease: "easeInOut" },
            }
          : {
              opacity: { duration: 0.2 },
              scale: { duration: 0.2 },
              y: {
                duration: excited ? 1.15 : 2.5,
                delay: index * 0.18,
                repeat: Infinity,
                ease: "easeInOut",
              },
            }
      }
    >
      {/* Brilho suave da cor do sub-agente */}
      <span
        className={`pointer-events-none absolute rounded-full ${
          marchMode ? "-inset-1 blur-[5px]" : "inset-0 blur-[3px]"
        }`}
        style={{
          background: `radial-gradient(circle, rgba(${agent.rgb}, ${marchMode ? 0.58 : 0.42}) 0%, transparent 72%)`,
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

        {/* Pezinhos alternando enquanto caminham até o lado direito na intro */}
        {marchMode && (
          <g data-testid={`mini-mascot-feet-${agent.id}`}>
            <motion.ellipse
              cx="22.5"
              cy="43"
              rx="4.3"
              ry="2.6"
              fill={`url(#mini-body-${uid})`}
              stroke={agent.hex}
              strokeOpacity="0.65"
              strokeWidth="0.9"
              animate={{ y: [0, -3.5, 0, -3, 0], x: [0, 1.5, 0, -1, 0] }}
              transition={{ duration: marchDuration, delay: marchDelay, ease: "easeInOut" }}
            />
            <motion.ellipse
              cx="37.5"
              cy="43"
              rx="4.3"
              ry="2.6"
              fill={`url(#mini-body-${uid})`}
              stroke={agent.hex}
              strokeOpacity="0.65"
              strokeWidth="0.9"
              animate={{ y: [-3.2, 0, -3.2, 0, 0], x: [1, -1, 1.5, 0, 0] }}
              transition={{ duration: marchDuration, delay: marchDelay, ease: "easeInOut" }}
            />
          </g>
        )}

        {/* Mãozinhas apenas quando ativos (ocultas em repouso) */}
        {showHands && (
          <g data-testid={`mini-mascot-hands-${agent.id}`}>
            <motion.circle
              cx="9.5"
              cy="33"
              r="4.2"
              fill={`url(#mini-body-${uid})`}
              stroke={agent.hex}
              strokeOpacity="0.45"
              strokeWidth="0.8"
              animate={marchMode ? { y: [0, -2.5, 1, -2.5, 0] } : undefined}
              transition={marchMode ? { duration: marchDuration, delay: marchDelay } : undefined}
            />
            <motion.circle
              cx="50.5"
              cy={happy ? "24" : "33"}
              r="4.2"
              fill={`url(#mini-body-${uid})`}
              stroke={agent.hex}
              strokeOpacity="0.45"
              strokeWidth="0.8"
              animate={marchMode ? { y: [-2, 1.5, -2.5, 1, 0] } : undefined}
              transition={marchMode ? { duration: marchDuration, delay: marchDelay } : undefined}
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

        {/* Olhos minimalistas (olhando levemente para a direita durante a caminhada) */}
        {happy ? (
          <g stroke="#171422" strokeWidth="2.8" strokeLinecap="round" fill="none">
            <path d="M 21 26.5 Q 24 22.5 27 26.5" />
            <path d="M 33 26.5 Q 36 22.5 39 26.5" />
          </g>
        ) : (
          <g transform={marchMode ? "translate(1.5, 0)" : undefined}>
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
  variant?: "compact" | "march";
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
  const isMarch = variant === "march";
  const mascotSize = isMarch ? 18 : 16;

  return (
    <div
      data-testid="mini-mascot-squad"
      className="grid grid-cols-2 place-items-center gap-x-1.5 gap-y-0.5"
      aria-label="Mini-mascotes orquestrados pela Sexta-Feira"
    >
      {agents.map((agent, idx) => (
        <SingleMiniMascot
          key={agent.id}
          agent={agent}
          size={mascotSize}
          index={idx}
          state={state}
          marchMode={isMarch}
        />
      ))}
    </div>
  );
}
