import { useId } from "react";
import { motion } from "motion/react";

interface RioHeroBackdropProps {
  /** true = Dia vibrante (sol nasceu); false = Noite estrelada (sol se pôs) */
  isDay: boolean;
}

const NIGHT_STARS: Array<{ cx: number; cy: number; r: number; delay: number; dur: number }> = [
  { cx: 90, cy: 36, r: 1.4, delay: 0.1, dur: 3.2 },
  { cx: 165, cy: 24, r: 1.0, delay: 0.7, dur: 2.8 },
  { cx: 230, cy: 58, r: 1.5, delay: 1.3, dur: 3.8 },
  { cx: 310, cy: 28, r: 1.1, delay: 0.4, dur: 2.9 },
  { cx: 388, cy: 48, r: 1.7, delay: 1.9, dur: 4.1 },
  { cx: 455, cy: 22, r: 1.0, delay: 0.9, dur: 3.1 },
  { cx: 520, cy: 62, r: 1.3, delay: 1.5, dur: 3.5 },
  { cx: 590, cy: 30, r: 1.5, delay: 0.3, dur: 2.7 },
  { cx: 655, cy: 52, r: 1.1, delay: 2.1, dur: 3.9 },
  { cx: 718, cy: 20, r: 1.6, delay: 0.6, dur: 3.3 },
  { cx: 830, cy: 28, r: 1.2, delay: 1.2, dur: 3.0 },
  { cx: 905, cy: 46, r: 1.5, delay: 0.2, dur: 3.7 },
  { cx: 970, cy: 24, r: 1.1, delay: 1.7, dur: 2.9 },
  { cx: 1035, cy: 54, r: 1.6, delay: 0.8, dur: 4.0 },
  { cx: 1110, cy: 32, r: 1.3, delay: 1.4, dur: 3.4 },
  { cx: 1160, cy: 66, r: 1.0, delay: 2.3, dur: 3.1 },
  { cx: 140, cy: 76, r: 1.1, delay: 1.0, dur: 3.6 },
  { cx: 275, cy: 84, r: 1.2, delay: 2.0, dur: 3.2 },
  { cx: 488, cy: 90, r: 1.0, delay: 0.5, dur: 2.6 },
  { cx: 630, cy: 86, r: 1.3, delay: 1.6, dur: 3.8 },
  { cx: 875, cy: 78, r: 1.1, delay: 0.9, dur: 3.3 },
  { cx: 1080, cy: 82, r: 1.4, delay: 1.8, dur: 3.5 },
];

const CITY_WINDOWS: Array<{ x: number; y: number; w: number; h: number }> = [
  { x: 540, y: 176, w: 3, h: 3 },
  { x: 548, y: 182, w: 3, h: 3 },
  { x: 562, y: 172, w: 3, h: 3 },
  { x: 570, y: 178, w: 3, h: 3 },
  { x: 586, y: 168, w: 3, h: 3 },
  { x: 594, y: 175, w: 3, h: 3 },
  { x: 612, y: 174, w: 3, h: 3 },
  { x: 626, y: 181, w: 3, h: 3 },
  { x: 644, y: 177, w: 3, h: 3 },
  { x: 662, y: 183, w: 3, h: 3 },
  { x: 688, y: 178, w: 3, h: 3 },
  { x: 702, y: 184, w: 3, h: 3 },
  { x: 736, y: 186, w: 2.5, h: 2.5 },
  { x: 748, y: 182, w: 2.5, h: 2.5 },
  { x: 760, y: 188, w: 2.5, h: 2.5 },
  { x: 774, y: 184, w: 2.5, h: 2.5 },
  { x: 790, y: 179, w: 2.5, h: 2.5 },
  { x: 804, y: 185, w: 2.5, h: 2.5 },
];

/**
 * Arte animada minimalista do Rio de Janeiro inspirada em ref-21, ref-22, ref-23 e ref-24.
 * Alterna dinamicamente entre Dia (cores vibrantes, brilho do sol, morros, Cristo, Pão de Açúcar,
 * palmeiras ao vento e mar turquesa) e Noite (céu estrelado, lua, luzes da orla e brilho na água).
 */
export function RioHeroBackdrop({ isDay }: RioHeroBackdropProps) {
  const uid = useId().replace(/:/g, "");

  return (
    <div
      data-testid="rio-hero-backdrop"
      data-solar-mode={isDay ? "day" : "night"}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      <svg
        viewBox="0 0 1200 320"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
      >
        <defs>
          {/* Céu Dia / Noite */}
          <linearGradient id={`sky-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            {isDay ? (
              <>
                <stop offset="0%" stopColor="#E64A5B" />
                <stop offset="36%" stopColor="#FF824F" />
                <stop offset="72%" stopColor="#FFC76B" />
                <stop offset="100%" stopColor="#FFE8A3" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#070C1D" />
                <stop offset="44%" stopColor="#101D3D" />
                <stop offset="78%" stopColor="#1A315A" />
                <stop offset="100%" stopColor="#21416B" />
              </>
            )}
          </linearGradient>

          {/* Halo do Sol / Lua */}
          <radialGradient id={`celestial-glow-${uid}`} cx="50%" cy="50%" r="50%">
            {isDay ? (
              <>
                <stop offset="0%" stopColor="#FFF7D6" stopOpacity="0.95" />
                <stop offset="35%" stopColor="#FFD166" stopOpacity="0.58" />
                <stop offset="72%" stopColor="#FF7B54" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#FF7B54" stopOpacity="0" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#F8FAFC" stopOpacity="0.92" />
                <stop offset="32%" stopColor="#BAE6FD" stopOpacity="0.45" />
                <stop offset="70%" stopColor="#60A5FA" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#3B82F6" stopOpacity="0" />
              </>
            )}
          </radialGradient>

          {/* Mar da Baía de Guanabara */}
          <linearGradient id={`sea-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            {isDay ? (
              <>
                <stop offset="0%" stopColor="#14A7B8" />
                <stop offset="45%" stopColor="#0C7E99" />
                <stop offset="100%" stopColor="#084C68" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#112E52" />
                <stop offset="48%" stopColor="#0B203D" />
                <stop offset="100%" stopColor="#061224" />
              </>
            )}
          </linearGradient>

          {/* Reflexo na água */}
          <linearGradient id={`shimmer-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            {isDay ? (
              <>
                <stop offset="0%" stopColor="#FFF0B3" stopOpacity="0.88" />
                <stop offset="55%" stopColor="#FFA952" stopOpacity="0.46" />
                <stop offset="100%" stopColor="#FF7A59" stopOpacity="0" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.72" />
                <stop offset="55%" stopColor="#7DD3FC" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
              </>
            )}
          </linearGradient>
        </defs>

        {/* 1. Céu */}
        <rect x="0" y="0" width="1200" height="210" fill={`url(#sky-${uid})`} />

        {/* 2. Estrelas cintilantes (Noite) OU Nuvens e pássaros (Dia) */}
        {!isDay ? (
          <g>
            {NIGHT_STARS.map((star, idx) => (
              <motion.circle
                key={idx}
                cx={star.cx}
                cy={star.cy}
                r={star.r}
                fill="#F8FAFC"
                animate={{ opacity: [0.22, 0.95, 0.22] }}
                transition={{
                  duration: star.dur,
                  delay: star.delay,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              />
            ))}
          </g>
        ) : (
          <>
            {/* Nuvens minimalistas deslizando suavemente */}
            <motion.g
              animate={{ x: [0, 26, 0] }}
              transition={{ duration: 24, repeat: Infinity, ease: "easeInOut" }}
              opacity={0.78}
            >
              <path
                d="M 520 52 C 530 38, 558 36, 574 44 C 588 30, 622 32, 634 46 C 652 44, 668 50, 672 58 L 512 58 Z"
                fill="#FFF4DC"
              />
              <path
                d="M 940 66 C 950 54, 976 52, 992 59 C 1008 46, 1044 48, 1058 61 C 1076 59, 1094 65, 1098 72 L 930 72 Z"
                fill="#FFE9C8"
              />
            </motion.g>
            <motion.g
              animate={{ x: [0, -20, 0] }}
              transition={{ duration: 28, repeat: Infinity, ease: "easeInOut" }}
              opacity={0.62}
            >
              <path
                d="M 260 64 C 272 54, 298 52, 314 59 C 330 48, 360 50, 372 60 C 388 58, 404 64, 408 70 L 252 70 Z"
                fill="#FFF2D6"
              />
            </motion.g>
          </>
        )}

        {/* 3. Sol vibrante com raios (Dia) OU Lua luminosa (Noite) */}
        {isDay ? (
          <g>
            {/* Halo pulsante */}
            <motion.circle
              cx="760"
              cy="128"
              r="116"
              fill={`url(#celestial-glow-${uid})`}
              animate={{ scale: [0.96, 1.05, 0.96], opacity: [0.82, 1, 0.82] }}
              transition={{ duration: 6.5, repeat: Infinity, ease: "easeInOut" }}
              style={{ transformOrigin: "760px 128px" }}
            />
            {/* Raios de sol geométricos sutis */}
            <motion.g
              animate={{ rotate: [0, 8, 0] }}
              transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
              style={{ transformOrigin: "760px 128px" }}
              opacity={0.34}
            >
              <polygon points="760,128 655,22 690,14" fill="#FFF2B2" />
              <polygon points="760,128 730,6 765,4" fill="#FFF2B2" />
              <polygon points="760,128 815,12 848,26" fill="#FFF2B2" />
              <polygon points="760,128 886,52 904,78" fill="#FFF2B2" />
              <polygon points="760,128 618,74 636,50" fill="#FFF2B2" />
            </motion.g>
            {/* Disco solar */}
            <circle cx="760" cy="128" r="44" fill="#FFF6CC" />
          </g>
        ) : (
          <g>
            <motion.circle
              cx="775"
              cy="76"
              r="78"
              fill={`url(#celestial-glow-${uid})`}
              animate={{ scale: [0.96, 1.06, 0.96], opacity: [0.76, 1, 0.76] }}
              transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
              style={{ transformOrigin: "775px 76px" }}
            />
            <circle cx="775" cy="76" r="24" fill="#F1F5F9" />
            <circle cx="783" cy="70" r="5" fill="#CBD5E1" opacity={0.45} />
            <circle cx="768" cy="82" r="3.5" fill="#CBD5E1" opacity={0.35} />
          </g>
        )}

        {/* 4. Cadeia distante de morros do Rio */}
        <path
          d="M 0 205 L 0 164 Q 110 132 220 156 T 450 144 Q 560 116 665 148 Q 760 118 855 146 Q 970 112 1085 144 L 1200 136 L 1200 205 Z"
          fill={isDay ? "#E95D69" : "#152547"}
          opacity={isDay ? 0.72 : 0.88}
        />

        {/* 5. Morro do Corcovado + Cristo Redentor (centro-direita, inspirado em ref-24) */}
        <g>
          <path
            d="M 790 206 Q 875 150 932 106 Q 958 84 980 106 Q 1035 152 1150 184 L 1200 188 L 1200 208 L 790 208 Z"
            fill={isDay ? "#6A3B6E" : "#0F1D3A"}
          />
          {/* Luz suave ao redor do Cristo à noite */}
          {!isDay && (
            <circle cx="957" cy="78" r="24" fill="#FDE68A" opacity={0.14} />
          )}
          {/* Silhueta minimalista do Cristo Redentor */}
          <path
            d="M 954 94 L 954 78 L 939 76 L 939 72 L 954 73 L 954 67 C 954 64 960 64 960 67 L 960 73 L 975 72 L 975 76 L 960 78 L 960 94 Z"
            fill={isDay ? "#45234B" : "#DCE7FA"}
            opacity={isDay ? 0.95 : 0.82}
          />
        </g>

        {/* 6. Pão de Açúcar + Morro da Urca (esquerda-centro da baía, inspirado em ref-22 e ref-23) */}
        <g>
          {/* Pão de Açúcar (rocha icônica) */}
          <path
            d="M 638 202 C 646 164, 666 102, 694 94 C 718 88, 738 140, 748 202 Z"
            fill={isDay ? "#9E534F" : "#192C4F"}
          />
          {/* Face iluminada do Pão de Açúcar */}
          <path
            d="M 694 94 C 710 92, 728 134, 738 202 L 704 202 C 702 156, 698 118, 694 94 Z"
            fill={isDay ? "#C97A63" : "#253D68"}
            opacity={0.75}
          />
          {/* Morro da Urca com vegetação vibrante */}
          <path
            d="M 555 204 Q 618 148 678 164 Q 736 142 818 188 L 845 205 L 555 205 Z"
            fill={isDay ? "#187D6A" : "#112840"}
          />
          <path
            d="M 642 204 Q 690 156 756 170 Q 790 176 826 204 Z"
            fill={isDay ? "#116053" : "#0C1E33"}
          />
        </g>

        {/* 7. Skyline minimalista da orla + luzinhas acesas à noite */}
        <g fill={isDay ? "#3A3C63" : "#0B152C"} opacity={isDay ? 0.86 : 0.96}>
          <rect x="534" y="170" width="22" height="34" rx="1.5" />
          <rect x="560" y="162" width="18" height="42" rx="1.5" />
          <rect x="582" y="156" width="24" height="48" rx="1.5" />
          <rect x="610" y="168" width="16" height="36" rx="1.5" />
          <rect x="630" y="174" width="20" height="30" rx="1.5" />
          <rect x="654" y="176" width="26" height="28" rx="1.5" />
          <rect x="684" y="172" width="24" height="32" rx="1.5" />
        </g>
        {!isDay && (
          <g fill="#FCD34D" opacity={0.78}>
            {CITY_WINDOWS.map((win, idx) => (
              <motion.rect
                key={idx}
                x={win.x}
                y={win.y}
                width={win.w}
                height={win.h}
                rx="0.6"
                animate={{ opacity: [0.45, 0.95, 0.45] }}
                transition={{
                  duration: 3 + (idx % 4),
                  delay: (idx % 5) * 0.45,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              />
            ))}
          </g>
        )}

        {/* 8. Mar da Baía + Reflexo animado do Sol / Lua + Veleiros + Areia */}
        <rect x="0" y="200" width="1200" height="120" fill={`url(#sea-${uid})`} />

        {/* Coluna cintilante de brilho na água */}
        <motion.g
          animate={{ x: [-5, 5, -5], opacity: [0.75, 1, 0.75] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
        >
          <polygon
            points={isDay ? "725,201 795,201 845,320 675,320" : "748,201 802,201 838,320 712,320"}
            fill={`url(#shimmer-${uid})`}
            opacity={0.42}
          />
          {[0, 1, 2, 3, 4, 5, 6].map((row) => (
            <motion.rect
              key={row}
              x={(isDay ? 726 : 746) - row * 6}
              y={208 + row * 15}
              width={(isDay ? 68 : 54) + row * 12}
              height={row < 3 ? 3 : 4}
              rx="2"
              fill={isDay ? "#FFF1B8" : "#E0F2FE"}
              animate={{
                scaleX: [0.85, 1.12, 0.85],
                opacity: [0.32, 0.82, 0.32],
              }}
              transition={{
                duration: 2.6 + row * 0.35,
                delay: row * 0.2,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              style={{ transformOrigin: `${isDay ? 760 : 775}px ${210 + row * 15}px` }}
            />
          ))}
        </motion.g>

        {/* Ondas sutis horizontais */}
        <motion.g
          animate={{ x: [-8, 8, -8] }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
          opacity={isDay ? 0.36 : 0.22}
          stroke={isDay ? "#9CEBF0" : "#7DD3FC"}
          strokeWidth="2"
          strokeLinecap="round"
        >
          <line x1="480" y1="228" x2="565" y2="228" />
          <line x1="885" y1="234" x2="965" y2="234" />
          <line x1="590" y1="262" x2="668" y2="262" />
          <line x1="850" y1="274" x2="945" y2="274" />
        </motion.g>

        {/* Veleiro minimalista na baía (inspirado em ref-23) */}
        <motion.g
          animate={{ x: [0, 14, 0], y: [0, -1.5, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
        >
          <polygon
            points="872,226 872,208 884,224"
            fill={isDay ? "#FFF9EB" : "#CBD5E1"}
            opacity={isDay ? 0.9 : 0.55}
          />
          <polygon
            points="865,227 887,227 883,231 869,231"
            fill={isDay ? "#274759" : "#1E293B"}
          />
        </motion.g>

        {/* Faixa de areia curva na praia (inspirado em ref-24) */}
        <path
          d="M 650 320 Q 820 278 1030 288 Q 1125 294 1200 272 L 1200 320 Z"
          fill={isDay ? "#F6B463" : "#162A45"}
          opacity={isDay ? 0.85 : 0.72}
        />

        {/* Pássaros suaves no céu durante o dia */}
        {isDay && (
          <motion.g
            animate={{ x: [0, 22, 0], y: [0, -5, 0] }}
            transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
            stroke="#59284E"
            strokeWidth="1.6"
            fill="none"
            strokeLinecap="round"
            opacity={0.62}
          >
            <path d="M 852 88 Q 857 83 862 88 Q 867 83 872 88" />
            <path d="M 880 76 Q 884 72 888 76 Q 892 72 896 76" />
          </motion.g>
        )}

        {/* 9. Vegetação costeira + Palmeiras com balanço orgânico ao vento (ref-23 & ref-24) */}
        <path
          d="M 960 320 Q 1035 258 1120 264 Q 1165 268 1200 246 L 1200 320 Z"
          fill={isDay ? "#0D3B46" : "#071022"}
        />
        <path
          d="M 0 320 L 0 260 Q 70 250 150 284 Q 210 308 265 320 Z"
          fill={isDay ? "#0F3D47" : "#071022"}
          opacity={0.75}
        />

        {/* Palmeira principal direita (balançando suavemente ao vento) */}
        <motion.g
          animate={{ rotate: [-1.8, 2.2, -1.8] }}
          transition={{ duration: 5.8, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "1108px 318px" }}
        >
          {/* Tronco curvo */}
          <path
            d="M 1106 320 Q 1100 245 1084 166 L 1094 166 Q 1112 242 1118 320 Z"
            fill={isDay ? "#0B2F3B" : "#050B18"}
          />
          {/* Folhas de palmeira */}
          <g fill={isDay ? "#0B3742" : "#081429"}>
            <path d="M 1088 168 Q 1036 146 998 176 Q 1044 168 1088 174 Z" />
            <path d="M 1088 166 Q 1046 118 1006 124 Q 1048 136 1086 170 Z" />
            <path d="M 1089 164 Q 1072 112 1048 92 Q 1076 122 1092 166 Z" />
            <path d="M 1092 165 Q 1118 112 1152 102 Q 1122 132 1094 168 Z" />
            <path d="M 1092 168 Q 1142 134 1186 154 Q 1140 156 1094 173 Z" />
            <path d="M 1091 172 Q 1136 172 1168 206 Q 1130 186 1090 176 Z" />
          </g>
        </motion.g>

        {/* Palmeira secundária direita */}
        <motion.g
          animate={{ rotate: [1.6, -2.0, 1.6] }}
          transition={{ duration: 6.6, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "1038px 318px" }}
        >
          <path
            d="M 1036 320 Q 1032 268 1022 214 L 1029 214 Q 1040 266 1044 320 Z"
            fill={isDay ? "#10434E" : "#071124"}
          />
          <g fill={isDay ? "#104752" : "#0A1830"}>
            <path d="M 1025 215 Q 988 198 962 218 Q 994 214 1026 219 Z" />
            <path d="M 1025 214 Q 998 180 972 184 Q 1002 194 1026 216 Z" />
            <path d="M 1027 214 Q 1048 178 1072 174 Q 1052 194 1029 216 Z" />
            <path d="M 1028 216 Q 1064 198 1092 214 Q 1060 212 1028 220 Z" />
          </g>
        </motion.g>

        {/* Silhueta de folhagem costeira à esquerda (suave para não disputar com o texto) */}
        <motion.g
          animate={{ rotate: [-1.4, 1.6, -1.4] }}
          transition={{ duration: 7.2, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "44px 320px" }}
          opacity={0.78}
        >
          <path
            d="M 42 320 Q 52 265 62 212 L 69 214 Q 60 266 52 320 Z"
            fill={isDay ? "#0D3540" : "#050B18"}
          />
          <g fill={isDay ? "#0F3D4A" : "#081429"}>
            <path d="M 65 214 Q 24 196 -2 218 Q 32 212 64 219 Z" />
            <path d="M 66 212 Q 44 176 20 176 Q 48 190 67 215 Z" />
            <path d="M 68 213 Q 98 184 128 194 Q 98 202 68 217 Z" />
          </g>
        </motion.g>
      </svg>

      {/* Camada de contraste editorial para garantir 100% de legibilidade do texto e dos botões */}
      <div
        className="absolute inset-0"
        style={{
          background: isDay
            ? "linear-gradient(95deg, rgba(13, 13, 21, 0.84) 0%, rgba(16, 15, 25, 0.68) 42%, rgba(16, 15, 25, 0.24) 72%, rgba(13, 13, 21, 0.48) 100%)"
            : "linear-gradient(95deg, rgba(8, 10, 20, 0.82) 0%, rgba(10, 14, 28, 0.6) 44%, rgba(10, 14, 28, 0.22) 74%, rgba(8, 10, 20, 0.45) 100%)",
        }}
      />
    </div>
  );
}
