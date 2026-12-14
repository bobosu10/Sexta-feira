import type {
  MascotAppearance,
  MascotFunAnimation,
} from "@/lib/mascotCustomization";
import type { MascotState, MascotStateMeta } from "@/stores/assistantStore";

const SSJ_HAIR_ASPECT = 0.881;

interface SsjBezierSegment {
  c1u: number;
  c1v: number;
  c2u: number;
  c2v: number;
  eu: number;
  ev: number;
}

interface SsjVolumetricLockSpec {
  startU: number;
  startV: number;
  segments: ReadonlyArray<SsjBezierSegment>;
  grad: [number, number, number, number];
  ridge: [number, number, number, number, number, number];
  palette: "bright" | "mid" | "warm";
  castShadow?: boolean;
}

const SSJ_BACK_LOCKS: ReadonlyArray<SsjVolumetricLockSpec> = [
  // L1: Asa inferior esquerda varrendo para fora
  {
    startU: 0.38,
    startV: 0.44,
    segments: [
      { c1u: 0.18, c1v: 0.46, c2u: 0.06, c2v: 0.6, eu: 0.01, ev: 0.78 },
      { c1u: 0.12, c1v: 0.69, c2u: 0.24, c2v: 0.67, eu: 0.36, ev: 0.65 },
      { c1u: 0.4, c1v: 0.58, c2u: 0.4, c2v: 0.5, eu: 0.38, ev: 0.44 },
    ],
    grad: [0.28, 0.46, 0.03, 0.78],
    ridge: [0.28, 0.51, 0.16, 0.57, 0.05, 0.72],
    palette: "mid",
  },
  // R1: Asa lateral direita + farpa inferior (100% contínua, sem falha!)
  {
    startU: 0.68,
    startV: 0.48,
    segments: [
      { c1u: 0.82, c1v: 0.54, c2u: 0.92, c2v: 0.52, eu: 0.99, ev: 0.48 },
      { c1u: 0.93, c1v: 0.63, c2u: 0.87, c2v: 0.72, eu: 0.8, ev: 0.78 },
      { c1u: 0.84, c1v: 0.77, c2u: 0.87, c2v: 0.77, eu: 0.89, ev: 0.78 },
      { c1u: 0.84, c1v: 0.85, c2u: 0.78, c2v: 0.89, eu: 0.7, ev: 0.91 },
      { c1u: 0.72, c1v: 0.82, c2u: 0.73, c2v: 0.73, eu: 0.68, ev: 0.66 },
      { c1u: 0.66, c1v: 0.6, c2u: 0.66, c2v: 0.53, eu: 0.68, ev: 0.48 },
    ],
    grad: [0.96, 0.49, 0.68, 0.89],
    ridge: [0.94, 0.52, 0.84, 0.59, 0.74, 0.66],
    palette: "bright",
  },
];

const SSJ_CROWN_LOCKS: ReadonlyArray<SsjVolumetricLockSpec> = [
  // S2: Mecha alta centro-esquerda
  {
    startU: 0.34,
    startV: 0.56,
    segments: [
      { c1u: 0.34, c1v: 0.3, c2u: 0.46, c2v: 0.12, eu: 0.63, ev: 0.01 },
      { c1u: 0.59, c1v: 0.18, c2u: 0.58, c2v: 0.36, eu: 0.58, ev: 0.56 },
      { c1u: 0.5, c1v: 0.6, c2u: 0.42, c2v: 0.6, eu: 0.34, ev: 0.56 },
    ],
    grad: [0.62, 0.02, 0.34, 0.55],
    ridge: [0.59, 0.08, 0.5, 0.26, 0.46, 0.48],
    palette: "bright",
  },
  // S3: Grande crista principal centro-direita
  {
    startU: 0.46,
    startV: 0.58,
    segments: [
      { c1u: 0.52, c1v: 0.32, c2u: 0.64, c2v: 0.14, eu: 0.8, ev: 0.0 },
      { c1u: 0.79, c1v: 0.2, c2u: 0.76, c2v: 0.38, eu: 0.68, ev: 0.56 },
      { c1u: 0.6, c1v: 0.61, c2u: 0.52, c2v: 0.61, eu: 0.46, ev: 0.58 },
    ],
    grad: [0.78, 0.02, 0.48, 0.56],
    ridge: [0.76, 0.08, 0.67, 0.28, 0.59, 0.5],
    palette: "bright",
    castShadow: true,
  },
  // S1: Mecha alta esquerda curvada em chama
  {
    startU: 0.25,
    startV: 0.63,
    segments: [
      { c1u: 0.15, c1v: 0.42, c2u: 0.2, c2v: 0.2, eu: 0.35, ev: 0.04 },
      { c1u: 0.35, c1v: 0.23, c2u: 0.4, c2v: 0.39, eu: 0.49, ev: 0.55 },
      { c1u: 0.4, c1v: 0.63, c2u: 0.32, c2v: 0.65, eu: 0.25, ev: 0.63 },
    ],
    grad: [0.36, 0.06, 0.2, 0.6],
    ridge: [0.34, 0.12, 0.31, 0.32, 0.38, 0.5],
    palette: "mid",
    castShadow: true,
  },
  // S4: Mecha longa direita varrendo para o alto
  {
    startU: 0.56,
    startV: 0.57,
    segments: [
      { c1u: 0.66, c1v: 0.38, c2u: 0.8, c2v: 0.29, eu: 0.91, ev: 0.18 },
      { c1u: 0.9, c1v: 0.36, c2u: 0.84, c2v: 0.53, eu: 0.71, ev: 0.67 },
      { c1u: 0.64, c1v: 0.67, c2u: 0.59, c2v: 0.63, eu: 0.56, ev: 0.57 },
    ],
    grad: [0.9, 0.2, 0.57, 0.64],
    ridge: [0.87, 0.24, 0.78, 0.4, 0.67, 0.56],
    palette: "bright",
    castShadow: true,
  },
];

const SSJ_BANG_LOCKS: ReadonlyArray<SsjVolumetricLockSpec> = [
  // B1b: Sub-mecha interna esquerda
  {
    startU: 0.36,
    startV: 0.6,
    segments: [
      { c1u: 0.28, c1v: 0.68, c2u: 0.25, c2v: 0.82, eu: 0.27, ev: 0.95 },
      { c1u: 0.32, c1v: 0.84, c2u: 0.36, c2v: 0.74, eu: 0.41, ev: 0.63 },
      { c1u: 0.4, c1v: 0.6, c2u: 0.38, c2v: 0.59, eu: 0.36, ev: 0.6 },
    ],
    grad: [0.38, 0.6, 0.26, 0.94],
    ridge: [0.34, 0.68, 0.31, 0.78, 0.28, 0.88],
    palette: "warm",
    castShadow: true,
  },
  // B1a: Mecha lateral externa esquerda emoldurando o rosto
  {
    startU: 0.37,
    startV: 0.55,
    segments: [
      { c1u: 0.24, c1v: 0.59, c2u: 0.15, c2v: 0.76, eu: 0.2, ev: 0.98 },
      { c1u: 0.26, c1v: 0.84, c2u: 0.32, c2v: 0.7, eu: 0.41, ev: 0.6 },
      { c1u: 0.4, c1v: 0.56, c2u: 0.39, c2v: 0.55, eu: 0.37, ev: 0.55 },
    ],
    grad: [0.36, 0.56, 0.18, 0.96],
    ridge: [0.33, 0.6, 0.25, 0.72, 0.21, 0.88],
    palette: "mid",
    castShadow: true,
  },
  // B4: Mecha lateral direita enquadrando a têmpora
  {
    startU: 0.61,
    startV: 0.51,
    segments: [
      { c1u: 0.73, c1v: 0.54, c2u: 0.82, c2v: 0.66, eu: 0.72, ev: 0.83 },
      { c1u: 0.7, c1v: 0.84, c2u: 0.69, c2v: 0.84, eu: 0.67, ev: 0.83 },
      { c1u: 0.71, c1v: 0.72, c2u: 0.68, c2v: 0.63, eu: 0.59, ev: 0.59 },
      { c1u: 0.58, c1v: 0.55, c2u: 0.59, c2v: 0.52, eu: 0.61, ev: 0.51 },
    ],
    grad: [0.74, 0.54, 0.64, 0.82],
    ridge: [0.72, 0.58, 0.74, 0.67, 0.71, 0.76],
    palette: "bright",
    castShadow: true,
  },
  // B2: Franja principal esquerda do Goku
  {
    startU: 0.51,
    startV: 0.58,
    segments: [
      { c1u: 0.48, c1v: 0.46, c2u: 0.38, c2v: 0.46, eu: 0.33, ev: 0.58 },
      { c1u: 0.28, c1v: 0.69, c2u: 0.28, c2v: 0.83, eu: 0.32, ev: 0.93 },
      { c1u: 0.37, c1v: 0.77, c2u: 0.42, c2v: 0.65, eu: 0.5, ev: 0.63 },
      { c1u: 0.52, c1v: 0.61, c2u: 0.52, c2v: 0.59, eu: 0.51, ev: 0.58 },
    ],
    grad: [0.47, 0.49, 0.3, 0.9],
    ridge: [0.44, 0.52, 0.36, 0.62, 0.33, 0.8],
    palette: "bright",
    castShadow: true,
  },
  // B3: Franja curva centro-direita do Goku
  {
    startU: 0.51,
    startV: 0.58,
    segments: [
      { c1u: 0.56, c1v: 0.48, c2u: 0.65, c2v: 0.5, eu: 0.69, ev: 0.6 },
      { c1u: 0.72, c1v: 0.69, c2u: 0.68, c2v: 0.79, eu: 0.61, ev: 0.83 },
      { c1u: 0.62, c1v: 0.73, c2u: 0.6, c2v: 0.65, eu: 0.52, ev: 0.63 },
      { c1u: 0.51, c1v: 0.61, c2u: 0.51, c2v: 0.59, eu: 0.51, ev: 0.58 },
    ],
    grad: [0.65, 0.52, 0.53, 0.81],
    ridge: [0.61, 0.54, 0.66, 0.64, 0.64, 0.75],
    palette: "bright",
    castShadow: true,
  },
];

/** Desenha uma mecha 2.5D volumétrica soft-clay sem contornos planos */
function drawSsjVolumetricLock(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  w: number,
  h: number,
  spec: SsjVolumetricLockSpec,
  isKiCharging: boolean
) {
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(ox + spec.startU * w, oy + spec.startV * h);
    for (const s of spec.segments) {
      ctx.bezierCurveTo(
        ox + s.c1u * w,
        oy + s.c1v * h,
        ox + s.c2u * w,
        oy + s.c2v * h,
        ox + s.eu * w,
        oy + s.ev * h
      );
    }
    ctx.closePath();
  };

  // 1. Sombra projetada macia sob a mecha sobreposta
  if (spec.castShadow) {
    ctx.save();
    ctx.translate(-w * 0.013, h * 0.022);
    trace();
    ctx.fillStyle = isKiCharging ? "rgba(180, 110, 6, 0.24)" : "rgba(102, 50, 4, 0.25)";
    ctx.fill();
    ctx.restore();
  }

  // 2. Gradiente volumétrico 3D (luz topo-direita -> dourado -> sombra quente base-esquerda)
  const [gu0, gv0, gu1, gv1] = spec.grad;
  const lg = ctx.createLinearGradient(ox + gu0 * w, oy + gv0 * h, ox + gu1 * w, oy + gv1 * h);
  if (isKiCharging) {
    if (spec.palette === "bright") {
      lg.addColorStop(0, "#FFFFFF");
      lg.addColorStop(0.48, "#FEF9C3");
      lg.addColorStop(1, "#EAB308");
    } else if (spec.palette === "mid") {
      lg.addColorStop(0, "#FEF9C3");
      lg.addColorStop(0.5, "#FDE047");
      lg.addColorStop(1, "#CA8A04");
    } else {
      lg.addColorStop(0, "#FDE047");
      lg.addColorStop(0.52, "#FACC15");
      lg.addColorStop(1, "#B45309");
    }
  } else {
    if (spec.palette === "bright") {
      lg.addColorStop(0, "#FFF9C0");
      lg.addColorStop(0.48, "#FEE458");
      lg.addColorStop(1, "#D4860C");
    } else if (spec.palette === "mid") {
      lg.addColorStop(0, "#FEF08A");
      lg.addColorStop(0.5, "#F5BE14");
      lg.addColorStop(1, "#A25A08");
    } else {
      lg.addColorStop(0, "#F5BE14");
      lg.addColorStop(0.52, "#D4860C");
      lg.addColorStop(1, "#9A5206");
    }
  }

  trace();
  ctx.fillStyle = lg;
  ctx.fill();

  // 3. Brilho especular sedoso ao longo da espinha da mecha + sombra suave interna (clip)
  ctx.save();
  trace();
  ctx.clip();

  const [ru0, rv0, ru1, rv1, ru2, rv2] = spec.ridge;
  ctx.lineCap = "round";
  ctx.strokeStyle = isKiCharging ? "rgba(255, 255, 255, 0.56)" : "rgba(255, 253, 226, 0.42)";
  ctx.lineWidth = Math.max(1.8, w * 0.044);
  ctx.beginPath();
  ctx.moveTo(ox + ru0 * w, oy + rv0 * h);
  ctx.quadraticCurveTo(ox + ru1 * w, oy + rv1 * h, ox + ru2 * w, oy + rv2 * h);
  ctx.stroke();

  ctx.strokeStyle = isKiCharging ? "rgba(255, 255, 255, 0.5)" : "rgba(255, 255, 245, 0.34)";
  ctx.lineWidth = Math.max(0.9, w * 0.017);
  ctx.beginPath();
  ctx.moveTo(ox + ru0 * w, oy + rv0 * h);
  ctx.quadraticCurveTo(ox + ru1 * w, oy + rv1 * h, ox + ru2 * w, oy + rv2 * h);
  ctx.stroke();

  // Profundidade suave na borda sombreada inferior-esquerda (volume soft-clay sem contorno escuro!)
  ctx.translate(w * 0.013, -h * 0.011);
  trace();
  ctx.strokeStyle = isKiCharging ? "rgba(180, 108, 6, 0.16)" : "rgba(138, 72, 6, 0.2)";
  ctx.lineWidth = Math.max(1.2, w * 0.022);
  ctx.stroke();

  ctx.restore();
}

export interface Mascot25DFrameState {
  timeSec: number;
  state: MascotState;
  meta: MascotStateMeta;
  appearance: MascotAppearance;
  yaw: number; // -0.45..+0.45 rad (horizontal head turn)
  pitch: number; // -0.32..+0.32 rad (vertical head tilt)
  isBlinking: boolean;
  isPetted: boolean;
  petElapsedSec: number;
  isKiCharging: boolean;
  kiElapsedSec: number;
  funAnimation: MascotFunAnimation;
  funElapsedSec: number;
  expressionOverride?: "happy" | "open" | "closed";
  handsOverride?: boolean;
  wavingHandStyle?: "circle" | "pill";
  badgeBubble?: boolean;
  badgeVariant?: "dots" | "alert";
  glowIntensity?: "normal" | "intense";
  musicVibing?: boolean;
  /** Exibe o headset do Spotify mesmo quando a música estiver pausada */
  showHeadset?: boolean;
  /** Exibe a bandana esportiva de exercício na testa da Sexta-Feira (aba Treinos) */
  workoutHeadband?: boolean;
}

const SUPERELLIPSE_N = 2.7;
const SUPERELLIPSE_SEGMENTS = 72;

// Precomputa os cossenos/senos da superelipse |x/rx|^2.7 + |y/ry|^2.7 = 1
const SUPERELLIPSE_UNIT_POINTS: ReadonlyArray<{ x: number; y: number }> = Array.from(
  { length: SUPERELLIPSE_SEGMENTS },
  (_, idx) => {
    const theta = (idx / SUPERELLIPSE_SEGMENTS) * Math.PI * 2;
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    const exp = 2 / SUPERELLIPSE_N;
    return {
      x: Math.sign(c) * Math.pow(Math.abs(c), exp),
      y: Math.sign(s) * Math.pow(Math.abs(s), exp),
    };
  }
);

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 139,
      parseInt(clean[1] + clean[1], 16) || 92,
      parseInt(clean[2] + clean[2], 16) || 246,
    ];
  }
  if (clean.length === 6) {
    return [
      parseInt(clean.slice(0, 2), 16) || 139,
      parseInt(clean.slice(2, 4), 16) || 92,
      parseInt(clean.slice(4, 6), 16) || 246,
    ];
  }
  return [139, 92, 246];
}

function rgba(rgb: [number, number, number], alpha: number): string {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${clamp(alpha, 0, 1).toFixed(3)})`;
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  const k = clamp(t, 0, 1);
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

/** Constrói o path da superelipse |x/rx|^2.7 + |y/ry|^2.7 = 1 */
function traceSuperellipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number
) {
  ctx.beginPath();
  for (let i = 0; i < SUPERELLIPSE_UNIT_POINTS.length; i++) {
    const pt = SUPERELLIPSE_UNIT_POINTS[i];
    const px = cx + pt.x * rx;
    const py = cy + pt.y * ry;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/** Projeção esférica 3D (fórmula da referência: eyes on a sphere) */
function projectOnSphere(
  baseYaw: number,
  basePitch: number,
  headYaw: number,
  headPitch: number,
  rx: number,
  ry: number,
  depth = 1.0
) {
  const yw = clamp(baseYaw + headYaw, -1.15, 1.15);
  const pt = clamp(basePitch + headPitch, -0.95, 0.95);
  return {
    x: rx * Math.sin(yw) * Math.cos(pt) * depth,
    y: ry * Math.sin(pt) * depth,
    scaleX: Math.max(0.28, Math.cos(yw)),
    scaleY: Math.max(0.45, Math.cos(pt)),
    visible: Math.cos(yw) > 0.08,
  };
}

function drawStar5(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  innerR: number,
  rotation: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, r * 0.78);
  ctx.bezierCurveTo(-r * 1.1, r * 0.08, -r * 1.05, -r * 0.95, 0, -r * 0.32);
  ctx.bezierCurveTo(r * 1.05, -r * 0.95, r * 1.1, r * 0.08, 0, r * 0.78);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Aura dourada flamejante de Ki Super Saiyajin (camada traseira) */
function drawKiAuraBack(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  R: number,
  t: number
) {
  ctx.save();

  // Halo radiante de fundo
  const glowR = R * (2.25 + Math.sin(t * 22) * 0.14);
  const halo = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, glowR);
  halo.addColorStop(0, "rgba(254, 249, 195, 0.72)");
  halo.addColorStop(0.42, "rgba(250, 204, 21, 0.45)");
  halo.addColorStop(0.75, "rgba(245, 158, 11, 0.16)");
  halo.addColorStop(1, "rgba(245, 158, 11, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
  ctx.fill();

  // Onda de choque dourada na base
  const ringPhase = (t * 2.1) % 1;
  ctx.strokeStyle = `rgba(254, 240, 138, ${(1 - ringPhase) * 0.8})`;
  ctx.lineWidth = Math.max(1.5, R * 0.065);
  ctx.beginPath();
  ctx.ellipse(
    cx,
    cy + R * 1.05,
    R * (0.9 + ringPhase * 0.95),
    R * (0.2 + ringPhase * 0.16),
    0,
    0,
    Math.PI * 2
  );
  ctx.stroke();

  // Línguas de chama dourada verticais estilo Dragon Ball
  ctx.globalCompositeOperation = "lighter";
  const spikes = 13;
  for (let layer = 0; layer < 2; layer++) {
    const scale = layer === 0 ? 1.0 : 0.78;
    const baseY = cy + R * 1.05;
    const flameGrad = ctx.createLinearGradient(cx, baseY, cx, cy - R * 2.05 * scale);
    if (layer === 0) {
      flameGrad.addColorStop(0, "rgba(245, 158, 11, 0.78)");
      flameGrad.addColorStop(0.45, "rgba(250, 204, 21, 0.72)");
      flameGrad.addColorStop(0.82, "rgba(254, 240, 138, 0.42)");
      flameGrad.addColorStop(1, "rgba(255, 251, 235, 0)");
    } else {
      flameGrad.addColorStop(0, "rgba(254, 240, 138, 0.82)");
      flameGrad.addColorStop(0.6, "rgba(255, 251, 235, 0.62)");
      flameGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
    }

    ctx.fillStyle = flameGrad;
    ctx.beginPath();
    ctx.moveTo(cx - R * 1.25 * scale, baseY);

    for (let i = 0; i <= spikes; i++) {
      const frac = i / spikes;
      const angle = Math.PI + frac * Math.PI; // -180deg -> 0deg (topo)
      const flutter = Math.sin(t * (18 + layer * 7) + i * 2.3) * 0.16;
      const isPeak = i % 2 === 1;
      const radX = R * (isPeak ? 1.62 + flutter : 1.18) * scale;
      const radY = R * (isPeak ? 1.98 + flutter * 1.4 : 1.18) * scale;
      const px = cx + Math.cos(angle) * radX;
      const py = cy + R * 0.12 + Math.sin(angle) * radY;
      ctx.lineTo(px, py);
    }

    ctx.lineTo(cx + R * 1.25 * scale, baseY);
    ctx.closePath();
    ctx.fill();
  }

  // Linhas de velocidade vertical subindo
  for (let i = 0; i < 8; i++) {
    const lane = (i / 7) * 2 - 1;
    const progress = (t * 2.6 + i * 0.31) % 1;
    const sx = cx + lane * R * 1.38;
    const syBottom = cy + R * (1.2 - progress * 2.4);
    const len = R * (0.55 + (i % 3) * 0.18);
    ctx.strokeStyle = `rgba(254, 249, 195, ${Math.sin(progress * Math.PI) * 0.85})`;
    ctx.lineWidth = Math.max(1.2, R * 0.045);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(sx, syBottom);
    ctx.lineTo(sx, syBottom - len);
    ctx.stroke();
  }

  ctx.restore();
}

/** Raios elétricos e faíscas frontais do Ki */
function drawKiAuraFront(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  R: number,
  t: number
) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  // Raios elétricos dourados/ciano piscando em volta
  const bolts = [
    { side: -1, yOff: 0.12, phase: 0.1 },
    { side: 1, yOff: -0.05, phase: 0.55 },
    { side: -0.72, yOff: -0.95, phase: 0.3 },
    { side: 0.78, yOff: -0.88, phase: 0.78 },
  ];

  bolts.forEach((bolt, idx) => {
    const flash = Math.sin(t * 24 + bolt.phase * Math.PI * 2);
    if (flash < 0.25) return;
    const bx = cx + bolt.side * R * 1.18;
    const by = cy + bolt.yOff * R;
    ctx.strokeStyle = idx % 2 === 0 ? "rgba(254, 240, 138, 0.92)" : "rgba(125, 211, 252, 0.85)";
    ctx.lineWidth = Math.max(1.2, R * 0.048);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(bx, by + R * 0.35);
    ctx.lineTo(bx + bolt.side * R * 0.18, by + R * 0.08);
    ctx.lineTo(bx - bolt.side * R * 0.08, by - R * 0.06);
    ctx.lineTo(bx + bolt.side * R * 0.14, by - R * 0.36);
    ctx.stroke();
  });

  // Orbes brilhantes subindo
  for (let i = 0; i < 6; i++) {
    const p = (t * 1.7 + i * 0.19) % 1;
    const ox = cx + Math.sin(i * 2.1 + t * 4) * R * 1.1;
    const oy = cy + R * (0.95 - p * 2.35);
    const alpha = Math.sin(p * Math.PI);
    ctx.fillStyle = `rgba(254, 249, 195, ${alpha * 0.92})`;
    ctx.beginPath();
    ctx.arc(ox, oy, Math.max(1.2, R * 0.055 * (1 - p * 0.45)), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/** Corpo 2.5D volumétrico (superelipse clay branco ou abóbora esculpida 3D) */
function drawBody25D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  R: number,
  state: MascotState,
  meta: MascotStateMeta,
  appearance: MascotAppearance,
  isKiCharging: boolean,
  isPetted: boolean,
  funAnimation: MascotFunAnimation,
  yaw: number,
  pitch: number,
  workoutHeadband = false
) {
  const isPumpkin = appearance.costume === "pumpkin";
  const stateRgb = hexToRgbTuple(meta.hex);

  ctx.save();

  if (isPumpkin) {
    // Cabinho verde 3D atrás/topo (quando não há chapéu cobrindo tudo)
    if (appearance.head === "none" || appearance.head === "bow") {
      const stemX = cx - yaw * R * 0.25;
      const stemY = cy - ry * 0.92;
      // Sombra na cavidade do topo
      ctx.fillStyle = "rgba(124, 45, 18, 0.55)";
      ctx.beginPath();
      ctx.ellipse(stemX, stemY + R * 0.08, R * 0.22, R * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();

      const stemGrad = ctx.createLinearGradient(
        stemX - R * 0.12,
        stemY - R * 0.34,
        stemX + R * 0.18,
        stemY + R * 0.1
      );
      stemGrad.addColorStop(0, "#86EFAC");
      stemGrad.addColorStop(0.45, "#22C55E");
      stemGrad.addColorStop(1, "#14532D");
      ctx.fillStyle = stemGrad;
      ctx.beginPath();
      ctx.moveTo(stemX - R * 0.1, stemY + R * 0.07);
      ctx.quadraticCurveTo(stemX - R * 0.12, stemY - R * 0.22, stemX + R * 0.05, stemY - R * 0.32);
      ctx.quadraticCurveTo(stemX + R * 0.18, stemY - R * 0.35, stemX + R * 0.15, stemY - R * 0.21);
      ctx.quadraticCurveTo(stemX + R * 0.06, stemY - R * 0.15, stemX + R * 0.09, stemY + R * 0.07);
      ctx.closePath();
      ctx.fill();
    }

    // Silhueta da superelipse de abóbora + clip para gomos 3D
    traceSuperellipse(ctx, cx, cy, rx, ry);
    const bodyGrad = ctx.createRadialGradient(
      cx + rx * 0.28,
      cy - ry * 0.42,
      R * 0.12,
      cx - rx * 0.08,
      cy + ry * 0.15,
      R * 1.55
    );
    bodyGrad.addColorStop(0, "#FFC66D");
    bodyGrad.addColorStop(0.35, "#FB923C");
    bodyGrad.addColorStop(0.75, "#EA580C");
    bodyGrad.addColorStop(1, "#9A3412");
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    ctx.save();
    ctx.clip();

    // Gomos volumétricos 3D (sombras suaves entre os lóbulos + brilho em cada lóbulo)
    const lobeShift = yaw * rx * 0.35;
    const creases = [-0.52, -0.18, 0.18, 0.52];
    for (const crease of creases) {
      const gx = cx + crease * rx + lobeShift * (1 - Math.abs(crease) * 0.5);
      ctx.strokeStyle = "rgba(124, 45, 18, 0.24)";
      ctx.lineWidth = Math.max(1.5, R * 0.09);
      ctx.beginPath();
      ctx.moveTo(gx * 0.92 + cx * 0.08, cy - ry * 1.05);
      ctx.quadraticCurveTo(gx + crease * rx * 0.18, cy, gx * 0.92 + cx * 0.08, cy + ry * 1.05);
      ctx.stroke();

      // Micro-realce ao lado direito de cada sulco
      ctx.strokeStyle = "rgba(255, 237, 213, 0.22)";
      ctx.lineWidth = Math.max(1, R * 0.045);
      ctx.beginPath();
      ctx.moveTo(gx + R * 0.055, cy - ry * 0.95);
      ctx.quadraticCurveTo(
        gx + crease * rx * 0.18 + R * 0.06,
        cy,
        gx + R * 0.055,
        cy + ry * 0.95
      );
      ctx.stroke();
    }

    // Sombra inferior volumétrica
    const aoBottom = ctx.createLinearGradient(cx, cy + ry * 0.25, cx, cy + ry * 1.05);
    aoBottom.addColorStop(0, "rgba(124, 45, 18, 0)");
    aoBottom.addColorStop(1, "rgba(67, 20, 7, 0.42)");
    ctx.fillStyle = aoBottom;
    ctx.fillRect(cx - rx * 1.2, cy, rx * 2.4, ry * 1.2);

    // Specular no topo direito (fórmula da referência: 0.34 rx, -0.46 ry, r 0.42 R)
    const specX = cx + 0.34 * rx - yaw * R * 0.18;
    const specY = cy - 0.46 * ry - pitch * R * 0.12;
    const specGrad = ctx.createRadialGradient(specX, specY, 0, specX, specY, 0.46 * R);
    specGrad.addColorStop(0, "rgba(255, 247, 237, 0.62)");
    specGrad.addColorStop(0.55, "rgba(255, 237, 213, 0.2)");
    specGrad.addColorStop(1, "rgba(255, 237, 213, 0)");
    ctx.fillStyle = specGrad;
    ctx.beginPath();
    ctx.arc(specX, specY, 0.46 * R, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  } else {
    // Corpo branco-marshmallow clay 2.5D com leve tint do estado (como na imagem 1!)
    const tintStrength =
      isKiCharging
        ? 0.26
        : funAnimation === "dizzy" || funAnimation === "love"
          ? 0.16
          : state === "idle" || state === "focus"
            ? 0.05
            : 0.24;
    const activeTintRgb: [number, number, number] = isKiCharging
      ? [250, 204, 21]
      : funAnimation === "dizzy"
        ? [244, 114, 182]
        : stateRgb;

    const topCol = mixRgb([255, 255, 255], activeTintRgb, tintStrength * 0.25);
    const midCol = mixRgb([238, 240, 246], activeTintRgb, tintStrength * 0.58);
    const shadowCol = mixRgb([184, 188, 206], activeTintRgb, tintStrength * 0.88);

    traceSuperellipse(ctx, cx, cy, rx, ry);
    const bodyGrad = ctx.createRadialGradient(
      cx + 0.32 * rx - yaw * R * 0.22,
      cy - 0.44 * ry - pitch * R * 0.16,
      R * 0.08,
      cx - 0.12 * rx,
      cy + 0.18 * ry,
      R * 1.55
    );
    bodyGrad.addColorStop(0, rgba(topCol, 1));
    bodyGrad.addColorStop(0.54, rgba(midCol, 1));
    bodyGrad.addColorStop(1, rgba(shadowCol, 1));
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    ctx.save();
    ctx.clip();

    // Sombra de curvatura profunda na borda inferior-esquerda (efeito 3D clay!)
    const coreShadow = ctx.createRadialGradient(
      cx - 0.18 * rx,
      cy + 0.85 * ry,
      R * 0.1,
      cx,
      cy + 0.45 * ry,
      R * 1.35
    );
    coreShadow.addColorStop(0, rgba(mixRgb([76, 78, 102], activeTintRgb, 0.35), 0.38));
    coreShadow.addColorStop(0.55, rgba(mixRgb([110, 112, 138], activeTintRgb, 0.25), 0.12));
    coreShadow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = coreShadow;
    ctx.fillRect(cx - rx * 1.2, cy - ry * 1.2, rx * 2.4, ry * 2.4);

    // Luz de rebote (rim bounce) suave na borda inferior
    const rimBounce = ctx.createRadialGradient(
      cx,
      cy + ry * 0.92,
      R * 0.05,
      cx,
      cy + ry * 0.85,
      R * 0.95
    );
    rimBounce.addColorStop(
      0,
      rgba(isKiCharging ? [254, 240, 138] : activeTintRgb, isKiCharging ? 0.55 : isPetted ? 0.4 : 0.28)
    );
    rimBounce.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = rimBounce;
    ctx.fillRect(cx - rx * 1.2, cy, rx * 2.4, ry * 1.2);

    // Specular principal exato da imagem 2: (.34 rx, -.46 ry) · r .42 R
    const specX = cx + 0.34 * rx - yaw * R * 0.2;
    const specY = cy - 0.46 * ry - pitch * R * 0.14;
    const specR = 0.44 * R;
    const specGrad = ctx.createRadialGradient(specX, specY, 0, specX, specY, specR);
    specGrad.addColorStop(0, "rgba(255, 255, 255, 0.88)");
    specGrad.addColorStop(0.5, "rgba(255, 255, 255, 0.32)");
    specGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = specGrad;
    ctx.beginPath();
    ctx.arc(specX, specY, specR, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // Sombra de contato projetada pelos acessórios diretamente sobre a superfície 3D do corpo!
  ctx.save();
  traceSuperellipse(ctx, cx, cy, rx, ry);
  ctx.clip();

  if (appearance.head === "party-hat") {
    // Sombra de contato justa logo abaixo da base do cone no topo da cabeça
    ctx.fillStyle = "rgba(24, 14, 38, 0.28)";
    ctx.beginPath();
    ctx.ellipse(
      cx,
      cy - ry * 0.84,
      rx * 0.46,
      R * 0.15,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  } else if (appearance.head !== "none" && appearance.head !== "bow") {
    const shadowY =
      appearance.head === "crown"
        ? cy - ry * 0.24
        : appearance.head === "beanie" || appearance.head === "santa-hat"
          ? cy - ry * 0.32
          : appearance.head === "witch-hat"
            ? cy - ry * 0.42
            : appearance.head === "super-saiyan"
              ? cy - ry * 0.42
              : cy - ry * 0.52;
    const headShadow = ctx.createLinearGradient(cx, shadowY - R * 0.12, cx, shadowY + R * 0.28);
    headShadow.addColorStop(0, "rgba(18, 16, 32, 0.34)");
    headShadow.addColorStop(0.55, "rgba(18, 16, 32, 0.14)");
    headShadow.addColorStop(1, "rgba(18, 16, 32, 0)");
    ctx.fillStyle = headShadow;
    ctx.beginPath();
    ctx.ellipse(
      cx,
      shadowY + R * 0.08,
      rx * 1.04,
      R * 0.28,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  } else if (appearance.head === "bow") {
    ctx.fillStyle = "rgba(20, 16, 34, 0.18)";
    ctx.beginPath();
    ctx.ellipse(
      cx + rx * 0.38 + yaw * R * 0.22,
      cy - ry * 0.58 + pitch * R * 0.12,
      R * 0.28,
      R * 0.11,
      0.24,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  if (workoutHeadband) {
    const bandShadowY = cy - ry * 0.25 + clamp(pitch, -0.2, 0.2) * R * 0.22;
    const bandShadow = ctx.createLinearGradient(cx, bandShadowY - R * 0.08, cx, bandShadowY + R * 0.22);
    bandShadow.addColorStop(0, "rgba(24, 10, 18, 0.26)");
    bandShadow.addColorStop(0.55, "rgba(24, 10, 18, 0.1)");
    bandShadow.addColorStop(1, "rgba(24, 10, 18, 0)");
    ctx.fillStyle = bandShadow;
    ctx.beginPath();
    ctx.ellipse(cx, bandShadowY + R * 0.08, rx * 1.04, R * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (appearance.neck === "scarf") {
    const scarfShadow = ctx.createLinearGradient(cx, cy + ry * 0.45, cx, cy + ry * 0.95);
    scarfShadow.addColorStop(0, "rgba(24, 12, 18, 0)");
    scarfShadow.addColorStop(0.5, "rgba(24, 12, 18, 0.26)");
    scarfShadow.addColorStop(1, "rgba(24, 12, 18, 0.38)");
    ctx.fillStyle = scarfShadow;
    ctx.fillRect(cx - rx * 1.1, cy + ry * 0.45, rx * 2.2, ry * 0.6);
  }

  ctx.restore();
  ctx.restore();
}

/** Mãozinhas 2.5D macias estilo clay (visíveis em ações ativas / aceno) */
function drawHands25D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  R: number,
  state: MascotState,
  wavingHandStyle: "circle" | "pill",
  funAnimation: MascotFunAnimation,
  t: number
) {
  const drawClayOrb = (x: number, y: number, rad: number) => {
    const g = ctx.createRadialGradient(
      x + rad * 0.3,
      y - rad * 0.35,
      rad * 0.1,
      x,
      y,
      rad * 1.15
    );
    g.addColorStop(0, "#FFFFFF");
    g.addColorStop(0.65, "#ECECF4");
    g.addColorStop(1, "#C5C6D8");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  };

  const handR = R * 0.24;
  const isGreeting = state === "waving" || funAnimation === "greeting";
  const isTyping = state === "typing";
  const isCelebrating = state === "celebrating";

  // Mão esquerda
  let lx = cx - rx * 1.12;
  let ly = cy + ry * 0.38;
  if (isTyping) {
    ly += Math.sin(t * 22) * R * 0.16;
    lx += R * 0.1;
  } else if (isCelebrating) {
    ly -= R * 0.45 + Math.sin(t * 9) * R * 0.14;
  } else if (isGreeting) {
    ly += Math.sin(t * 6) * R * 0.08;
  } else {
    ly += Math.sin(t * 3.5) * R * 0.06;
  }
  drawClayOrb(lx, ly, handR);

  // Mão direita
  let rxPos = cx + rx * 1.12;
  let ryPos = isGreeting ? cy - ry * 0.28 : cy + ry * 0.34;
  if (isGreeting) {
    const wave = Math.sin(t * 10);
    rxPos += wave * R * 0.12;
    ryPos -= Math.abs(wave) * R * 0.14;
    if (wavingHandStyle === "pill") {
      ctx.save();
      ctx.translate(rxPos, ryPos);
      ctx.rotate(-0.55 + wave * 0.32);
      const pg = ctx.createRadialGradient(0, -handR * 0.3, handR * 0.1, 0, 0, handR * 1.4);
      pg.addColorStop(0, "#FFFFFF");
      pg.addColorStop(0.7, "#E9E9F3");
      pg.addColorStop(1, "#C2C3D6");
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.roundRect(-handR * 1.15, -handR * 0.65, handR * 2.3, handR * 1.3, handR * 0.65);
      ctx.fill();
      ctx.restore();
      return;
    }
  } else if (isTyping) {
    ryPos += Math.sin(t * 22 + Math.PI) * R * 0.16;
    rxPos -= R * 0.1;
  } else if (isCelebrating) {
    ryPos -= R * 0.52 + Math.sin(t * 9 + 0.7) * R * 0.14;
  } else if (state === "thinking") {
    rxPos -= R * 0.32;
    ryPos -= R * 0.16 + Math.sin(t * 3.5) * R * 0.05;
  } else {
    ryPos += Math.sin(t * 3.5 + 1.2) * R * 0.06;
  }

  drawClayOrb(rxPos, ryPos, handR);
}

/** Rosto 2.5D projetado sobre a esfera (olhos, bochechas e óculos) */
function drawFace25D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  R: number,
  frame: Mascot25DFrameState
) {
  const {
    yaw,
    pitch,
    state,
    meta,
    appearance,
    isBlinking,
    isPetted,
    isKiCharging,
    funAnimation,
    expressionOverride,
  } = frame;

  // Coordenadas esféricas exatas da referência (yaw ±0.37, pitch ligeiramente abaixo do equador)
  const basePitch = 0.15;
  const leftEye = projectOnSphere(-0.37, basePitch, yaw, pitch, rx, ry, 0.96);
  const rightEye = projectOnSphere(0.37, basePitch, yaw, pitch, rx, ry, 0.96);
  const leftCheek = projectOnSphere(-0.58, 0.32, yaw, pitch, rx, ry, 0.94);
  const rightCheek = projectOnSphere(0.58, 0.32, yaw, pitch, rx, ry, 0.94);

  // Bochechas volumétricas (blush ≥ tint × .5)
  const cheekAlpha =
    isPetted || funAnimation === "love"
      ? 0.52
      : funAnimation === "proud"
        ? 0.44
        : funAnimation === "dizzy"
          ? 0.4
          : 0.18;
  const cheekRgb: [number, number, number] =
    funAnimation === "proud"
      ? [250, 204, 21]
      : isPetted || funAnimation === "love" || funAnimation === "dizzy"
        ? [244, 114, 182]
        : hexToRgbTuple(meta.hex);

  for (const ch of [leftCheek, rightCheek]) {
    if (!ch.visible) continue;
    const bx = cx + ch.x;
    const by = cy + ch.y;
    const br = R * (isPetted || funAnimation === "love" ? 0.25 : 0.2);
    const cg = ctx.createRadialGradient(bx, by, 0, bx, by, br);
    cg.addColorStop(0, rgba(cheekRgb, cheekAlpha));
    cg.addColorStop(1, rgba(cheekRgb, 0));
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(bx, by, br * ch.scaleX, br * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const showHappyEyes = isKiCharging
    ? false
    : isPetted
      ? true
      : funAnimation === "dancing" ||
          funAnimation === "proud" ||
          funAnimation === "greeting"
        ? true
        : expressionOverride
          ? expressionOverride === "happy"
          : state === "waving" || state === "celebrating";

  const showClosedEyes = isKiCharging
    ? false
    : isPetted
      ? false
      : funAnimation === "yawn"
        ? true
        : expressionOverride
          ? expressionOverride === "closed"
          : state === "focus" || isBlinking;

  const drawSingleEye = (
    proj: ReturnType<typeof projectOnSphere>,
    isRight: boolean
  ) => {
    if (!proj.visible) return;
    const ex = cx + proj.x;
    const ey = cy + proj.y;
    const eyeR = R * 0.145;

    ctx.save();
    ctx.translate(ex, ey);
    ctx.scale(proj.scaleX, proj.scaleY);

    if (isKiCharging) {
      // Olhos determinados verde-esmeralda Super Saiyajin + sobrancelha dourada
      ctx.fillStyle = "#111827";
      ctx.beginPath();
      ctx.ellipse(0, 0, eyeR * 0.96, eyeR * 1.12, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#14B8A6";
      ctx.beginPath();
      ctx.ellipse(0, 0, eyeR * 0.72, eyeR * 0.88, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#CCFBF1";
      ctx.beginPath();
      ctx.arc(-eyeR * 0.24, -eyeR * 0.34, eyeR * 0.34, 0, Math.PI * 2);
      ctx.fill();

      // Sobrancelha dourada angular
      ctx.strokeStyle = "#CA8A04";
      ctx.lineWidth = Math.max(1.8, R * 0.085);
      ctx.lineCap = "round";
      ctx.beginPath();
      if (isRight) {
        ctx.moveTo(eyeR * 1.35, -eyeR * 1.42);
        ctx.lineTo(-eyeR * 1.05, -eyeR * 0.82);
      } else {
        ctx.moveTo(-eyeR * 1.35, -eyeR * 1.42);
        ctx.lineTo(eyeR * 1.05, -eyeR * 0.82);
      }
      ctx.stroke();
    } else if (funAnimation === "love") {
      ctx.fillStyle = "#EC4899";
      drawHeart(ctx, 0, 0, eyeR * 1.35);
    } else if (funAnimation === "wink" && isRight) {
      ctx.strokeStyle = "#171422";
      ctx.lineWidth = Math.max(1.8, R * 0.11);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-eyeR * 1.1, eyeR * 0.2);
      ctx.quadraticCurveTo(0, -eyeR * 1.1, eyeR * 1.1, eyeR * 0.2);
      ctx.stroke();
    } else if (funAnimation === "dizzy") {
      // Espiral fofa inspirada na imagem 1 ("dizzy")
      ctx.strokeStyle = "#2A2238";
      ctx.lineWidth = Math.max(1.3, R * 0.068);
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let a = 0; a <= Math.PI * 4.2; a += 0.25) {
        const sr = (a / (Math.PI * 4.2)) * eyeR * 1.25;
        const sx = Math.cos(a) * sr;
        const sy = Math.sin(a) * sr;
        if (a === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    } else if (showHappyEyes) {
      ctx.strokeStyle = "#171422";
      ctx.lineWidth = Math.max(2, R * (isPetted ? 0.125 : 0.11));
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-eyeR * 1.2, eyeR * 0.25);
      ctx.quadraticCurveTo(0, -eyeR * (isPetted ? 1.35 : 1.1), eyeR * 1.2, eyeR * 0.25);
      ctx.stroke();
    } else if (showClosedEyes) {
      ctx.strokeStyle = "#171422";
      ctx.lineWidth = Math.max(1.7, R * 0.095);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-eyeR * 1.05, -eyeR * 0.05);
      ctx.quadraticCurveTo(0, eyeR * 0.72, eyeR * 1.05, -eyeR * 0.05);
      ctx.stroke();
    } else {
      const surpriseBoost = funAnimation === "surprised" ? 1.18 : 1;
      // Olho esférico glossy 2.5D
      const eg = ctx.createRadialGradient(
        -eyeR * 0.25,
        -eyeR * 0.35,
        eyeR * 0.1,
        0,
        0,
        eyeR * 1.2
      );
      eg.addColorStop(0, "#2A263A");
      eg.addColorStop(0.55, "#14111D");
      eg.addColorStop(1, "#0B0912");
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.ellipse(0, 0, eyeR * 0.92 * surpriseBoost, eyeR * 1.14 * surpriseBoost, 0, 0, Math.PI * 2);
      ctx.fill();

      // Brilho principal do olho
      ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
      ctx.beginPath();
      ctx.arc(-eyeR * 0.28, -eyeR * 0.38, eyeR * 0.31 * surpriseBoost, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  };

  drawSingleEye(leftEye, false);
  drawSingleEye(rightEye, true);

  // Óculos 2.5D projetados sobre a esfera do rosto
  if (appearance.eyes !== "none") {
    drawGlasses25D(ctx, cx, cy, rx, ry, R, leftEye, rightEye, appearance.eyes, yaw, pitch);
  }
}

/** Óculos escuros e redondos 2.5D com sombra suave nas bochechas e curvatura esférica */
function drawGlasses25D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  _ry: number,
  R: number,
  leftEye: ReturnType<typeof projectOnSphere>,
  rightEye: ReturnType<typeof projectOnSphere>,
  type: "sunglasses" | "glasses",
  yaw: number,
  _pitch: number
) {
  const lx = cx + leftEye.x;
  const ly = cy + leftEye.y;
  const rxPos = cx + rightEye.x;
  const ryPos = cy + rightEye.y;
  const midX = (lx + rxPos) * 0.5;
  const midY = (ly + ryPos) * 0.5;

  const leftTempleX = cx - rx * 0.98;
  const rightTempleX = cx + rx * 0.98;

  ctx.save();

  if (type === "sunglasses") {
    const lensW = R * 0.56;
    const lensH = R * 0.4;
    const cornerR = R * 0.16;

    // Sombra projetada suavemente nas bochechas
    ctx.fillStyle = "rgba(12, 10, 22, 0.22)";
    for (const [ex, ey, sx] of [
      [lx, ly, leftEye.scaleX],
      [rxPos, ryPos, rightEye.scaleX],
    ] as const) {
      ctx.save();
      ctx.translate(ex, ey + R * 0.09);
      ctx.scale(sx, 1);
      ctx.beginPath();
      ctx.roundRect(-lensW / 2, -lensH / 2, lensW, lensH, cornerR);
      ctx.fill();
      ctx.restore();
    }

    // Hastes laterais e ponte 3D
    ctx.strokeStyle = "#1E1E26";
    ctx.lineWidth = Math.max(1.8, R * 0.072);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(leftTempleX, ly - R * 0.04);
    ctx.lineTo(lx - lensW * 0.42 * leftEye.scaleX, ly - R * 0.02);
    ctx.moveTo(rightTempleX, ryPos - R * 0.04);
    ctx.lineTo(rxPos + lensW * 0.42 * rightEye.scaleX, ryPos - R * 0.02);
    ctx.moveTo(lx + lensW * 0.44 * leftEye.scaleX, ly - R * 0.04);
    ctx.quadraticCurveTo(midX, midY - R * 0.12, rxPos - lensW * 0.44 * rightEye.scaleX, ryPos - R * 0.04);
    ctx.stroke();

    // Lentes escuras com acabamento 3D espelhado
    for (const [ex, ey, sx] of [
      [lx, ly, leftEye.scaleX],
      [rxPos, ryPos, rightEye.scaleX],
    ] as const) {
      ctx.save();
      ctx.translate(ex, ey);
      ctx.scale(sx, 1);

      const lg = ctx.createLinearGradient(-lensW * 0.4, -lensH * 0.5, lensW * 0.4, lensH * 0.5);
      lg.addColorStop(0, "#383846");
      lg.addColorStop(0.28, "#16161D");
      lg.addColorStop(1, "#08080C");
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.roundRect(-lensW / 2, -lensH / 2, lensW, lensH, cornerR);
      ctx.fill();

      // Reflexo diagonal suave
      ctx.save();
      ctx.clip();
      ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
      ctx.beginPath();
      ctx.moveTo(-lensW * 0.35, lensH * 0.6);
      ctx.lineTo(lensW * 0.06, -lensH * 0.6);
      ctx.lineTo(lensW * 0.24, -lensH * 0.6);
      ctx.lineTo(-lensW * 0.17, lensH * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Borda superior especular muito sutil (bevel)
      ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
      ctx.lineWidth = Math.max(0.8, R * 0.028);
      ctx.beginPath();
      ctx.roundRect(-lensW / 2, -lensH / 2, lensW, lensH, cornerR);
      ctx.stroke();

      ctx.restore();
    }
  } else {
    // Óculos redondos dourados 2.5D (como na imagem 1!)
    const rimR = R * 0.27;
    const strokeW = Math.max(1.6, R * 0.062);

    // Sombra suave na face
    ctx.strokeStyle = "rgba(18, 12, 24, 0.16)";
    ctx.lineWidth = strokeW * 1.1;
    for (const [ex, ey, sx] of [
      [lx, ly + R * 0.06, leftEye.scaleX],
      [rxPos, ryPos + R * 0.06, rightEye.scaleX],
    ] as const) {
      ctx.beginPath();
      ctx.ellipse(ex, ey, rimR * sx, rimR, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Hastes e ponte
    const wireGrad = ctx.createLinearGradient(cx - rx, midY - rimR, cx + rx, midY + rimR);
    wireGrad.addColorStop(0, "#92400E");
    wireGrad.addColorStop(0.5, "#F59E0B");
    wireGrad.addColorStop(1, "#B45309");

    ctx.strokeStyle = wireGrad;
    ctx.lineWidth = strokeW;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(leftTempleX, ly - R * 0.03);
    ctx.lineTo(lx - rimR * leftEye.scaleX, ly - R * 0.01);
    ctx.moveTo(rightTempleX, ryPos - R * 0.03);
    ctx.lineTo(rxPos + rimR * rightEye.scaleX, ryPos - R * 0.01);
    ctx.moveTo(lx + rimR * leftEye.scaleX, ly - R * 0.02);
    ctx.quadraticCurveTo(
      midX + yaw * R * 0.04,
      midY - R * 0.11,
      rxPos - rimR * rightEye.scaleX,
      ryPos - R * 0.02
    );
    ctx.stroke();

    for (const [ex, ey, sx] of [
      [lx, ly, leftEye.scaleX],
      [rxPos, ryPos, rightEye.scaleX],
    ] as const) {
      // Vidro sutil
      ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
      ctx.beginPath();
      ctx.ellipse(ex, ey, rimR * sx, rimR, 0, 0, Math.PI * 2);
      ctx.fill();

      // Aro dourado
      ctx.strokeStyle = wireGrad;
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.ellipse(ex, ey, rimR * sx, rimR, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Brilho fino no vidro
      ctx.strokeStyle = "rgba(255, 255, 255, 0.52)";
      ctx.lineWidth = Math.max(0.9, R * 0.032);
      ctx.beginPath();
      ctx.arc(ex, ey, rimR * 0.72, -Math.PI * 0.8, -Math.PI * 0.45);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/** Cachecol 2.5D volumétrico abraçando a curvatura inferior do corpo */
function drawScarf25D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  R: number,
  yaw: number,
  t: number
) {
  ctx.save();
  const sway = Math.sin(t * 2.4) * 0.05;
  const tailX = cx - rx * 0.48 + yaw * R * 0.25;
  const tailY = cy + ry * 0.68;

  // Ponta pendente do cachecol com sombra volumétrica
  ctx.save();
  ctx.translate(tailX, tailY);
  ctx.rotate(0.08 + sway);
  const tailW = R * 0.32;
  const tailH = R * 0.56;
  const tg = ctx.createLinearGradient(-tailW / 2, 0, tailW / 2, tailH);
  tg.addColorStop(0, "#EF4444");
  tg.addColorStop(0.65, "#DC2626");
  tg.addColorStop(1, "#991B1B");
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.roundRect(-tailW / 2, 0, tailW, tailH, R * 0.08);
  ctx.fill();

  // Listras brancas na ponta
  ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
  ctx.fillRect(-tailW * 0.48, tailH * 0.26, tailW * 0.96, tailH * 0.14);
  ctx.fillRect(-tailW * 0.48, tailH * 0.62, tailW * 0.96, tailH * 0.13);
  ctx.restore();

  // Faixa principal curvada em 3D abraçando a base
  const bandGrad = ctx.createLinearGradient(cx - rx, cy + ry * 0.5, cx + rx, cy + ry * 0.95);
  bandGrad.addColorStop(0, "#991B1B");
  bandGrad.addColorStop(0.28, "#DC2626");
  bandGrad.addColorStop(0.62, "#F87171");
  bandGrad.addColorStop(0.88, "#DC2626");
  bandGrad.addColorStop(1, "#7F1D1D");

  const traceBand = () => {
    ctx.beginPath();
    ctx.moveTo(cx - rx * 0.95, cy + ry * 0.5);
    ctx.quadraticCurveTo(cx, cy + ry * 0.82, cx + rx * 0.95, cy + ry * 0.5);
    ctx.quadraticCurveTo(cx + rx * 0.97, cy + ry * 0.72, cx + rx * 0.85, cy + ry * 0.82);
    ctx.quadraticCurveTo(cx, cy + ry * 1.12, cx - rx * 0.85, cy + ry * 0.82);
    ctx.quadraticCurveTo(cx - rx * 0.97, cy + ry * 0.72, cx - rx * 0.95, cy + ry * 0.5);
    ctx.closePath();
  };

  traceBand();
  ctx.fillStyle = bandGrad;
  ctx.fill();

  // Listras brancas curvadas dentro do clip da faixa
  ctx.save();
  traceBand();
  ctx.clip();

  const stripeOffsets = [-0.52, -0.02, 0.48];
  for (const off of stripeOffsets) {
    const sx = cx + (off + yaw * 0.32) * rx;
    const sg = ctx.createLinearGradient(sx, cy + ry * 0.5, sx, cy + ry * 1.05);
    sg.addColorStop(0, "#FFFFFF");
    sg.addColorStop(0.7, "#F1F5F9");
    sg.addColorStop(1, "#CBD5E1");
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.roundRect(sx - R * 0.085, cy + ry * 0.45, R * 0.17, R * 0.65, R * 0.03);
    ctx.fill();
  }

  // Realce superior suave de tecido felpudo
  ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
  ctx.lineWidth = Math.max(1.2, R * 0.05);
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.9, cy + ry * 0.53);
  ctx.quadraticCurveTo(cx, cy + ry * 0.84, cx + rx * 0.9, cy + ry * 0.53);
  ctx.stroke();

  ctx.restore();

  // Nó 3D suave sobre a ponta
  const knotGrad = ctx.createRadialGradient(
    tailX + R * 0.05,
    tailY - R * 0.04,
    R * 0.02,
    tailX,
    tailY + R * 0.02,
    R * 0.22
  );
  knotGrad.addColorStop(0, "#F87171");
  knotGrad.addColorStop(0.55, "#DC2626");
  knotGrad.addColorStop(1, "#991B1B");
  ctx.fillStyle = knotGrad;
  ctx.beginPath();
  ctx.roundRect(tailX - R * 0.18, tailY - R * 0.1, R * 0.36, R * 0.24, R * 0.1);
  ctx.fill();

  ctx.restore();
}

/** Camada traseira de cabelo/coroa desenhada ATRÁS do corpo para profundidade 3D real */
function drawHeadAccessoryBack(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  R: number,
  head: MascotAppearance["head"],
  yaw: number,
  pitch: number,
  isKiCharging: boolean,
  t: number
) {
  if (head === "super-saiyan") {
    // Asas laterais traseiras 2.5D com leve contra-paralaxe para profundidade real atrás da cabeça!
    ctx.save();
    const lift = isKiCharging
      ? -R * (0.055 + Math.sin(t * 28) * 0.025)
      : Math.sin(t * 2.4) * -R * 0.012;
    const hairW = rx * 3.55;
    const hairH = hairW * SSJ_HAIR_ASPECT;
    const ox = cx - hairW * 0.485 - yaw * R * 0.12;
    const oy = cy - hairH * 0.8 + pitch * R * 0.05 + lift;

    if (isKiCharging) {
      const glowR = rx * 1.95;
      const g = ctx.createRadialGradient(cx, cy - ry * 1.1, R * 0.15, cx, cy - ry * 0.95, glowR);
      g.addColorStop(0, "rgba(255, 251, 235, 0.72)");
      g.addColorStop(0.5, "rgba(250, 204, 21, 0.34)");
      g.addColorStop(1, "rgba(250, 204, 21, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy - ry * 1.0, glowR, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const lock of SSJ_BACK_LOCKS) {
      drawSsjVolumetricLock(ctx, ox, oy, hairW, hairH, lock, isKiCharging);
    }
    ctx.restore();
    return;
  }

  if (head === "crown") {
    // Pontas traseiras da coroa aberta envolvendo a parte de trás da cabeça (igual à imagem 5!)
    ctx.save();
    const ox = cx;
    const oy = cy;
    const backGrad = ctx.createLinearGradient(ox - rx, oy - ry * 1.25, ox + rx, oy - ry * 0.2);
    backGrad.addColorStop(0, "#92400E");
    backGrad.addColorStop(0.5, "#CA8A04");
    backGrad.addColorStop(1, "#78350F");
    ctx.fillStyle = backGrad;
    ctx.beginPath();
    ctx.moveTo(ox - rx * 1.04, oy - ry * 0.32);
    ctx.lineTo(ox - rx * 0.92, oy - ry * 0.98);
    ctx.quadraticCurveTo(ox - rx * 0.62, oy - ry * 0.74, ox - rx * 0.36, oy - ry * 1.24);
    ctx.quadraticCurveTo(ox, oy - ry * 0.86, ox + rx * 0.36, oy - ry * 1.24);
    ctx.quadraticCurveTo(ox + rx * 0.62, oy - ry * 0.74, ox + rx * 0.92, oy - ry * 0.98);
    ctx.lineTo(ox + rx * 1.04, oy - ry * 0.32);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

/** Camada frontal volumétrica 2.5D de cada acessório de cabeça/cabelo (encaixe exato na superelipse!) */
function drawHeadAccessoryFront(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  R: number,
  head: MascotAppearance["head"],
  yaw: number,
  pitch: number,
  isKiCharging: boolean,
  t: number
) {
  if (head === "none") return;

  // Base ancorada no centro real da cabeça (cx = 0) para ZERO deslocamento lateral / zero falha de encaixe!
  const topParallaxX = yaw * R * 0.14;
  const topParallaxY = pitch * R * 0.08;

  ctx.save();

  switch (head) {
    case "beanie": {
      // Touca Azul abraçando exatamente a superelipse (impossível vazar cabeça branca nas laterais!)
      const brimY = cy - ry * 0.34 + topParallaxY * 0.35;

      // 1. Copa da touca recortada exatamente na silhueta da superelipse escalada (1.05x)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.2, cy - ry * 1.5);
      ctx.lineTo(cx + rx * 1.2, cy - ry * 1.5);
      ctx.lineTo(cx + rx * 1.2, brimY);
      ctx.quadraticCurveTo(cx, brimY + R * 0.18, cx - rx * 1.2, brimY);
      ctx.closePath();
      ctx.clip();

      traceSuperellipse(ctx, cx, cy - R * 0.03, rx * 1.045, ry * 1.06);
      const domeGrad = ctx.createRadialGradient(
        cx + rx * 0.32 - topParallaxX * 0.5,
        cy - ry * 0.85,
        R * 0.08,
        cx - rx * 0.14,
        cy - ry * 0.35,
        R * 1.3
      );
      domeGrad.addColorStop(0, "#93C5FD");
      domeGrad.addColorStop(0.38, "#3B82F6");
      domeGrad.addColorStop(0.78, "#1D4ED8");
      domeGrad.addColorStop(1, "#1E3A8A");
      ctx.fillStyle = domeGrad;
      ctx.fill();
      ctx.restore();

      // 2. Barra dobrada gordinha abraçando 100% da largura da cabeça (-rx*1.06 até +rx*1.06)
      const cuffGrad = ctx.createLinearGradient(cx - rx * 1.06, brimY, cx + rx * 1.06, brimY + R * 0.25);
      cuffGrad.addColorStop(0, "#1E3A8A");
      cuffGrad.addColorStop(0.32, "#2563EB");
      cuffGrad.addColorStop(0.66, "#60A5FA");
      cuffGrad.addColorStop(1, "#1D4ED8");
      ctx.fillStyle = cuffGrad;
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.05, brimY - R * 0.02);
      ctx.quadraticCurveTo(cx, brimY + R * 0.18, cx + rx * 1.05, brimY - R * 0.02);
      ctx.quadraticCurveTo(cx + rx * 1.08, brimY + R * 0.14, cx + rx * 1.01, brimY + R * 0.2);
      ctx.quadraticCurveTo(cx, brimY + R * 0.38, cx - rx * 1.01, brimY + R * 0.2);
      ctx.quadraticCurveTo(cx - rx * 1.08, brimY + R * 0.14, cx - rx * 1.05, brimY - R * 0.02);
      ctx.closePath();
      ctx.fill();

      // Realce sutil superior da barra
      ctx.strokeStyle = "rgba(219, 234, 254, 0.38)";
      ctx.lineWidth = Math.max(1, R * 0.042);
      ctx.beginPath();
      ctx.moveTo(cx - rx * 0.94, brimY + R * 0.02);
      ctx.quadraticCurveTo(cx, brimY + R * 0.2, cx + rx * 0.94, brimY + R * 0.02);
      ctx.stroke();

      // 3. Pompom branco fofo assentado no topo da copa
      const pomX = cx + topParallaxX * 0.4;
      const pomY = cy - ry * 1.08 + topParallaxY * 0.25;
      ctx.fillStyle = "rgba(30, 58, 138, 0.32)";
      ctx.beginPath();
      ctx.ellipse(pomX, pomY + R * 0.13, R * 0.21, R * 0.065, 0, 0, Math.PI * 2);
      ctx.fill();

      const pomGrad = ctx.createRadialGradient(
        pomX + R * 0.06,
        pomY - R * 0.07,
        R * 0.02,
        pomX,
        pomY,
        R * 0.22
      );
      pomGrad.addColorStop(0, "#FFFFFF");
      pomGrad.addColorStop(0.65, "#F1F5F9");
      pomGrad.addColorStop(1, "#CBD5E1");
      ctx.fillStyle = pomGrad;
      ctx.beginPath();
      ctx.arc(pomX, pomY, R * 0.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "santa-hat": {
      // Chapéu de Natal 2.5D encaixando perfeitamente em toda a largura da cabeça!
      const brimY = cy - ry * 0.35 + topParallaxY * 0.3;

      // Base vermelha que abraça os ombros da superelipse + cauda caindo à direita
      const redGrad = ctx.createRadialGradient(
        cx + rx * 0.16,
        brimY - R * 0.56,
        R * 0.08,
        cx - rx * 0.12,
        brimY - R * 0.08,
        R * 1.35
      );
      redGrad.addColorStop(0, "#FCA5A5");
      redGrad.addColorStop(0.28, "#EF4444");
      redGrad.addColorStop(0.75, "#DC2626");
      redGrad.addColorStop(1, "#991B1B");

      ctx.fillStyle = redGrad;
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.03, brimY + R * 0.06);
      ctx.bezierCurveTo(
        cx - rx * 0.96,
        brimY - R * 0.82,
        cx + rx * 0.55 + topParallaxX,
        brimY - R * 0.96,
        cx + rx * 1.0 + topParallaxX * 0.5,
        brimY - R * 0.24
      );
      ctx.quadraticCurveTo(
        cx + rx * 1.24 + topParallaxX * 0.5,
        brimY + R * 0.02,
        cx + rx * 1.18 + topParallaxX * 0.5,
        brimY + R * 0.18
      );
      ctx.quadraticCurveTo(
        cx + rx * 0.96,
        brimY + R * 0.1,
        cx + rx * 0.86,
        brimY + R * 0.04
      );
      ctx.quadraticCurveTo(cx, brimY + R * 0.18, cx - rx * 1.03, brimY + R * 0.06);
      ctx.closePath();
      ctx.fill();

      // Pompom branco 3D na ponta direita
      const pomX = cx + rx * 1.18 + topParallaxX * 0.5;
      const pomY = brimY + R * 0.18;
      const pomGrad = ctx.createRadialGradient(
        pomX + R * 0.05,
        pomY - R * 0.06,
        R * 0.02,
        pomX,
        pomY,
        R * 0.22
      );
      pomGrad.addColorStop(0, "#FFFFFF");
      pomGrad.addColorStop(0.65, "#F1F5F9");
      pomGrad.addColorStop(1, "#CBD5E1");
      ctx.fillStyle = pomGrad;
      ctx.beginPath();
      ctx.arc(pomX, pomY, R * 0.2, 0, Math.PI * 2);
      ctx.fill();

      // Borda fofa de pelúcia branca cobrindo 100% de -rx*1.02 até +rx*1.02
      const puffs = 8;
      for (let i = 0; i < puffs; i++) {
        const frac = i / (puffs - 1) - 0.5;
        const bx = cx + frac * rx * 2.02;
        const by = brimY + R * 0.05 + (1 - Math.abs(frac) * 2) * R * 0.11;
        const pr = R * (0.215 - Math.abs(frac) * 0.035);
        const pg = ctx.createRadialGradient(
          bx + pr * 0.28,
          by - pr * 0.35,
          pr * 0.1,
          bx,
          by,
          pr * 1.15
        );
        pg.addColorStop(0, "#FFFFFF");
        pg.addColorStop(0.68, "#F1F5F9");
        pg.addColorStop(1, "#CBD5E1");
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(bx, by, pr, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case "witch-hat": {
      // Chapéu de Bruxa 2.5D encaixado firme na superelipse (igual à touca azul, sem vazar cabeça acima da aba!)
      const brimY = cy - ry * 0.46 + topParallaxY * 0.25;

      // 1. Copa interna recortada exatamente na superelipse para cobrir 100% dos ombros superiores da cabeça
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - rx * 1.2, cy - ry * 1.5);
      ctx.lineTo(cx + rx * 1.2, cy - ry * 1.5);
      ctx.lineTo(cx + rx * 1.2, brimY + R * 0.06);
      ctx.quadraticCurveTo(cx, brimY + R * 0.22, cx - rx * 1.2, brimY + R * 0.06);
      ctx.closePath();
      ctx.clip();

      traceSuperellipse(ctx, cx, cy - R * 0.02, rx * 1.045, ry * 1.06);
      const capGrad = ctx.createLinearGradient(cx - rx, brimY - R * 0.5, cx + rx, brimY + R * 0.15);
      capGrad.addColorStop(0, "#4C1D95");
      capGrad.addColorStop(0.5, "#6D28D9");
      capGrad.addColorStop(1, "#3B0764");
      ctx.fillStyle = capGrad;
      ctx.fill();
      ctx.restore();

      // 2. Aba larga 3D abraçando a curvatura da testa
      const brimGrad = ctx.createRadialGradient(
        cx + rx * 0.34,
        brimY - R * 0.06,
        R * 0.1,
        cx,
        brimY + R * 0.08,
        rx * 1.52
      );
      brimGrad.addColorStop(0, "#A78BFA");
      brimGrad.addColorStop(0.45, "#6D28D9");
      brimGrad.addColorStop(0.85, "#4C1D95");
      brimGrad.addColorStop(1, "#2E1065");

      ctx.fillStyle = brimGrad;
      ctx.beginPath();
      ctx.ellipse(cx, brimY + R * 0.06, rx * 1.48, R * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();

      // Realce suave na borda frontal da aba
      ctx.strokeStyle = "rgba(221, 214, 254, 0.34)";
      ctx.lineWidth = Math.max(1, R * 0.035);
      ctx.beginPath();
      ctx.ellipse(cx, brimY + R * 0.06, rx * 1.44, R * 0.24, 0, 0.14, Math.PI - 0.14);
      ctx.stroke();

      // 3. Cone pontudo largo (±rx*0.92) abraçando toda a copa sem deixar fresta
      const coneGrad = ctx.createLinearGradient(
        cx - rx * 0.88,
        brimY - R * 0.9,
        cx + rx * 0.88,
        brimY + R * 0.12
      );
      coneGrad.addColorStop(0, "#4C1D95");
      coneGrad.addColorStop(0.45, "#7C3AED");
      coneGrad.addColorStop(0.78, "#A78BFA");
      coneGrad.addColorStop(1, "#5B21B6");

      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(cx - rx * 0.92, brimY + R * 0.04);
      ctx.bezierCurveTo(
        cx - rx * 0.72,
        brimY - R * 0.62,
        cx - rx * 0.2 + topParallaxX,
        brimY - R * 1.12,
        cx + rx * 0.24 + topParallaxX * 1.2,
        brimY - R * 1.18
      );
      ctx.bezierCurveTo(
        cx + rx * 0.42 + topParallaxX * 1.2,
        brimY - R * 1.2,
        cx + rx * 0.22 + topParallaxX,
        brimY - R * 0.84,
        cx + rx * 0.44 + topParallaxX * 0.6,
        brimY - R * 0.62
      );
      ctx.lineTo(cx + rx * 0.92, brimY + R * 0.04);
      ctx.quadraticCurveTo(cx, brimY + R * 0.22, cx - rx * 0.92, brimY + R * 0.04);
      ctx.closePath();
      ctx.fill();

      // 4. Faixa laranja 3D acompanhando toda a largura do cone
      const bandGrad = ctx.createLinearGradient(cx - rx * 0.86, brimY, cx + rx * 0.86, brimY);
      bandGrad.addColorStop(0, "#C2410C");
      bandGrad.addColorStop(0.5, "#FB923C");
      bandGrad.addColorStop(1, "#EA580C");
      ctx.fillStyle = bandGrad;
      ctx.beginPath();
      ctx.moveTo(cx - rx * 0.83, brimY - R * 0.14);
      ctx.quadraticCurveTo(cx, brimY + R * 0.04, cx + rx * 0.83, brimY - R * 0.14);
      ctx.lineTo(cx + rx * 0.91, brimY + R * 0.04);
      ctx.quadraticCurveTo(cx, brimY + R * 0.22, cx - rx * 0.91, brimY + R * 0.04);
      ctx.closePath();
      ctx.fill();

      // 5. Fivela dourada 3D
      const bx = cx + topParallaxX * 0.85;
      const by = brimY - R * 0.02;
      const buckleGrad = ctx.createLinearGradient(bx - R * 0.17, by - R * 0.12, bx + R * 0.17, by + R * 0.12);
      buckleGrad.addColorStop(0, "#FEF08A");
      buckleGrad.addColorStop(0.5, "#FACC15");
      buckleGrad.addColorStop(1, "#B45309");
      ctx.strokeStyle = buckleGrad;
      ctx.lineWidth = Math.max(1.8, R * 0.072);
      ctx.beginPath();
      ctx.roundRect(bx - R * 0.17, by - R * 0.09, R * 0.34, R * 0.21, R * 0.04);
      ctx.stroke();
      break;
    }

    case "crown": {
      // Coroa aberta 2.5D baixa envolvendo toda a testa (fiel à imagem 5!)
      const bandY = cy - ry * 0.26 + topParallaxY * 0.2;
      const cw = rx * 1.055;

      const goldGrad = ctx.createLinearGradient(cx - cw, bandY - R * 0.65, cx + cw, bandY + R * 0.18);
      goldGrad.addColorStop(0, "#B45309");
      goldGrad.addColorStop(0.22, "#F59E0B");
      goldGrad.addColorStop(0.5, "#FEF08A");
      goldGrad.addColorStop(0.76, "#EAB308");
      goldGrad.addColorStop(1, "#92400E");

      // Faixa frontal recortada em 5 picos suaves expondo o topo branco da cabeça por dentro!
      ctx.fillStyle = goldGrad;
      ctx.beginPath();
      // Contorno inferior abraçando suavemente a testa
      ctx.moveTo(cx - cw, bandY - R * 0.06);
      ctx.quadraticCurveTo(cx, bandY + R * 0.16, cx + cw, bandY - R * 0.06);
      // Lado direito subindo para o pico lateral direito
      ctx.lineTo(cx + cw * 0.94, bandY - R * 0.52);
      // Vale direito -> pico centro-direito
      ctx.quadraticCurveTo(cx + cw * 0.68, bandY - R * 0.1, cx + cw * 0.38, bandY - R * 0.44);
      // Vale central -> pico centro-esquerdo (como na imagem 5!)
      ctx.quadraticCurveTo(cx, bandY - R * 0.04, cx - cw * 0.38, bandY - R * 0.44);
      // Vale esquerdo -> pico lateral esquerdo
      ctx.quadraticCurveTo(cx - cw * 0.68, bandY - R * 0.1, cx - cw * 0.94, bandY - R * 0.52);
      ctx.closePath();
      ctx.fill();

      // Brilho metálico suave acompanhando a borda superior recortada
      ctx.strokeStyle = "rgba(255, 251, 235, 0.55)";
      ctx.lineWidth = Math.max(0.9, R * 0.032);
      ctx.beginPath();
      ctx.moveTo(cx - cw * 0.96, bandY - R * 0.06);
      ctx.quadraticCurveTo(cx, bandY + R * 0.14, cx + cw * 0.96, bandY - R * 0.06);
      ctx.stroke();

      // 4 joias coloridas pequenas embutidas na faixa (verde, rosa, laranja-vermelho, prata/azul) como na imagem 5!
      const gems = [
        { off: -0.84, yOff: -0.05, r: R * 0.072, c1: "#86EFAC", c2: "#22C55E", c3: "#15803D" },
        { off: -0.34, yOff: 0.01, r: R * 0.082, c1: "#F9A8D4", c2: "#EC4899", c3: "#9D174D" },
        { off: 0.34, yOff: 0.01, r: R * 0.082, c1: "#FDBA74", c2: "#F97316", c3: "#C2410C" },
        { off: 0.84, yOff: -0.05, r: R * 0.072, c1: "#E0F2FE", c2: "#38BDF8", c3: "#0369A1" },
      ];
      for (const g of gems) {
        const gx = cx + g.off * cw + topParallaxX * 0.45;
        const gy = bandY + g.yOff * R;
        const sx = Math.max(0.45, Math.cos(g.off * 0.95));
        const gg = ctx.createRadialGradient(gx + g.r * 0.25, gy - g.r * 0.28, g.r * 0.1, gx, gy, g.r);
        gg.addColorStop(0, g.c1);
        gg.addColorStop(0.55, g.c2);
        gg.addColorStop(1, g.c3);
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.ellipse(gx, gy, g.r * sx, g.r, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case "party-hat": {
      // Chapéu de Festa 2.5D aninhado rente à curva superior da cabeça (sem flutuar!)
      const baseY = cy - ry * 0.86 + topParallaxY * 0.2;
      const hw = rx * 0.44;
      const hh = R * 1.02;

      ctx.save();
      ctx.translate(cx, baseY);
      ctx.rotate(-0.06 + yaw * 0.12);

      // Base arredondada abraçando a curva do topo da cabeça
      const coneGrad = ctx.createLinearGradient(-hw, -hh * 0.5, hw, R * 0.1);
      coneGrad.addColorStop(0, "#9D174D");
      coneGrad.addColorStop(0.45, "#EC4899");
      coneGrad.addColorStop(0.76, "#F9A8D4");
      coneGrad.addColorStop(1, "#BE185D");

      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(-hw, R * 0.02);
      ctx.lineTo(0, -hh);
      ctx.lineTo(hw, R * 0.02);
      ctx.bezierCurveTo(hw * 0.72, R * 0.18, -hw * 0.72, R * 0.18, -hw, R * 0.02);
      ctx.closePath();
      ctx.fill();

      // Borda inferior fofinha abraçando exatamente a testa
      const trimGrad = ctx.createLinearGradient(-hw, R * 0.06, hw, R * 0.06);
      trimGrad.addColorStop(0, "#BE185D");
      trimGrad.addColorStop(0.5, "#F9A8D4");
      trimGrad.addColorStop(1, "#9D174D");
      ctx.strokeStyle = trimGrad;
      ctx.lineWidth = Math.max(1.8, R * 0.07);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-hw * 0.96, R * 0.03);
      ctx.quadraticCurveTo(0, R * 0.16, hw * 0.96, R * 0.03);
      ctx.stroke();

      const dots = [
        { x: -hw * 0.22, y: -hh * 0.28, r: R * 0.075, c: "#4ADE80" },
        { x: hw * 0.26, y: -hh * 0.44, r: R * 0.07, c: "#38BDF8" },
        { x: -hw * 0.04, y: -hh * 0.68, r: R * 0.065, c: "#FEF08A" },
        { x: hw * 0.34, y: -hh * 0.14, r: R * 0.065, c: "#FEF08A" },
        { x: -hw * 0.42, y: -hh * 0.08, r: R * 0.06, c: "#FFFFFF" },
      ];
      for (const d of dots) {
        ctx.fillStyle = d.c;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }

      const pg = ctx.createRadialGradient(R * 0.04, -hh - R * 0.06, R * 0.02, 0, -hh, R * 0.18);
      pg.addColorStop(0, "#FEF9C3");
      pg.addColorStop(0.55, "#FACC15");
      pg.addColorStop(1, "#CA8A04");
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(0, -hh - R * 0.02, R * 0.16, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      break;
    }

    case "bow": {
      // Lacinho rosa 2.5D macio no topo direito
      const bx = cx + rx * 0.44 + topParallaxX * 0.5;
      const by = cy - ry * 0.72 + topParallaxY * 0.3;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(0.26 + yaw * 0.12);

      const drawLoop = (dir: number) => {
        const lg = ctx.createRadialGradient(
          dir * R * 0.16,
          -R * 0.08,
          R * 0.02,
          dir * R * 0.18,
          0,
          R * 0.26
        );
        lg.addColorStop(0, "#FBCFE8");
        lg.addColorStop(0.45, "#F472B6");
        lg.addColorStop(1, "#BE185D");
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(
          dir * R * 0.22,
          -R * 0.24,
          dir * R * 0.44,
          -R * 0.14,
          dir * R * 0.36,
          R * 0.06
        );
        ctx.bezierCurveTo(
          dir * R * 0.3,
          R * 0.2,
          dir * R * 0.12,
          R * 0.16,
          0,
          R * 0.04
        );
        ctx.closePath();
        ctx.fill();
      };

      drawLoop(-1);
      drawLoop(1);

      const kg = ctx.createRadialGradient(R * 0.03, -R * 0.03, R * 0.01, 0, R * 0.01, R * 0.12);
      kg.addColorStop(0, "#FCE7F3");
      kg.addColorStop(0.55, "#EC4899");
      kg.addColorStop(1, "#9D174D");
      ctx.fillStyle = kg;
      ctx.beginPath();
      ctx.arc(0, R * 0.02, R * 0.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      break;
    }

    case "super-saiyan": {
      // Cabelo Super Saiyajin do Goku esculpido em 2.5D volumétrico soft-clay (sem contornos planos,
      // baseado exatamente na silhueta da imagem de referência com paralaxe 3D entre camadas!)
      const lift = isKiCharging
        ? -R * (0.055 + Math.sin(t * 28) * 0.025)
        : Math.sin(t * 2.4) * -R * 0.012;
      const hairW = rx * 3.55;
      const hairH = hairW * SSJ_HAIR_ASPECT;
      const crownOx = cx - hairW * 0.485 + topParallaxX * 0.32;
      const crownOy = cy - hairH * 0.8 + topParallaxY * 0.3 + lift;
      const bangOx = cx - hairW * 0.485 + topParallaxX * 0.72;
      const bangOy = cy - hairH * 0.8 + topParallaxY * 0.42 + lift;

      ctx.save();

      // 1. Base unificada dourada atrás das mechas (elimina qualquer fresta entre a 2ª/3ª mecha e testa)
      const capGrad = ctx.createLinearGradient(
        crownOx + hairW * 0.66,
        crownOy + hairH * 0.34,
        crownOx + hairW * 0.22,
        crownOy + hairH * 0.68
      );
      capGrad.addColorStop(0, isKiCharging ? "#FEF9C3" : "#FEE458");
      capGrad.addColorStop(1, isKiCharging ? "#EAB308" : "#D4860C");
      ctx.fillStyle = capGrad;
      ctx.beginPath();
      ctx.moveTo(crownOx + hairW * 0.21, crownOy + hairH * 0.65);
      ctx.bezierCurveTo(
        crownOx + hairW * 0.25,
        crownOy + hairH * 0.4,
        crownOx + hairW * 0.42,
        crownOy + hairH * 0.34,
        crownOx + hairW * 0.56,
        crownOy + hairH * 0.36
      );
      ctx.bezierCurveTo(
        crownOx + hairW * 0.68,
        crownOy + hairH * 0.38,
        crownOx + hairW * 0.77,
        crownOy + hairH * 0.48,
        crownOx + hairW * 0.77,
        crownOy + hairH * 0.65
      );
      ctx.bezierCurveTo(
        crownOx + hairW * 0.62,
        crownOy + hairH * 0.67,
        crownOx + hairW * 0.36,
        crownOy + hairH * 0.69,
        crownOx + hairW * 0.21,
        crownOy + hairH * 0.65
      );
      ctx.closePath();
      ctx.fill();

      // 2. As 4 grandes mechas principais da coroa (S2, S3, S1, S4)
      for (const lock of SSJ_CROWN_LOCKS) {
        drawSsjVolumetricLock(ctx, crownOx, crownOy, hairW, hairH, lock, isKiCharging);
      }

      // 3. As 5 mechas frontais/franjas clássicas do Goku (paralaxe levemente à frente!)
      for (const lock of SSJ_BANG_LOCKS) {
        drawSsjVolumetricLock(ctx, bangOx, bangOy, hairW, hairH, lock, isKiCharging);
      }

      ctx.restore();
      break;
    }
  }

  ctx.restore();
}

/** Bandana esportiva de exercício 2.5D — laço e fitas traseiras (camada atrás do corpo) */
function drawWorkoutHeadbandBack25D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  R: number,
  yaw: number,
  pitch: number,
  t: number
) {
  ctx.save();
  const pitchShift = clamp(pitch, -0.2, 0.2) * R * 0.22;
  const anchorX = cx + rx * 0.92 - yaw * R * 0.14;
  const anchorY = cy - ry * 0.4 + pitchShift;
  const flutterA = Math.sin(t * 4.4) * R * 0.07;
  const flutterB = Math.cos(t * 3.8 + 0.9) * R * 0.06;

  // Fita superior esvoaçante
  const tail1Grad = ctx.createLinearGradient(
    anchorX,
    anchorY,
    anchorX + R * 0.62,
    anchorY - R * 0.34
  );
  tail1Grad.addColorStop(0, "#B91C1C");
  tail1Grad.addColorStop(0.55, "#EF4444");
  tail1Grad.addColorStop(1, "#F87171");
  ctx.fillStyle = tail1Grad;
  ctx.beginPath();
  ctx.moveTo(anchorX, anchorY - R * 0.06);
  ctx.quadraticCurveTo(
    anchorX + R * 0.32,
    anchorY - R * 0.26 + flutterA,
    anchorX + R * 0.58,
    anchorY - R * 0.22 + flutterA * 1.3
  );
  ctx.quadraticCurveTo(
    anchorX + R * 0.48,
    anchorY - R * 0.06 + flutterA,
    anchorX + R * 0.44,
    anchorY - R * 0.02 + flutterA * 0.8
  );
  ctx.quadraticCurveTo(
    anchorX + R * 0.22,
    anchorY - R * 0.08 + flutterA * 0.5,
    anchorX - R * 0.02,
    anchorY + R * 0.06
  );
  ctx.closePath();
  ctx.fill();

  // Fita inferior esvoaçante
  const tail2Grad = ctx.createLinearGradient(
    anchorX,
    anchorY,
    anchorX + R * 0.54,
    anchorY + R * 0.22
  );
  tail2Grad.addColorStop(0, "#991B1B");
  tail2Grad.addColorStop(0.55, "#DC2626");
  tail2Grad.addColorStop(1, "#EF4444");
  ctx.fillStyle = tail2Grad;
  ctx.beginPath();
  ctx.moveTo(anchorX - R * 0.02, anchorY + R * 0.02);
  ctx.quadraticCurveTo(
    anchorX + R * 0.28,
    anchorY + R * 0.04 + flutterB,
    anchorX + R * 0.5,
    anchorY + R * 0.16 + flutterB * 1.2
  );
  ctx.quadraticCurveTo(
    anchorX + R * 0.38,
    anchorY + R * 0.24 + flutterB,
    anchorX + R * 0.28,
    anchorY + R * 0.22 + flutterB * 0.9
  );
  ctx.quadraticCurveTo(
    anchorX + R * 0.16,
    anchorY + R * 0.12 + flutterB * 0.4,
    anchorX - R * 0.04,
    anchorY + R * 0.12
  );
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/** Bandana esportiva de exercício 2.5D na testa (faixa volumétrica + listra atlética + nó lateral) */
function drawWorkoutHeadbandFront25D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  R: number,
  yaw: number,
  pitch: number
) {
  ctx.save();
  const pitchShift = clamp(pitch, -0.2, 0.2) * R * 0.22;
  const uTop = -0.56;
  const uBot = -0.26;
  const edgeTop = rx * Math.pow(1 - Math.pow(Math.abs(uTop), SUPERELLIPSE_N), 1 / SUPERELLIPSE_N);
  const edgeBot = rx * Math.pow(1 - Math.pow(Math.abs(uBot), SUPERELLIPSE_N), 1 / SUPERELLIPSE_N);

  const yTopEdge = cy + uTop * ry + pitchShift;
  const yBotEdge = cy + uBot * ry + pitchShift;
  const curveDip = R * 0.115 + pitchShift * 0.18;
  const xTopL = cx - edgeTop * 1.03;
  const xTopR = cx + edgeTop * 1.03;
  const xBotL = cx - edgeBot * 1.03;
  const xBotR = cx + edgeBot * 1.03;

  const traceBand = () => {
    ctx.beginPath();
    ctx.moveTo(xTopL, yTopEdge);
    ctx.quadraticCurveTo(cx + yaw * R * 0.12, yTopEdge + curveDip, xTopR, yTopEdge);
    ctx.quadraticCurveTo(
      cx + Math.max(edgeTop, edgeBot) * 1.08,
      (yTopEdge + yBotEdge) * 0.5,
      xBotR,
      yBotEdge
    );
    ctx.quadraticCurveTo(cx + yaw * R * 0.12, yBotEdge + curveDip, xBotL, yBotEdge);
    ctx.quadraticCurveTo(
      cx - Math.max(edgeTop, edgeBot) * 1.08,
      (yTopEdge + yBotEdge) * 0.5,
      xTopL,
      yTopEdge
    );
    ctx.closePath();
  };

  // Gradiente volumétrico 2.5D do tecido esportivo (luz topo-direita -> vermelho atlético -> sombra profunda esquerda)
  const bandGrad = ctx.createLinearGradient(xTopL, yBotEdge, xTopR, yTopEdge);
  bandGrad.addColorStop(0, "#991B1B");
  bandGrad.addColorStop(0.24, "#DC2626");
  bandGrad.addColorStop(0.62, "#EF4444");
  bandGrad.addColorStop(0.84, "#F87171");
  bandGrad.addColorStop(1, "#B91C1C");

  traceBand();
  ctx.fillStyle = bandGrad;
  ctx.fill();

  // Detalhes clipados dentro da faixa (listra esportiva branca, sombra inferior e brilho sedoso)
  ctx.save();
  traceBand();
  ctx.clip();

  // Sombra suave na borda inferior do tecido
  const botShade = ctx.createLinearGradient(cx, yTopEdge, cx, yBotEdge + curveDip);
  botShade.addColorStop(0, "rgba(255, 255, 255, 0.18)");
  botShade.addColorStop(0.45, "rgba(255, 255, 255, 0)");
  botShade.addColorStop(1, "rgba(69, 10, 10, 0.34)");
  ctx.fillStyle = botShade;
  ctx.fillRect(cx - rx * 1.2, yTopEdge - R * 0.2, rx * 2.4, ry * 0.9);

  // Listra atlética branca central acompanhando a curvatura 3D da testa
  const yMidEdge = (yTopEdge + yBotEdge) * 0.5;
  const stripeGrad = ctx.createLinearGradient(xBotL, yMidEdge, xBotR, yMidEdge);
  stripeGrad.addColorStop(0, "rgba(226, 232, 240, 0.52)");
  stripeGrad.addColorStop(0.28, "rgba(255, 255, 255, 0.9)");
  stripeGrad.addColorStop(0.74, "rgba(255, 255, 255, 0.96)");
  stripeGrad.addColorStop(1, "rgba(226, 232, 240, 0.58)");

  ctx.strokeStyle = stripeGrad;
  ctx.lineWidth = Math.max(1.5, R * 0.088);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(xBotL * 0.98, yMidEdge);
  ctx.quadraticCurveTo(cx + yaw * R * 0.12, yMidEdge + curveDip, xBotR * 0.98, yMidEdge);
  ctx.stroke();

  // Specular esportivo macio no lado iluminado
  const specX = cx + rx * 0.36 - yaw * R * 0.14;
  const specY = yTopEdge + curveDip * 0.65;
  const spec = ctx.createRadialGradient(specX, specY, 0, specX, specY, R * 0.34);
  spec.addColorStop(0, "rgba(255, 245, 245, 0.42)");
  spec.addColorStop(1, "rgba(255, 245, 245, 0)");
  ctx.fillStyle = spec;
  ctx.beginPath();
  ctx.arc(specX, specY, R * 0.34, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Nó macio 2.5D na têmpora direita conectando às fitas traseiras
  const knotX = cx + ((edgeTop + edgeBot) * 0.5) * 1.03 - yaw * R * 0.08;
  const knotY = (yTopEdge + yBotEdge) * 0.5;
  const knotGrad = ctx.createRadialGradient(
    knotX + R * 0.04,
    knotY - R * 0.05,
    R * 0.02,
    knotX,
    knotY,
    R * 0.16
  );
  knotGrad.addColorStop(0, "#FCA5A5");
  knotGrad.addColorStop(0.45, "#EF4444");
  knotGrad.addColorStop(1, "#991B1B");
  ctx.fillStyle = knotGrad;
  ctx.beginPath();
  ctx.ellipse(knotX, knotY, R * 0.115, R * 0.135, 0.18, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/** Headset musical 2.5D quando o Spotify estiver tocando (ou na aba Música) */
function drawMusicHeadset25D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  R: number,
  t: number,
  animateNote = true
) {
  ctx.save();
  // Arco superior suave
  const arcGrad = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy);
  arcGrad.addColorStop(0, "#1E222D");
  arcGrad.addColorStop(0.5, "#3E465C");
  arcGrad.addColorStop(1, "#171A23");
  ctx.strokeStyle = arcGrad;
  ctx.lineWidth = Math.max(2.2, R * 0.18);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx, cy - ry * 0.02, rx * 1.03, Math.PI * 1.05, -Math.PI * 0.05);
  ctx.stroke();

  // Detalhe verde Spotify no arco
  ctx.strokeStyle = "#1DB954";
  ctx.lineWidth = Math.max(1, R * 0.048);
  ctx.beginPath();
  ctx.arc(cx, cy - ry * 0.02, rx * 1.02, Math.PI * 1.32, Math.PI * 1.68);
  ctx.stroke();

  // Conchas esquerda e direita 3D
  for (const dir of [-1, 1]) {
    const ex = cx + dir * rx * 1.04;
    const ey = cy + ry * 0.04;
    const cg = ctx.createRadialGradient(
      ex + dir * R * 0.04,
      ey - R * 0.08,
      R * 0.03,
      ex,
      ey,
      R * 0.35
    );
    cg.addColorStop(0, "#3D4458");
    cg.addColorStop(0.65, "#1E222D");
    cg.addColorStop(1, "#0E1016");
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.roundRect(ex - R * 0.14, ey - R * 0.28, R * 0.28, R * 0.56, R * 0.14);
    ctx.fill();

    // LED verde
    ctx.fillStyle = "#22C55E";
    ctx.beginPath();
    ctx.roundRect(ex + dir * R * 0.03 - R * 0.035, ey - R * 0.13, R * 0.07, R * 0.26, R * 0.035);
    ctx.fill();
  }

  // Nota musical sutil flutuando (quando tocando ativamente)
  if (animateNote) {
    const p = (t * 0.55) % 1;
    const nx = cx + rx * 1.05 + p * R * 0.2;
    const ny = cy - ry * 0.65 - p * R * 0.42;
    ctx.strokeStyle = `rgba(74, 222, 128, ${Math.sin(p * Math.PI) * 0.9})`;
    ctx.fillStyle = `rgba(74, 222, 128, ${Math.sin(p * Math.PI) * 0.9})`;
    ctx.lineWidth = Math.max(1.2, R * 0.05);
    ctx.beginPath();
    ctx.moveTo(nx, ny);
    ctx.lineTo(nx, ny - R * 0.26);
    ctx.lineTo(nx + R * 0.18, ny - R * 0.3);
    ctx.lineTo(nx + R * 0.18, ny - R * 0.06);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(nx - R * 0.05, ny + R * 0.01, R * 0.06, 0, Math.PI * 2);
    ctx.arc(nx + R * 0.13, ny - R * 0.05, R * 0.06, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/** Mini badge no topo-esquerdo exatamente na coordenada da referência: (-.72 R, -.72 R) */
function drawBadgeBubble25D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  R: number,
  variant: "dots" | "alert"
) {
  const bx = cx - 0.72 * R;
  const by = cy - 0.72 * R;
  const br = R * 0.3;

  ctx.save();
  ctx.fillStyle = "#07070C";
  ctx.beginPath();
  ctx.arc(bx, by, br * 1.18, 0, Math.PI * 2);
  ctx.fill();

  if (variant === "alert") {
    const ag = ctx.createRadialGradient(bx + br * 0.25, by - br * 0.3, br * 0.1, bx, by, br);
    ag.addColorStop(0, "#FDE68A");
    ag.addColorStop(0.55, "#F59E0B");
    ag.addColorStop(1, "#B45309");
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#180E02";
    ctx.beginPath();
    ctx.roundRect(bx - br * 0.14, by - br * 0.54, br * 0.28, br * 0.7, br * 0.14);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx, by + br * 0.42, br * 0.15, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const dg = ctx.createRadialGradient(bx + br * 0.25, by - br * 0.3, br * 0.1, bx, by, br);
    dg.addColorStop(0, "#BAE6FD");
    dg.addColorStop(0.55, "#38BDF8");
    dg.addColorStop(1, "#0284C7");
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#081426";
    for (const off of [-0.42, 0, 0.42]) {
      ctx.beginPath();
      ctx.arc(bx + br * off, by, br * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Efeitos flutuantes (carinho, proud, love, yawn, surprised, dancing, dizzy) */
function drawEffectsOverlay25D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  R: number,
  frame: Mascot25DFrameState
) {
  const { timeSec: t, isPetted, petElapsedSec, funAnimation, state, meta } = frame;

  ctx.save();

  // Estrelinhas cintilantes do carinho
  if (isPetted) {
    const p = clamp(petElapsedSec / 1.55, 0, 1);
    const stars = [
      { dx: 0.14, dy: -0.95, drift: 0.08, s: 1.0, d: 0 },
      { dx: -0.45, dy: -1.08, drift: -0.14, s: 0.78, d: 0.08 },
      { dx: 0.52, dy: -0.82, drift: 0.18, s: 0.85, d: 0.14 },
      { dx: -0.05, dy: -0.78, drift: -0.06, s: 0.7, d: 0.2 },
      { dx: 0.72, dy: -1.04, drift: 0.22, s: 0.65, d: 0.26 },
    ];
    for (const st of stars) {
      const lp = clamp((p - st.d) / (1 - st.d), 0, 1);
      if (lp <= 0 || lp >= 1) continue;
      const alpha = Math.sin(lp * Math.PI);
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.95})`;
      drawStar5(
        ctx,
        cx + (st.dx + st.drift * lp) * R,
        cy + (st.dy - lp * 0.85) * R,
        R * 0.2 * st.s * (0.6 + alpha * 0.5),
        R * 0.085 * st.s * (0.6 + alpha * 0.5),
        lp * 1.4
      );
    }
  }

  // Animações divertidas do Estúdio
  if (!isPetted && !frame.isKiCharging) {
    if (funAnimation === "proud") {
      for (let i = 0; i < 3; i++) {
        const p = (t * 0.7 + i * 0.26) % 1;
        const alpha = Math.sin(p * Math.PI);
        const sx = cx + (i - 1) * R * 0.52;
        const sy = cy - ry * 1.2 - (i === 1 ? R * 0.22 : 0) - p * R * 0.28;
        ctx.fillStyle = `rgba(253, 224, 71, ${alpha * 0.95})`;
        drawStar5(ctx, sx, sy, R * (i === 1 ? 0.2 : 0.15), R * 0.08, Math.sin(t * 4 + i) * 0.35);
      }
    } else if (funAnimation === "love") {
      for (let i = 0; i < 3; i++) {
        const p = (t * 0.65 + i * 0.32) % 1;
        const alpha = Math.sin(p * Math.PI);
        ctx.fillStyle = `rgba(244, 114, 182, ${alpha * 0.95})`;
        drawHeart(
          ctx,
          cx + (i - 1) * R * 0.46,
          cy - ry * 1.05 - p * R * 0.62,
          R * (i === 1 ? 0.18 : 0.14)
        );
      }
    } else if (funAnimation === "yawn") {
      ctx.font = `700 ${Math.round(R * 0.34)}px system-ui, sans-serif`;
      for (let i = 0; i < 2; i++) {
        const p = (t * 0.62 + i * 0.45) % 1;
        ctx.fillStyle = `rgba(196, 181, 253, ${Math.sin(p * Math.PI) * 0.9})`;
        ctx.fillText("z", cx + rx * (0.78 + i * 0.24), cy - ry * (0.75 + i * 0.28) - p * R * 0.38);
      }
    } else if (funAnimation === "surprised") {
      const bx = cx + rx * 0.95;
      const by = cy - ry * 1.05;
      ctx.fillStyle = "#FDE047";
      ctx.beginPath();
      ctx.roundRect(bx - R * 0.05, by - R * 0.32, R * 0.1, R * 0.3, R * 0.05);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(bx, by + R * 0.1, R * 0.058, 0, Math.PI * 2);
      ctx.fill();
    } else if (funAnimation === "dizzy") {
      for (let i = 0; i < 2; i++) {
        const a = t * 3.8 + i * Math.PI;
        const sx = cx + Math.cos(a) * rx * 0.56;
        const sy = cy - ry * 1.24 + Math.sin(a) * R * 0.14;
        ctx.fillStyle = i === 0 ? "#FDE047" : "#F472B6";
        ctx.beginPath();
        ctx.arc(sx, sy, R * 0.075, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (funAnimation === "dancing") {
      for (let i = 0; i < 2; i++) {
        const p = (t * 0.8 + i * 0.45) % 1;
        const alpha = Math.sin(p * Math.PI);
        const nx = cx + (i === 0 ? -1 : 1) * rx * 1.08;
        const ny = cy - ry * 0.55 - p * R * 0.45;
        ctx.strokeStyle = `rgba(196, 181, 253, ${alpha * 0.9})`;
        ctx.fillStyle = `rgba(196, 181, 253, ${alpha * 0.9})`;
        ctx.lineWidth = Math.max(1.2, R * 0.05);
        ctx.beginPath();
        ctx.moveTo(nx, ny);
        ctx.lineTo(nx, ny - R * 0.24);
        ctx.lineTo(nx + R * 0.16, ny - R * 0.28);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(nx - R * 0.04, ny, R * 0.058, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Efeitos nativos de estado (Ouvindo, Pensando, Alerta, Celebrando)
  if (state === "listening") {
    ctx.strokeStyle = meta.hex;
    ctx.lineWidth = Math.max(1.5, R * 0.07);
    ctx.lineCap = "round";
    const pulse = (Math.sin(t * 7) + 1) * 0.5;
    ctx.globalAlpha = 0.35 + pulse * 0.6;
    for (const dir of [-1, 1]) {
      const wx = cx + dir * (rx * 1.18 + pulse * R * 0.08);
      ctx.beginPath();
      ctx.arc(wx - dir * R * 0.2, cy, R * 0.35, dir > 0 ? -0.55 : Math.PI - 0.55, dir > 0 ? 0.55 : Math.PI + 0.55);
      ctx.stroke();
    }
  } else if (state === "thinking") {
    ctx.fillStyle = meta.rimHex;
    for (let i = 0; i < 3; i++) {
      const a = 0.3 + ((Math.sin(t * 5 - i * 0.9) + 1) * 0.5) * 0.7;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(cx + rx * (0.88 + i * 0.18), cy - ry * (0.95 - i * 0.18), R * (0.095 - i * 0.018), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (state === "alert") {
    const p = (t * 0.8) % 1;
    ctx.strokeStyle = meta.hex;
    ctx.globalAlpha = (1 - p) * 0.7;
    ctx.lineWidth = Math.max(1.4, R * 0.06);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * (1.02 + p * 0.24), ry * (1.02 + p * 0.24), 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Renderiza um frame completo do mascote Sexta-Feira no motor 2.5D Matemático.
 * Canvas tem dimensão lógica (width = size * 1.65, height = size * 1.65) para dar folga
 * generosa a chapéus altos (bruxa, festa, Super Saiyajin) e à aura de Ki sem recortes!
 */
export function renderMascot25DFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  frame: Mascot25DFrameState
) {
  ctx.clearRect(0, 0, width, height);

  const t = frame.timeSec;
  const cx = width * 0.5;
  const cy = height * 0.6;
  // Raio base R calibrado para preservar o tamanho compacto exato no modo repouso
  // e oferecer folga vertical ampla para o cabelo do Goku Super Saiyajin e chapéus altos
  const R = Math.min(width, height) * 0.172;
  const rx = 1.14 * R;
  const ry = 0.88 * R;

  // Cinemática orgânica de corpo (squash & stretch, respiro, carinho, Ki tremor, dança)
  let dx = 0;
  let dy = Math.sin(t * 2.4) * -R * 0.055;
  let rot = 0;
  let sx = 1;
  let sy = 1 + Math.sin(t * 2.4) * 0.014;
  let extraYaw = 0;
  let extraPitch = 0;

  if (frame.isKiCharging) {
    dx = Math.sin(t * 68) * R * 0.055;
    dy = -R * 0.09 + Math.cos(t * 54) * R * 0.04;
    rot = Math.sin(t * 48) * 0.028;
    sx = 1 + Math.sin(t * 36) * 0.032;
    sy = 1 - Math.sin(t * 36) * 0.025;
  } else if (frame.isPetted) {
    const p = clamp(frame.petElapsedSec / 0.95, 0, 1);
    const wave = Math.sin(p * Math.PI * 2.5) * (1 - p * 0.4);
    dy = -wave * R * 0.14;
    rot = Math.sin(p * Math.PI * 3) * 0.09 * (1 - p * 0.35);
    sx = 1 + Math.sin(p * Math.PI * 2) * 0.11 * (1 - p * 0.45);
    sy = 1 - Math.sin(p * Math.PI * 2) * 0.1 * (1 - p * 0.45);
  } else if (frame.funAnimation !== "none") {
    switch (frame.funAnimation) {
      case "dancing":
        dx = Math.sin(t * 6.8) * R * 0.1;
        dy = -Math.abs(Math.sin(t * 6.8)) * R * 0.18;
        rot = Math.sin(t * 6.8) * 0.11;
        extraYaw = Math.sin(t * 6.8) * 0.24;
        sx = 1 + Math.sin(t * 13.6) * 0.045;
        sy = 1 - Math.sin(t * 13.6) * 0.04;
        break;
      case "proud":
        dy = -Math.abs(Math.sin(t * 4.5)) * R * 0.16;
        extraPitch = -0.1;
        sx = 1.04;
        sy = 1.03;
        break;
      case "love":
        dy = Math.sin(t * 4) * -R * 0.11;
        rot = Math.sin(t * 3.5) * 0.05;
        break;
      case "wink":
        rot = 0.09;
        extraYaw = 0.16;
        dy = -R * 0.06;
        break;
      case "greeting":
        dy = -Math.abs(Math.sin(t * 5.2)) * R * 0.12;
        rot = Math.sin(t * 5.2) * 0.06;
        extraYaw = Math.sin(t * 2.6) * 0.14;
        break;
      case "surprised": {
        const sp = clamp(frame.funElapsedSec / 0.65, 0, 1);
        const hop = Math.sin(sp * Math.PI);
        dy = -hop * R * 0.32;
        sx = 1 - hop * 0.08;
        sy = 1 + hop * 0.1;
        break;
      }
      case "yawn":
        dy = Math.sin(t * 2.2) * R * 0.05;
        sx = 1 + Math.sin(t * 2.2) * 0.045;
        sy = 1 - Math.sin(t * 2.2) * 0.04;
        break;
      case "dizzy":
        dx = Math.sin(t * 7.2) * R * 0.08;
        rot = Math.sin(t * 6.4) * 0.12;
        extraYaw = Math.sin(t * 6.4) * 0.22;
        break;
    }
  } else if (frame.musicVibing) {
    dy = Math.sin(t * 6.5) * R * 0.07;
    rot = Math.sin(t * 3.25) * 0.065;
    extraYaw = Math.sin(t * 3.25) * 0.12;
  } else if (frame.state === "celebrating") {
    dy = -Math.abs(Math.sin(t * 6)) * R * 0.24;
    rot = Math.sin(t * 6) * 0.07;
  } else if (frame.state === "thinking") {
    rot = Math.sin(t * 2.4) * 0.045;
    extraYaw = 0.22;
    extraPitch = -0.14;
  } else if (frame.state === "typing") {
    dy = Math.sin(t * 14) * R * 0.04;
    extraPitch = 0.14;
  } else if (frame.state === "alert") {
    rot = Math.sin(t * 11) * 0.09;
  }

  const effectiveYaw = clamp(frame.yaw + extraYaw, -0.52, 0.52);
  const effectivePitch = clamp(frame.pitch + extraPitch, -0.34, 0.34);

  // Sombra suave flutuante no chão
  const groundScale = clamp(1 + dy / (R * 1.4), 0.7, 1.15);
  const metaRgb = hexToRgbTuple(frame.isKiCharging ? "#FACC15" : frame.meta.hex);
  ctx.fillStyle = rgba(metaRgb, frame.isKiCharging ? 0.36 : 0.24);
  ctx.beginPath();
  ctx.ellipse(cx, cy + ry * 1.28, rx * 0.72 * groundScale, R * 0.14 * groundScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Aura Ki traseira (atrás do corpo)
  if (frame.isKiCharging) {
    drawKiAuraBack(ctx, cx + dx, cy + dy, R, t);
  }

  // Transformação de corpo (rotação + squash/stretch)
  ctx.save();
  ctx.translate(cx + dx, cy + dy);
  ctx.rotate(rot);
  ctx.scale(sx, sy);

  // 1. Camada traseira de cabelo/coroa + fitas da bandana esportiva
  drawHeadAccessoryBack(
    ctx,
    0,
    0,
    rx,
    ry,
    R,
    frame.appearance.head,
    effectiveYaw,
    effectivePitch,
    frame.isKiCharging,
    t
  );
  if (frame.workoutHeadband) {
    drawWorkoutHeadbandBack25D(ctx, 0, 0, rx, ry, R, effectiveYaw, effectivePitch, t);
  }

  // 2. Mãozinhas flutuantes 2.5D (quando ativas)
  const showHands =
    frame.handsOverride !== undefined
      ? frame.handsOverride
      : frame.funAnimation === "greeting" ||
        (frame.state !== "idle" && frame.state !== "focus");
  if (showHands) {
    drawHands25D(
      ctx,
      0,
      0,
      rx,
      ry,
      R,
      frame.state,
      frame.wavingHandStyle ?? "circle",
      frame.funAnimation,
      t
    );
  }

  // 3. Corpo 2.5D (Superelipse |x/rx|^2.7 + |y/ry|^2.7 = 1) + sombras de contato
  drawBody25D(
    ctx,
    0,
    0,
    rx,
    ry,
    R,
    frame.state,
    frame.meta,
    frame.appearance,
    frame.isKiCharging,
    frame.isPetted,
    frame.funAnimation,
    effectiveYaw,
    effectivePitch,
    Boolean(frame.workoutHeadband)
  );

  // 4. Cachecol 2.5D
  if (frame.appearance.neck === "scarf") {
    drawScarf25D(ctx, 0, 0, rx, ry, R, effectiveYaw, t);
  }

  // 5. Rosto esférico 3D (bochechas, olhos, óculos)
  drawFace25D(ctx, 0, 0, rx, ry, R, {
    ...frame,
    yaw: effectiveYaw,
    pitch: effectivePitch,
  });

  // 6. Acessório frontal de cabeça / cabelo Super Saiyajin
  drawHeadAccessoryFront(
    ctx,
    0,
    0,
    rx,
    ry,
    R,
    frame.appearance.head,
    effectiveYaw,
    effectivePitch,
    frame.isKiCharging,
    t
  );

  // 7. Bandana esportiva de exercício (aba Academia / Treinos)
  if (frame.workoutHeadband) {
    drawWorkoutHeadbandFront25D(ctx, 0, 0, rx, ry, R, effectiveYaw, effectivePitch);
  }

  // 8. Headset musical Spotify (quando tocando música ou na aba Música)
  if (frame.musicVibing || frame.showHeadset) {
    drawMusicHeadset25D(ctx, 0, 0, rx, ry, R, t, Boolean(frame.musicVibing));
  }

  // 8. Badge mini-bolha (... ou !) no topo esquerdo
  if (frame.badgeBubble) {
    drawBadgeBubble25D(ctx, 0, 0, R, frame.badgeVariant ?? "dots");
  }

  ctx.restore();

  // 9. Efeitos flutuantes (carinho, animações divertidas, estados)
  drawEffectsOverlay25D(ctx, cx + dx, cy + dy, rx, ry, R, frame);

  // 10. Raios frontais da aura de Ki Super Saiyajin
  if (frame.isKiCharging) {
    drawKiAuraFront(ctx, cx + dx, cy + dy, R, t);
  }
}
