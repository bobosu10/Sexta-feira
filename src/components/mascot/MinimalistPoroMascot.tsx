import { useEffect, useId, useState } from "react";
import { motion } from "motion/react";
import { MASCOT_STATE_META, type MascotState } from "@/stores/assistantStore";

export interface MascotPresentationProps {
  expressionOverride?: "happy" | "open" | "closed";
  handsOverride?: boolean;
  wavingHandStyle?: "circle" | "pill";
  badgeBubble?: boolean;
  glowIntensity?: "normal" | "intense";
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
  glowIntensity = "normal",
}: MinimalistPoroMascotProps) {
  const uid = useId().replace(/:/g, "");
  const meta = MASCOT_STATE_META[state];
  const [isBlinking, setIsBlinking] = useState(false);

  // Piscar orgânico em intervalos variados
  useEffect(() => {
    if (state === "focus" || state === "waving" || state === "celebrating") {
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
  }, [state]);

  // Offset de olhar combinado com o estado
  const gazeX =
    state === "thinking"
      ? 3.2
      : state === "alert"
        ? -1.5
        : Math.max(-2.6, Math.min(2.6, lookX * 2.6));
  const gazeY =
    state === "thinking"
      ? -2.8
      : state === "typing"
        ? 2.2
        : Math.max(-1.8, Math.min(1.8, lookY * 1.8));

  const bodyAnimate = (() => {
    switch (state) {
      case "waving":
        return { y: [0, -2.5, 0], rotate: [0, -3, 2, 0], scaleX: 1, scaleY: 1 };
      case "thinking":
        return { y: [0, -2, 0], rotate: [-2.5, 2.5, -2.5], scaleX: 1, scaleY: 1 };
      case "typing":
        return { y: [0, 1.2, 0], rotate: 0, scaleX: [1, 1.02, 1], scaleY: [1, 0.98, 1] };
      case "listening":
        return { y: [0, -1.8, 0], rotate: 0, scaleX: [1, 1.03, 1], scaleY: [1, 1.03, 1] };
      case "celebrating":
        return {
          y: [0, -7, 0, -4, 0],
          rotate: [0, -4, 4, 0],
          scaleX: [1, 0.94, 1.07, 0.98, 1],
          scaleY: [1, 1.08, 0.92, 1.03, 1],
        };
      case "alert":
        return { y: [0, -2, 0], rotate: [0, -6, 5, -3, 0], scaleX: 1, scaleY: 1 };
      case "focus":
        return { y: [0, -1.2, 0], rotate: 0, scaleX: 1, scaleY: [1, 0.985, 1] };
      default:
        return { y: [0, -1.8, 0], rotate: 0, scaleX: 1, scaleY: [1, 1.015, 1] };
    }
  })();

  const bodyTransition = (() => {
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
        return { duration: 2.6, repeat: Infinity, ease: "easeInOut" as const };
    }
  })();

  const showHappyEyes = expressionOverride
    ? expressionOverride === "happy"
    : state === "waving" || state === "celebrating";
  const showClosedEyes = expressionOverride
    ? expressionOverride === "closed"
    : state === "focus" || isBlinking;
  const showHands = handsOverride !== undefined ? handsOverride : state !== "idle" && state !== "focus";
  const isIntenseGlow = glowIntensity === "intense";

  return (
    <div
      className="relative flex shrink-0 items-center justify-center select-none"
      style={{ width: size, height: size }}
      aria-label={`Mascote Sexta-Feira no estado ${meta.label}`}
    >
      {/* Luz ambiente suave que reluz sobre e ao redor do mascote */}
      <motion.div
        className={`pointer-events-none absolute rounded-full ${
          isIntenseGlow ? "-inset-4 blur-xl" : "inset-0 blur-md"
        }`}
        animate={{
          opacity: isIntenseGlow
            ? [0.62, 0.92, 0.62]
            : state === "focus"
              ? [0.22, 0.34, 0.22]
              : [0.42, 0.68, 0.42],
          scale: isIntenseGlow
            ? [0.96, 1.12, 0.96]
            : state === "listening"
              ? [0.92, 1.18, 0.92]
              : [0.94, 1.06, 0.94],
        }}
        transition={{
          duration: state === "listening" ? 1.2 : 2.6,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        style={{
          background: isIntenseGlow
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

          <filter id={`soft-glow-${uid}`} x="-35%" y="-35%" width="170%" height="170%">
            <feDropShadow
              dx="0"
              dy="2"
              stdDeviation="3.5"
              floodColor={meta.hex}
              floodOpacity={state === "focus" ? "0.35" : "0.62"}
            />
          </filter>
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

        {/* Grupo principal animado (corpo + rosto + maozinhas) */}
        <motion.g
          animate={bodyAnimate}
          transition={bodyTransition}
          style={{ transformOrigin: "60px 55px" }}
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
                filter={`url(#soft-glow-${uid})`}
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

          {/* Corpo squircle fofo inspirado no Poro + referencias minimalistas */}
          <g filter={`url(#soft-glow-${uid})`}>
            {/* Topinho sutil fofinho (referencia delicada ao Poro) */}
            <path
              d="M 52 24 Q 56 17 61 23 Q 65 18 68 24"
              fill={`url(#body-${uid})`}
            />
            <rect
              x="25"
              y="22"
              width="70"
              height="56"
              rx="27"
              fill={`url(#body-${uid})`}
            />
            {/* Luz do estado reluzindo suavemente sobre o corpo */}
            <rect
              x="25"
              y="22"
              width="70"
              height="56"
              rx="27"
              fill={`url(#rim-${uid})`}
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
              stroke={meta.rimHex}
              strokeOpacity={state === "focus" ? "0.28" : "0.55"}
              strokeWidth="1.5"
            />
          </g>

          {/* Bochechas sutis */}
          <ellipse cx="40" cy="57" rx="5" ry="2.6" fill={meta.hex} opacity="0.16" />
          <ellipse cx="80" cy="57" rx="5" ry="2.6" fill={meta.hex} opacity="0.16" />

          {/* Olhos expressivos minimalistas */}
          <motion.g
            animate={{ x: gazeX, y: gazeY }}
            transition={{ type: "spring", stiffness: 320, damping: 24 }}
          >
            {showHappyEyes ? (
              <g stroke="#181524" strokeWidth="4.2" strokeLinecap="round" fill="none">
                <path d="M 41 53 Q 47 44 53 53" />
                <path d="M 67 53 Q 73 44 79 53" />
              </g>
            ) : showClosedEyes ? (
              <g stroke="#181524" strokeWidth="3.4" strokeLinecap="round" fill="none">
                <path d="M 42 51 Q 47 55 52 51" />
                <path d="M 68 51 Q 73 55 78 51" />
              </g>
            ) : (
              <g>
                {/* Olho esquerdo */}
                <ellipse cx="47" cy="50" rx="4.4" ry="5.5" fill="#161321" />
                <circle cx="45.6" cy="48.1" r="1.45" fill="#FFFFFF" opacity="0.9" />
                {/* Olho direito */}
                <ellipse cx="73" cy="50" rx="4.4" ry="5.5" fill="#161321" />
                <circle cx="71.6" cy="48.1" r="1.45" fill="#FFFFFF" opacity="0.9" />
              </g>
            )}
          </motion.g>

          {/* Mini bolha expressiva (...) no topo esquerdo (ex.: beat de boas-vindas na intro) */}
          {badgeBubble && (
            <motion.g
              data-testid="mascot-badge-bubble"
              initial={{ opacity: 0, scale: 0.65, y: 4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 460, damping: 24 }}
              style={{ transformOrigin: "34px 27px" }}
            >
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
            </motion.g>
          )}
        </motion.g>
      </svg>
    </div>
  );
}
