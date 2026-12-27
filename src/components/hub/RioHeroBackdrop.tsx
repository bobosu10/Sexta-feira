import { AnimatePresence, motion } from "motion/react";
import rioHeroDayUrl from "@/assets/rio-hero-day.jpg";
import rioHeroNightUrl from "@/assets/rio-hero-night.jpg";

interface RioHeroBackdropProps {
  /** true = Arte Dia (sol nasceu); false = Arte Noite (sol se pôs) */
  isDay: boolean;
}

const NIGHT_SPARKLES: Array<{ left: string; top: string; size: number; delay: number; dur: number }> = [
  { left: "8.5%", top: "12%", size: 8, delay: 0.2, dur: 3.1 },
  { left: "16%", top: "6%", size: 5, delay: 1.1, dur: 2.7 },
  { left: "31%", top: "15%", size: 6, delay: 0.6, dur: 3.4 },
  { left: "36%", top: "10%", size: 9, delay: 1.7, dur: 3.8 },
  { left: "44%", top: "24%", size: 5, delay: 0.9, dur: 2.9 },
  { left: "52.5%", top: "14%", size: 8, delay: 2.0, dur: 3.6 },
  { left: "61%", top: "9%", size: 5, delay: 0.4, dur: 2.8 },
  { left: "68%", top: "19%", size: 6, delay: 1.4, dur: 3.5 },
  { left: "85%", top: "11%", size: 7, delay: 0.8, dur: 3.2 },
  { left: "92%", top: "7%", size: 9, delay: 1.9, dur: 4.0 },
];

const WATER_GLINTS_DAY: Array<{ left: string; top: string; width: number; delay: number; dur: number }> = [
  { left: "23%", top: "53%", width: 52, delay: 0.0, dur: 3.2 },
  { left: "26%", top: "60%", width: 68, delay: 0.6, dur: 3.6 },
  { left: "21%", top: "67%", width: 76, delay: 1.1, dur: 4.0 },
  { left: "31%", top: "73%", width: 60, delay: 0.4, dur: 3.5 },
  { left: "25%", top: "80%", width: 82, delay: 1.4, dur: 4.2 },
  { left: "41%", top: "68%", width: 44, delay: 0.9, dur: 3.8 },
];

const WATER_GLINTS_NIGHT: Array<{ left: string; top: string; width: number; delay: number; dur: number }> = [
  { left: "22%", top: "56%", width: 46, delay: 0.2, dur: 3.6 },
  { left: "25%", top: "64%", width: 58, delay: 0.9, dur: 4.1 },
  { left: "34%", top: "69%", width: 52, delay: 1.4, dur: 3.8 },
  { left: "43%", top: "64%", width: 40, delay: 0.5, dur: 3.4 },
  { left: "27%", top: "75%", width: 64, delay: 1.8, dur: 4.4 },
];

const NIGHT_CITY_TWINKLES: Array<{ left: string; top: string; delay: number; dur: number }> = [
  { left: "48.6%", top: "35.4%", delay: 0.2, dur: 2.8 }, // Pico do Pão de Açúcar
  { left: "56.5%", top: "46.5%", delay: 1.0, dur: 3.3 }, // Morro da Urca
  { left: "38%", top: "59%", delay: 0.6, dur: 2.6 },     // Orla Botafogo
  { left: "46%", top: "61%", delay: 1.5, dur: 3.1 },     // Orla Urca
  { left: "19%", top: "74%", delay: 0.8, dur: 2.9 },     // Calçadão Copacabana
  { left: "14%", top: "80%", delay: 1.9, dur: 3.4 },     // Orla iluminada
];

/**
 * Fundo cinematográfico animado do Banner Inicial usando as ilustrações oficiais do Rio de Janeiro
 * (Dia e Noite) integradas ao ciclo solar real da API Open-Meteo.
 */
export function RioHeroBackdrop({ isDay }: RioHeroBackdropProps) {
  return (
    <div
      data-testid="rio-hero-backdrop"
      data-solar-mode={isDay ? "day" : "night"}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {/* 1. Camada base das artes oficiais com cross-fade suave Dia ↔ Noite e respiração cinematográfica */}
      <AnimatePresence mode="sync" initial={false}>
        <motion.div
          key={isDay ? "rio-day-art" : "rio-night-art"}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0"
        >
          <motion.img
            src={isDay ? rioHeroDayUrl : rioHeroNightUrl}
            alt=""
            data-testid={isDay ? "rio-hero-artwork-day" : "rio-hero-artwork-night"}
            animate={{
              scale: [1.03, 1.075, 1.03],
              x: [0, -10, 0],
              y: [0, -3, 0],
            }}
            transition={{
              duration: 24,
              repeat: Infinity,
              ease: "easeInOut",
            }}
            className="h-full w-full object-cover object-[center_26%]"
          />
        </motion.div>
      </AnimatePresence>

      {/* 2. Camada atmosférica animada alinhada aos elementos reais da ilustração */}
      {isDay ? (
        <div className="absolute inset-0 overflow-hidden">
          {/* Halo solar pulsante sobre o disco do sol */}
          <motion.div
            animate={{ scale: [0.94, 1.12, 0.94], opacity: [0.46, 0.78, 0.46] }}
            transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
            className="absolute h-52 w-52 -translate-x-1/2 -translate-y-1/2 rounded-full mix-blend-screen blur-2xl"
            style={{
              left: "23.5%",
              top: "30%",
              background:
                "radial-gradient(circle, rgba(255,248,200,0.9) 0%, rgba(255,180,68,0.45) 45%, rgba(255,112,48,0) 75%)",
            }}
          />

          {/* Raios de sol girando lentamente em blend suave */}
          <motion.div
            animate={{ rotate: [-3, 4, -3], opacity: [0.16, 0.3, 0.16] }}
            transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
            className="absolute h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 mix-blend-screen"
            style={{
              left: "23.5%",
              top: "30%",
              background:
                "repeating-conic-gradient(from 0deg, rgba(255,240,180,0.34) 0deg 10deg, transparent 10deg 26deg)",
              maskImage: "radial-gradient(circle, black 12%, transparent 68%)",
              WebkitMaskImage: "radial-gradient(circle, black 12%, transparent 68%)",
            }}
          />

          {/* Reflexos dourados cintilando no mar da Baía de Guanabara */}
          {WATER_GLINTS_DAY.map((glint, idx) => (
            <motion.span
              key={idx}
              animate={{
                opacity: [0.18, 0.72, 0.18],
                scaleX: [0.82, 1.18, 0.82],
                x: [-4, 5, -4],
              }}
              transition={{
                duration: glint.dur,
                delay: glint.delay,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              className="absolute block h-[3px] rounded-full mix-blend-screen blur-[1px]"
              style={{
                left: glint.left,
                top: glint.top,
                width: glint.width,
                background:
                  "linear-gradient(90deg, transparent, rgba(255,244,196,0.95), transparent)",
              }}
            />
          ))}

          {/* Pássaros sutis planando no céu ensolarado */}
          <motion.svg
            viewBox="0 0 120 40"
            className="absolute h-8 w-24 opacity-65"
            style={{ left: "54%", top: "22%" }}
            animate={{ x: [0, 22, 0], y: [0, -5, 0] }}
            transition={{ duration: 11, repeat: Infinity, ease: "easeInOut" }}
            fill="none"
            stroke="#54210E"
            strokeWidth="1.6"
            strokeLinecap="round"
          >
            <path d="M 12 20 Q 17 14 22 20 Q 27 14 32 20" />
            <path d="M 48 12 Q 52 7 56 12 Q 60 7 64 12" />
            <path d="M 78 24 Q 81 20 84 24 Q 87 20 90 24" />
          </motion.svg>

          {/* Reflexo quente suave iluminando a borda do Cristo Redentor */}
          <motion.div
            animate={{ opacity: [0.14, 0.3, 0.14] }}
            transition={{ duration: 6.5, repeat: Infinity, ease: "easeInOut" }}
            className="absolute h-44 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full mix-blend-screen blur-2xl"
            style={{
              left: "78%",
              top: "38%",
              background:
                "radial-gradient(circle, rgba(255,220,130,0.65) 0%, rgba(255,150,70,0) 72%)",
            }}
          />
        </div>
      ) : (
        <div className="absolute inset-0 overflow-hidden">
          {/* Halo prateado pulsante ao redor da lua crescente */}
          <motion.div
            animate={{ scale: [0.95, 1.12, 0.95], opacity: [0.42, 0.78, 0.42] }}
            transition={{ duration: 6.2, repeat: Infinity, ease: "easeInOut" }}
            className="absolute h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full mix-blend-screen blur-2xl"
            style={{
              left: "23.5%",
              top: "18%",
              background:
                "radial-gradient(circle, rgba(248,250,252,0.85) 0%, rgba(186,230,253,0.36) 46%, rgba(96,165,250,0) 75%)",
            }}
          />

          {/* Estrelas 4-pontas cintilando pelo céu noturno */}
          {NIGHT_SPARKLES.map((star, idx) => (
            <motion.svg
              key={idx}
              viewBox="0 0 16 16"
              width={star.size}
              height={star.size}
              className="absolute -translate-x-1/2 -translate-y-1/2 mix-blend-screen"
              style={{ left: star.left, top: star.top }}
              animate={{
                opacity: [0.18, 1, 0.18],
                scale: [0.75, 1.25, 0.75],
              }}
              transition={{
                duration: star.dur,
                delay: star.delay,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            >
              <path
                d="M8 0 L9.4 6.6 L16 8 L9.4 9.4 L8 16 L6.6 9.4 L0 8 L6.6 6.6 Z"
                fill="#FFFDF5"
              />
            </motion.svg>
          ))}

          {/* Estrela cadente sutil atravessando o céu periodicamente */}
          <motion.div
            animate={{
              x: [-40, 260],
              y: [0, 56],
              opacity: [0, 0.9, 0],
            }}
            transition={{
              duration: 1.5,
              repeat: Infinity,
              repeatDelay: 9.5,
              ease: "easeOut",
            }}
            className="absolute h-[1.5px] w-24 rotate-[12deg] rounded-full mix-blend-screen"
            style={{
              left: "34%",
              top: "12%",
              background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.95))",
            }}
          />

          {/* Aura suave de iluminação noturna do Cristo Redentor */}
          <motion.div
            animate={{ opacity: [0.22, 0.44, 0.22], scale: [0.96, 1.06, 0.96] }}
            transition={{ duration: 5.8, repeat: Infinity, ease: "easeInOut" }}
            className="absolute h-48 w-36 -translate-x-1/2 -translate-y-1/2 rounded-full mix-blend-screen blur-2xl"
            style={{
              left: "79%",
              top: "40%",
              background:
                "radial-gradient(circle, rgba(254,243,199,0.58) 0%, rgba(196,181,253,0.22) 48%, rgba(139,92,246,0) 76%)",
            }}
          />

          {/* Reflexos da lua cintilando suavemente no mar */}
          {WATER_GLINTS_NIGHT.map((glint, idx) => (
            <motion.span
              key={idx}
              animate={{
                opacity: [0.16, 0.65, 0.16],
                scaleX: [0.84, 1.18, 0.84],
                x: [-3, 4, -3],
              }}
              transition={{
                duration: glint.dur,
                delay: glint.delay,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              className="absolute block h-[2.5px] rounded-full mix-blend-screen blur-[1px]"
              style={{
                left: glint.left,
                top: glint.top,
                width: glint.width,
                background:
                  "linear-gradient(90deg, transparent, rgba(224,242,254,0.9), transparent)",
              }}
            />
          ))}

          {/* Luzes quentes da cidade e dos morros cintilando discretamente */}
          {NIGHT_CITY_TWINKLES.map((pt, idx) => (
            <motion.span
              key={idx}
              animate={{ opacity: [0.25, 0.95, 0.25], scale: [0.85, 1.35, 0.85] }}
              transition={{
                duration: pt.dur,
                delay: pt.delay,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              className="absolute block h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-200 mix-blend-screen blur-[1.5px]"
              style={{ left: pt.left, top: pt.top }}
            />
          ))}
        </div>
      )}

      {/* 3. Scrim editorial assimétrico: protege legibilidade à esquerda e deixa o Rio e o Cristo brilharem à direita */}
      <div
        className="absolute inset-0"
        style={{
          background: isDay
            ? "linear-gradient(95deg, rgba(14, 12, 18, 0.78) 0%, rgba(16, 13, 20, 0.56) 38%, rgba(16, 13, 20, 0.16) 66%, rgba(12, 10, 16, 0.34) 100%)"
            : "linear-gradient(95deg, rgba(8, 9, 18, 0.76) 0%, rgba(10, 12, 24, 0.50) 38%, rgba(10, 12, 24, 0.12) 66%, rgba(8, 9, 18, 0.30) 100%)",
        }}
      />
    </div>
  );
}
