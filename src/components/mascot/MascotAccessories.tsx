import { motion } from "motion/react";
import type {
  MascotCostume,
  MascotEyeAccessory,
  MascotFunAnimation,
  MascotHeadAccessory,
  MascotNeckAccessory,
} from "@/lib/mascotCustomization";

const STAR_5_PATH =
  "M 0 -6 L 1.6 -1.9 L 6 -1.9 L 2.4 0.9 L 3.8 5.2 L 0 2.6 L -3.8 5.2 L -2.4 0.9 L -6 -1.9 L -1.6 -1.9 Z";

const HEART_PATH =
  "M 0 3.2 C -0.4 2.8 -4.4 0.2 -4.4 -2.2 C -4.4 -3.8 -3.1 -4.9 -1.7 -4.9 C -0.8 -4.9 -0.2 -4.4 0 -3.8 C 0.2 -4.4 0.8 -4.9 1.7 -4.9 C 3.1 -4.9 4.4 -3.8 4.4 -2.2 C 4.4 0.2 0.4 2.8 0 3.2 Z";

const KI_STREAKS = [
  { x: 16, y1: 92, y2: 10, delay: 0, width: 2.2 },
  { x: 28, y1: 95, y2: -6, delay: 0.12, width: 1.8 },
  { x: 43, y1: 92, y2: -14, delay: 0.06, width: 2.4 },
  { x: 60, y1: 96, y2: -18, delay: 0.18, width: 2.6 },
  { x: 77, y1: 92, y2: -14, delay: 0.09, width: 2.2 },
  { x: 92, y1: 95, y2: -4, delay: 0.21, width: 1.9 },
  { x: 104, y1: 92, y2: 12, delay: 0.15, width: 2.0 },
];

const KI_SPARKS = [
  { d: "M 18 68 L 11 58 L 19 52 L 13 40", delay: 0.05 },
  { d: "M 102 66 L 110 55 L 101 47 L 108 35", delay: 0.24 },
  { d: "M 32 16 L 26 5 L 35 1", delay: 0.15 },
  { d: "M 88 18 L 95 7 L 86 2", delay: 0.34 },
];

/** Aura dourada flamejante de carregar o Ki (Dragon Ball Super Saiyajin) — camada traseira */
export function MascotKiAuraBack({ uid }: { uid: string }) {
  return (
    <g data-testid="mascot-ki-aura" className="pointer-events-none">
      <defs>
        <linearGradient id={`ki-outer-${uid}`} x1="50%" y1="100%" x2="50%" y2="0%">
          <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.92" />
          <stop offset="45%" stopColor="#FACC15" stopOpacity="0.88" />
          <stop offset="85%" stopColor="#FEF08A" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#FFFBEB" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`ki-inner-${uid}`} x1="50%" y1="100%" x2="50%" y2="0%">
          <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.95" />
          <stop offset="65%" stopColor="#FFFBEB" stopOpacity="0.78" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Onda de choque dourada no chão */}
      <motion.ellipse
        cx="60"
        cy="89"
        rx="34"
        ry="7"
        stroke="#FDE047"
        strokeWidth="2.4"
        fill="none"
        animate={{ scaleX: [0.75, 1.48, 0.85], opacity: [0.85, 0.15, 0.85] }}
        transition={{ duration: 0.52, repeat: Infinity, ease: "easeOut" }}
        style={{ transformOrigin: "60px 89px" }}
      />
      <motion.ellipse
        cx="60"
        cy="89"
        rx="28"
        ry="5.5"
        fill="#FACC15"
        animate={{ opacity: [0.35, 0.7, 0.35], scaleX: [0.92, 1.18, 0.92] }}
        transition={{ duration: 0.28, repeat: Infinity, ease: "easeInOut" }}
        style={{ transformOrigin: "60px 89px" }}
      />

      {/* Chama dourada externa pontiaguda estilo Dragon Ball */}
      <motion.path
        d="M 22 88
           Q 7 72 13 52
           L 4 36
           L 18 39
           L 12 15
           L 29 25
           L 28 -4
           L 44 13
           L 52 -16
           L 61 7
           L 70 -16
           L 77 13
           L 93 -3
           L 91 25
           L 109 15
           L 102 39
           L 116 36
           L 107 53
           Q 113 73 98 88
           Z"
        fill={`url(#ki-outer-${uid})`}
        animate={{
          scaleX: [0.95, 1.07, 0.97, 1.09, 0.95],
          scaleY: [0.94, 1.12, 0.99, 1.14, 0.94],
          opacity: [0.78, 1, 0.84, 0.98, 0.78],
        }}
        transition={{ duration: 0.36, repeat: Infinity, ease: "easeInOut" }}
        style={{ transformOrigin: "60px 86px" }}
      />

      {/* Núcleo incandescente interno */}
      <motion.path
        d="M 28 86
           Q 17 70 21 50
           L 16 36
           L 27 38
           L 26 18
           L 40 24
           L 45 2
           L 56 16
           L 62 -4
           L 69 16
           L 79 3
           L 82 24
           L 95 19
           L 93 38
           L 104 37
           L 99 52
           Q 103 71 92 86
           Z"
        fill={`url(#ki-inner-${uid})`}
        animate={{
          scaleX: [0.96, 1.05, 0.94, 1.06, 0.96],
          scaleY: [0.96, 1.09, 0.98, 1.11, 0.96],
        }}
        transition={{ duration: 0.28, repeat: Infinity, ease: "easeInOut" }}
        style={{ transformOrigin: "60px 84px" }}
      />

      {/* Linhas verticais de energia subindo em alta velocidade */}
      {KI_STREAKS.map((streak, idx) => (
        <motion.line
          key={idx}
          x1={streak.x}
          y1={streak.y1}
          x2={streak.x}
          y2={streak.y2}
          stroke={idx % 2 === 0 ? "#FEF9C3" : "#FDE047"}
          strokeWidth={streak.width}
          strokeLinecap="round"
          strokeDasharray="18 26"
          animate={{
            strokeDashoffset: [44, 0],
            opacity: [0.15, 0.92, 0.15],
          }}
          transition={{
            duration: 0.34,
            delay: streak.delay,
            repeat: Infinity,
            ease: "linear",
          }}
        />
      ))}
    </g>
  );
}

/** Raios elétricos e partículas frontais durante o carregamento de Ki */
export function MascotKiAuraFront() {
  return (
    <g className="pointer-events-none">
      {KI_SPARKS.map((spark, idx) => (
        <motion.path
          key={idx}
          d={spark.d}
          stroke={idx % 2 === 0 ? "#FEF08A" : "#7DD3FC"}
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          animate={{
            opacity: [0, 1, 0, 0.9, 0],
            scale: [0.9, 1.08, 0.95],
          }}
          transition={{
            duration: 0.48,
            delay: spark.delay,
            repeat: Infinity,
            ease: "easeOut",
          }}
          style={{ transformOrigin: "60px 45px" }}
        />
      ))}

      {[
        { cx: 24, cy: 76, delay: 0 },
        { cx: 96, cy: 74, delay: 0.12 },
        { cx: 40, cy: 84, delay: 0.2 },
        { cx: 82, cy: 82, delay: 0.08 },
      ].map((orb, idx) => (
        <motion.circle
          key={idx}
          cx={orb.cx}
          cy={orb.cy}
          r="2.1"
          fill="#FEF9C3"
          animate={{
            y: [4, -42, -74],
            opacity: [0, 1, 0],
            scale: [0.6, 1.25, 0.4],
          }}
          transition={{
            duration: 0.62,
            delay: orb.delay,
            repeat: Infinity,
            ease: "easeOut",
          }}
        />
      ))}
    </g>
  );
}

/** Corpo temático de Abóbora (quando costume === "pumpkin") */
export function MascotPumpkinBody({
  uid,
  showStem,
}: {
  uid: string;
  showStem: boolean;
}) {
  return (
    <g data-testid="mascot-costume-pumpkin">
      <defs>
        <radialGradient id={`pumpkin-body-${uid}`} cx="42%" cy="28%" r="74%">
          <stop offset="0%" stopColor="#FFB84D" />
          <stop offset="52%" stopColor="#F97316" />
          <stop offset="100%" stopColor="#C2410C" />
        </radialGradient>
        <linearGradient id={`pumpkin-stem-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#4ADE80" />
          <stop offset="100%" stopColor="#15803D" />
        </linearGradient>
      </defs>

      {/* Cabinho verde da abóbora no topo (oculto quando chapéu completo cobre) */}
      {showStem && (
        <path
          d="M 57 24 C 57 16, 61 11, 67 11 C 69 11, 70 13, 68 15 C 64 16, 63 19, 63 24 Z"
          fill={`url(#pumpkin-stem-${uid})`}
          stroke="#14532D"
          strokeWidth="1"
          strokeLinejoin="round"
        />
      )}

      {/* Corpo arredondado de abóbora */}
      <rect
        x="25"
        y="22"
        width="70"
        height="56"
        rx="27"
        fill={`url(#pumpkin-body-${uid})`}
      />

      {/* Gomos suaves da abóbora */}
      <path
        d="M 44 23 C 38 40, 38 60, 44 77"
        stroke="#9A3412"
        strokeOpacity="0.28"
        strokeWidth="2.2"
        fill="none"
      />
      <path
        d="M 60 22.5 L 60 77.5"
        stroke="#9A3412"
        strokeOpacity="0.22"
        strokeWidth="2"
        fill="none"
      />
      <path
        d="M 76 23 C 82 40, 82 60, 76 77"
        stroke="#9A3412"
        strokeOpacity="0.28"
        strokeWidth="2.2"
        fill="none"
      />

      {/* Brilho especular */}
      <ellipse cx="49" cy="31" rx="15" ry="4.8" fill="#FFF7ED" opacity="0.45" />

      {/* Borda sutil iluminada */}
      <rect
        x="25.75"
        y="22.75"
        width="68.5"
        height="54.5"
        rx="26.25"
        stroke="#FDBA74"
        strokeOpacity="0.55"
        strokeWidth="1.5"
      />
    </g>
  );
}

/** Acessórios de pescoço (Cachecol listrado) */
export function MascotNeckAccessoryLayer({
  neck,
}: {
  neck: MascotNeckAccessory;
}) {
  if (neck !== "scarf") return null;

  return (
    <g data-testid="mascot-accessory-scarf" className="pointer-events-none">
      {/* Ponta caída do cachecol na esquerda com leve balanço */}
      <motion.g
        animate={{ rotate: [-2.5, 2.5, -2.5] }}
        transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
        style={{ transformOrigin: "41px 74px" }}
      >
        <path
          d="M 35 73 L 45 74 L 43 90 C 42.7 91.8 41 92.6 39.2 92.4 L 34.4 91.6 C 32.8 91.3 32 89.8 32.3 88.2 Z"
          fill="#DC2626"
          stroke="#991B1B"
          strokeWidth="1"
        />
        <rect x="33.8" y="79" width="10.2" height="3.1" rx="1" fill="#F8FAFC" opacity="0.95" />
        <rect x="33.2" y="85.2" width="10" height="2.8" rx="1" fill="#F8FAFC" opacity="0.95" />
      </motion.g>

      {/* Faixa principal envolta na base do corpo */}
      <path
        d="M 27.5 67.5 Q 60 76.5 92.5 67.5 C 93.4 71.2 92.4 74.6 89.2 76.2 Q 60 84 30.8 76.2 C 27.6 74.6 26.6 71.2 27.5 67.5 Z"
        fill="#EF4444"
        stroke="#991B1B"
        strokeWidth="1"
      />
      {/* Listras brancas estilosas */}
      <path
        d="M 41 71.4 L 45.5 72.4 L 44.3 79.1 L 39.8 78.1 Z"
        fill="#FFFFFF"
        opacity="0.95"
      />
      <path
        d="M 57.5 73.3 L 62.5 73.3 L 62.5 80.2 L 57.5 80.2 Z"
        fill="#FFFFFF"
        opacity="0.95"
      />
      <path
        d="M 74.5 72.4 L 79 71.4 L 80.2 78.1 L 75.7 79.1 Z"
        fill="#FFFFFF"
        opacity="0.95"
      />
      {/* Nó frontal discreto */}
      <rect
        x="34.5"
        y="70.5"
        width="11"
        height="7.5"
        rx="3.4"
        fill="#DC2626"
        stroke="#991B1B"
        strokeWidth="0.9"
      />
    </g>
  );
}

/** Acessórios de olhos (Óculos escuros e Óculos redondos) */
export function MascotEyeAccessoryLayer({
  eyes,
}: {
  eyes: MascotEyeAccessory;
}) {
  if (eyes === "none") return null;

  if (eyes === "sunglasses") {
    return (
      <g data-testid="mascot-accessory-sunglasses" className="pointer-events-none">
        {/* Hastes laterais */}
        <path d="M 27.5 47.2 L 36.5 48.2" stroke="#18181B" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M 83.5 48.2 L 92.5 47.2" stroke="#18181B" strokeWidth="2.4" strokeLinecap="round" />
        {/* Ponte */}
        <path
          d="M 55.6 48.2 Q 60 46.5 64.4 48.2"
          stroke="#18181B"
          strokeWidth="2.6"
          strokeLinecap="round"
          fill="none"
        />
        {/* Lente esquerda */}
        <rect
          x="35.8"
          y="43.2"
          width="20.4"
          height="13.8"
          rx="5.4"
          fill="#111116"
          stroke="#27272F"
          strokeWidth="1.6"
        />
        <path
          d="M 39.2 53.5 L 45.2 45.8"
          stroke="#FFFFFF"
          strokeOpacity="0.32"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M 44.6 54 L 48.4 49"
          stroke="#FFFFFF"
          strokeOpacity="0.2"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        {/* Lente direita */}
        <rect
          x="63.8"
          y="43.2"
          width="20.4"
          height="13.8"
          rx="5.4"
          fill="#111116"
          stroke="#27272F"
          strokeWidth="1.6"
        />
        <path
          d="M 67.2 53.5 L 73.2 45.8"
          stroke="#FFFFFF"
          strokeOpacity="0.32"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M 72.6 54 L 76.4 49"
          stroke="#FFFFFF"
          strokeOpacity="0.2"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </g>
    );
  }

  return (
    <g data-testid="mascot-accessory-glasses" className="pointer-events-none">
      {/* Hastes laterais */}
      <path d="M 28.5 48.5 L 37.5 49.5" stroke="#B45309" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M 82.5 49.5 L 91.5 48.5" stroke="#B45309" strokeWidth="1.8" strokeLinecap="round" />
      {/* Ponte */}
      <path
        d="M 56.2 49.4 Q 60 47.4 63.8 49.4"
        stroke="#D97706"
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
      {/* Aro esquerdo */}
      <circle
        cx="47"
        cy="50"
        r="9.2"
        fill="rgba(255, 255, 255, 0.08)"
        stroke="#D97706"
        strokeWidth="2.1"
      />
      <path
        d="M 41.5 46.2 Q 43.2 43.8 46.2 43.5"
        stroke="#FFFFFF"
        strokeOpacity="0.55"
        strokeWidth="1.4"
        strokeLinecap="round"
        fill="none"
      />
      {/* Aro direito */}
      <circle
        cx="73"
        cy="50"
        r="9.2"
        fill="rgba(255, 255, 255, 0.08)"
        stroke="#D97706"
        strokeWidth="2.1"
      />
      <path
        d="M 67.5 46.2 Q 69.2 43.8 72.2 43.5"
        stroke="#FFFFFF"
        strokeOpacity="0.55"
        strokeWidth="1.4"
        strokeLinecap="round"
        fill="none"
      />
    </g>
  );
}

/** Acessórios de cabeça e cabelo (Coroa, Natal, Bruxa, Touca, Festa, Laço, Super Saiyajin) */
export function MascotHeadAccessoryLayer({
  head,
  uid,
  isChargingKi = false,
}: {
  head: MascotHeadAccessory;
  uid: string;
  isChargingKi?: boolean;
}) {
  if (head === "none") return null;

  switch (head) {
    case "crown":
      return (
        <g data-testid="mascot-accessory-crown" className="pointer-events-none">
          <defs>
            <linearGradient id={`crown-gold-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="50%" stopColor="#FACC15" />
              <stop offset="100%" stopColor="#CA8A04" />
            </linearGradient>
          </defs>
          <path
            d="M 38 25 L 35 11 L 48 17 L 60 5.5 L 72 17 L 85 11 L 82 25 Q 60 28.5 38 25 Z"
            fill={`url(#crown-gold-${uid})`}
            stroke="#A16207"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <circle cx="35" cy="10.2" r="2.3" fill="#FEF08A" stroke="#A16207" strokeWidth="0.9" />
          <circle cx="60" cy="4.6" r="2.8" fill="#FEF08A" stroke="#A16207" strokeWidth="0.9" />
          <circle cx="85" cy="10.2" r="2.3" fill="#FEF08A" stroke="#A16207" strokeWidth="0.9" />
          {/* Joias */}
          <circle cx="60" cy="18.2" r="2.6" fill="#EF4444" stroke="#FEF08A" strokeWidth="0.9" />
          <circle cx="48.5" cy="20.5" r="1.9" fill="#38BDF8" stroke="#FEF08A" strokeWidth="0.7" />
          <circle cx="71.5" cy="20.5" r="1.9" fill="#10B981" stroke="#FEF08A" strokeWidth="0.7" />
        </g>
      );

    case "santa-hat":
      return (
        <g data-testid="mascot-accessory-santa-hat" className="pointer-events-none">
          <defs>
            <linearGradient id={`santa-red-${uid}`} x1="20%" y1="0%" x2="80%" y2="100%">
              <stop offset="0%" stopColor="#F87171" />
              <stop offset="45%" stopColor="#EF4444" />
              <stop offset="100%" stopColor="#B91C1C" />
            </linearGradient>
          </defs>
          {/* Corpo do gorro caindo para a direita */}
          <path
            d="M 28 24 C 31 5, 58 -2, 79 6 C 89 10, 95 19, 96 27 C 89 24, 83 18, 76 19 C 60 22, 42 23, 28 24 Z"
            fill={`url(#santa-red-${uid})`}
            stroke="#991B1B"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Borda branca fofinha */}
          <path
            d="M 25 25.5 C 24 21, 32 19, 41 20 C 52 18.5, 68 18.5, 79 20 C 88 19, 95 21, 94 26 C 93 29.5, 84 30.5, 76 29 C 65 30.5, 55 30.5, 44 29 C 35 30.5, 26 29.5, 25 25.5 Z"
            fill="#FFFFFF"
            stroke="#E2E8F0"
            strokeWidth="1.2"
          />
          {/* Pompom fofinho */}
          <circle cx="96.5" cy="28.5" r="5.6" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.2" />
        </g>
      );

    case "witch-hat":
      return (
        <g data-testid="mascot-accessory-witch-hat" className="pointer-events-none">
          <defs>
            <linearGradient id={`witch-purple-${uid}`} x1="30%" y1="0%" x2="75%" y2="100%">
              <stop offset="0%" stopColor="#8B5CF6" />
              <stop offset="55%" stopColor="#6D28D9" />
              <stop offset="100%" stopColor="#3B0764" />
            </linearGradient>
          </defs>
          {/* Aba larga curvada */}
          <ellipse
            cx="60"
            cy="25.5"
            rx="44"
            ry="7.8"
            fill={`url(#witch-purple-${uid})`}
            stroke="#2E1065"
            strokeWidth="1.3"
          />
          {/* Cone pontudo ligeiramente dobrado */}
          <path
            d="M 36 24.5 L 48 2 C 53 -6, 65 -6, 70 0 C 66 2, 65 5, 68 8 L 83 24.5 Q 60 28.5 36 24.5 Z"
            fill={`url(#witch-purple-${uid})`}
            stroke="#2E1065"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* Faixa laranja */}
          <path
            d="M 38.2 21.2 Q 60 25.2 81.8 21.2 L 83 24.6 Q 60 28.6 37 24.6 Z"
            fill="#F97316"
          />
          {/* Fivela dourada */}
          <rect
            x="55.5"
            y="20.4"
            width="9"
            height="6.4"
            rx="1.6"
            fill="none"
            stroke="#FACC15"
            strokeWidth="2.1"
          />
        </g>
      );

    case "beanie":
      return (
        <g data-testid="mascot-accessory-beanie" className="pointer-events-none">
          <defs>
            <linearGradient id={`beanie-blue-${uid}`} x1="25%" y1="0%" x2="75%" y2="100%">
              <stop offset="0%" stopColor="#60A5FA" />
              <stop offset="55%" stopColor="#3B82F6" />
              <stop offset="100%" stopColor="#1D4ED8" />
            </linearGradient>
          </defs>
          {/* Pompom no topo */}
          <circle cx="60" cy="6.5" r="5.5" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.1" />
          {/* Copa da touca */}
          <path
            d="M 28.5 25.5 C 31 11, 44 8, 60 8 C 76 8, 89 11, 91.5 25.5 Z"
            fill={`url(#beanie-blue-${uid})`}
            stroke="#1E40AF"
            strokeWidth="1.2"
          />
          {/* Barra dobrada com textura */}
          <path
            d="M 26.5 25.5 Q 60 29.5 93.5 25.5 L 92.8 31.2 Q 60 35.2 27.2 31.2 Z"
            fill="#2563EB"
            stroke="#1E40AF"
            strokeWidth="1.1"
          />
          {[36, 46, 56, 64, 74, 84].map((x) => (
            <line
              key={x}
              x1={x}
              y1="27.2"
              x2={x}
              y2="32.2"
              stroke="#93C5FD"
              strokeOpacity="0.45"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          ))}
        </g>
      );

    case "party-hat":
      return (
        <g data-testid="mascot-accessory-party-hat" className="pointer-events-none">
          <defs>
            <linearGradient id={`party-pink-${uid}`} x1="20%" y1="0%" x2="80%" y2="100%">
              <stop offset="0%" stopColor="#F472B6" />
              <stop offset="55%" stopColor="#EC4899" />
              <stop offset="100%" stopColor="#BE185D" />
            </linearGradient>
          </defs>
          <path
            d="M 43 24.5 L 58.2 -4.5 Q 60 -7 61.8 -4.5 L 77 24.5 Q 60 28.2 43 24.5 Z"
            fill={`url(#party-pink-${uid})`}
            stroke="#9D174D"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Bolinhas coloridas */}
          <circle cx="57" cy="6.5" r="2.1" fill="#FEF08A" />
          <circle cx="64.5" cy="12" r="2.2" fill="#38BDF8" />
          <circle cx="53.5" cy="15.5" r="2.3" fill="#4ADE80" />
          <circle cx="61" cy="20.5" r="2" fill="#FFFFFF" />
          <circle cx="69" cy="19.5" r="1.8" fill="#FEF08A" />
          {/* Pompom amarelo no topo */}
          <circle cx="60" cy="-5.8" r="4.6" fill="#FDE047" stroke="#CA8A04" strokeWidth="1" />
        </g>
      );

    case "bow":
      return (
        <g
          data-testid="mascot-accessory-bow"
          className="pointer-events-none"
          transform="translate(77 24) rotate(18)"
        >
          <path
            d="M -2 0 C -8 -7.5, -15 -5, -13.5 1.5 C -12 7, -5.5 6.5, -2 1.5 Z"
            fill="#F472B6"
            stroke="#BE185D"
            strokeWidth="1.1"
          />
          <path
            d="M 2 0 C 8 -7.5, 15 -5, 13.5 1.5 C 12 7, 5.5 6.5, 2 1.5 Z"
            fill="#EC4899"
            stroke="#BE185D"
            strokeWidth="1.1"
          />
          <circle cx="0" cy="0.8" r="3.4" fill="#F9A8D4" stroke="#BE185D" strokeWidth="1.1" />
        </g>
      );

    case "super-saiyan":
      return (
        <motion.g
          data-testid="mascot-accessory-super-saiyan"
          className="pointer-events-none"
          animate={
            isChargingKi
              ? { y: [0, -2.2, 0.5, -2.5, 0], scale: [1, 1.045, 1.01, 1.05, 1] }
              : { y: [0, -0.7, 0] }
          }
          transition={{
            duration: isChargingKi ? 0.24 : 2.2,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          style={{ transformOrigin: "60px 26px" }}
        >
          <defs>
            <linearGradient id={`ssj-back-${uid}`} x1="50%" y1="100%" x2="50%" y2="0%">
              <stop offset="0%" stopColor="#D97706" />
              <stop offset="55%" stopColor="#FACC15" />
              <stop offset="100%" stopColor="#FEF08A" />
            </linearGradient>
            <linearGradient id={`ssj-main-${uid}`} x1="50%" y1="100%" x2="50%" y2="0%">
              <stop offset="0%" stopColor={isChargingKi ? "#FACC15" : "#EAB308"} />
              <stop offset="48%" stopColor={isChargingKi ? "#FEF08A" : "#FDE047"} />
              <stop offset="100%" stopColor="#FFFBEB" />
            </linearGradient>
          </defs>

          {/* Camada traseira de mechas explosivas douradas */}
          <path
            d="M 25 34
               L 13 22
               L 26 19
               L 17 2
               L 35 11
               L 37 -10
               L 53 4
               L 64 -16
               L 73 3
               L 89 -9
               L 87 11
               L 104 4
               L 95 20
               L 107 24
               L 94 35
               Z"
            fill={`url(#ssj-back-${uid})`}
            stroke="#92400E"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />

          {/* Camada principal luminosa inspirada no cabelo clássico do Goku Super Saiyajin */}
          <path
            d="M 27 33
               C 23 24, 24 14, 29 8
               L 39 14
               C 38 4, 43 -5, 49 -11
               L 57 5
               C 61 -4, 68 -11, 75 -13
               C 75 -3, 74 4, 72 9
               L 88 -1
               C 88 8, 86 14, 83 18
               L 97 14
               C 96 22, 93 28, 90 34
               C 84 28, 78 25, 72 26
               L 68 35
               C 64 29, 60 26, 56 26
               L 47 37
               C 45 31, 44 27, 41 26
               L 35 33
               C 32 30, 29 31, 27 33
               Z"
            fill={`url(#ssj-main-${uid})`}
            stroke="#A16207"
            strokeWidth="1.25"
            strokeLinejoin="round"
          />

          {/* Linhas internas de brilho das mechas */}
          <path
            d="M 49 -6 C 48 4, 49 12, 53 19"
            stroke="#FEF9C3"
            strokeWidth="1.5"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M 71 -8 C 69 2, 67 10, 64 17"
            stroke="#FEF9C3"
            strokeWidth="1.5"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M 85 4 C 81 11, 77 16, 73 20"
            stroke="#FEF9C3"
            strokeWidth="1.3"
            strokeLinecap="round"
            fill="none"
          />
          {/* Franja lateral icônica caindo sobre a testa */}
          <path
            d="M 55 24 C 52 29, 49 33, 47 36.5"
            stroke="#B45309"
            strokeWidth="1.1"
            strokeLinecap="round"
            fill="none"
          />
        </motion.g>
      );
  }
}

/** Efeitos flutuantes extras das animações divertidas aleatórias do Estúdio */
export function MascotFunOverlay({
  animation,
}: {
  animation: MascotFunAnimation;
}) {
  if (animation === "proud") {
    return (
      <g data-testid="mascot-fun-proud" className="pointer-events-none">
        {[
          { x: 42, y: 10, delay: 0, scale: 0.78 },
          { x: 60, y: 3, delay: 0.14, scale: 1.0 },
          { x: 78, y: 10, delay: 0.28, scale: 0.78 },
        ].map((star, idx) => (
          <motion.g
            key={idx}
            initial={{ opacity: 0, x: star.x, y: star.y + 8, scale: 0.4 }}
            animate={{
              opacity: [0, 1, 1, 0],
              y: [star.y + 6, star.y - 4, star.y - 6, star.y - 10],
              rotate: [-12, 16, -8],
              scale: [0.5, star.scale, star.scale * 0.9, 0.4],
            }}
            transition={{ duration: 1.9, delay: star.delay, repeat: Infinity, ease: "easeInOut" }}
          >
            <path d={STAR_5_PATH} fill="#FDE047" stroke="#CA8A04" strokeWidth="0.6" />
          </motion.g>
        ))}
      </g>
    );
  }

  if (animation === "love") {
    return (
      <g data-testid="mascot-fun-love" className="pointer-events-none">
        {[
          { x: 46, y: 14, delay: 0, scale: 0.95 },
          { x: 64, y: 8, delay: 0.25, scale: 1.15 },
          { x: 78, y: 16, delay: 0.48, scale: 0.8 },
        ].map((h, idx) => (
          <motion.g
            key={idx}
            initial={{ opacity: 0, x: h.x, y: h.y + 8, scale: 0.5 }}
            animate={{
              opacity: [0, 1, 0.9, 0],
              y: [h.y + 6, h.y - 8, h.y - 18],
              scale: [0.5, h.scale, h.scale * 0.85],
            }}
            transition={{ duration: 1.8, delay: h.delay, repeat: Infinity, ease: "easeOut" }}
          >
            <path d={HEART_PATH} fill="#F472B6" />
          </motion.g>
        ))}
      </g>
    );
  }

  if (animation === "yawn") {
    return (
      <g data-testid="mascot-fun-yawn" className="pointer-events-none">
        {[
          { x: 88, y: 24, size: 9, delay: 0 },
          { x: 97, y: 14, size: 12, delay: 0.45 },
        ].map((item, idx) => (
          <motion.text
            key={idx}
            x={item.x}
            y={item.y}
            fill="#C4B5FD"
            fontSize={item.size}
            fontWeight="700"
            fontFamily="system-ui, sans-serif"
            animate={{ opacity: [0, 0.9, 0], y: [item.y + 4, item.y - 8] }}
            transition={{ duration: 1.7, delay: item.delay, repeat: Infinity, ease: "easeOut" }}
          >
            z
          </motion.text>
        ))}
      </g>
    );
  }

  if (animation === "surprised") {
    return (
      <motion.g
        data-testid="mascot-fun-surprised"
        className="pointer-events-none"
        animate={{ y: [3, -4, 0], opacity: [0.3, 1, 1] }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        <rect x="92" y="10" width="3.4" height="10" rx="1.7" fill="#FDE047" />
        <circle cx="93.7" cy="24" r="2" fill="#FDE047" />
      </motion.g>
    );
  }

  if (animation === "dancing") {
    return (
      <g data-testid="mascot-fun-dancing" className="pointer-events-none">
        {[
          { x: 18, y: 24, delay: 0 },
          { x: 98, y: 20, delay: 0.35 },
        ].map((n, idx) => (
          <motion.g
            key={idx}
            animate={{
              opacity: [0, 0.95, 0],
              y: [4, -10],
              rotate: [-10, 12, -8],
            }}
            transition={{ duration: 1.35, delay: n.delay, repeat: Infinity, ease: "easeOut" }}
            style={{ transformOrigin: `${n.x}px ${n.y}px` }}
          >
            <path
              d={`M ${n.x} ${n.y} L ${n.x} ${n.y - 9} L ${n.x + 6} ${n.y - 10.5} L ${n.x + 6} ${n.y - 2.5}`}
              stroke="#C4B5FD"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <circle cx={n.x - 1.6} cy={n.y + 0.3} r="2" fill="#C4B5FD" />
            <circle cx={n.x + 4.4} cy={n.y - 2.2} r="2" fill="#C4B5FD" />
          </motion.g>
        ))}
      </g>
    );
  }

  if (animation === "dizzy") {
    return (
      <g data-testid="mascot-fun-dizzy" className="pointer-events-none">
        <motion.g
          animate={{ rotate: [0, 360] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: "linear" }}
          style={{ transformOrigin: "60px 12px" }}
        >
          <circle cx="44" cy="12" r="2.2" fill="#FDE047" />
          <circle cx="76" cy="12" r="2.2" fill="#F472B6" />
        </motion.g>
      </g>
    );
  }

  return null;
}

export function isFullHeadCover(head: MascotHeadAccessory): boolean {
  return head !== "none" && head !== "bow";
}

export function shouldHideDefaultTuft(head: MascotHeadAccessory, costume: MascotCostume): boolean {
  return head !== "none" || costume === "pumpkin";
}
