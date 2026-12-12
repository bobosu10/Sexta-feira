import type {
  MascotAppearance,
  MascotFunAnimation,
} from "@/lib/mascotCustomization";
import type { MascotState, MascotStateMeta } from "@/stores/assistantStore";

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
  pitch: number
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

  if (appearance.head !== "none" && appearance.head !== "bow") {
    const shadowY =
      appearance.head === "beanie" || appearance.head === "santa-hat"
        ? cy - ry * 0.42
        : appearance.head === "super-saiyan"
          ? cy - ry * 0.55
          : cy - ry * 0.62;
    const headShadow = ctx.createLinearGradient(cx, shadowY - R * 0.22, cx, shadowY + R * 0.32);
    headShadow.addColorStop(0, "rgba(18, 16, 32, 0.34)");
    headShadow.addColorStop(0.55, "rgba(18, 16, 32, 0.14)");
    headShadow.addColorStop(1, "rgba(18, 16, 32, 0)");
    ctx.fillStyle = headShadow;
    ctx.beginPath();
    ctx.ellipse(
      cx + yaw * R * 0.16,
      shadowY + R * 0.08,
      rx * 0.96,
      R * 0.36,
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

/** Camada traseira de cabelo/coroa/chapéu desenhada ATRÁS do corpo para profundidade 3D real */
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
    ctx.save();
    const lift = isKiCharging ? -R * (0.08 + Math.sin(t * 28) * 0.03) : Math.sin(t * 2.5) * -R * 0.02;
    ctx.translate(cx - yaw * R * 0.22, cy - ry * 0.38 + pitch * R * 0.06 + lift);

    // Mechas traseiras amplas em dourado mais profundo (cria volume 3D atrás da cabeça!)
    const backGrad = ctx.createLinearGradient(0, R * 0.4, 0, -R * 1.45);
    backGrad.addColorStop(0, isKiCharging ? "#EAB308" : "#B45309");
    backGrad.addColorStop(0.55, isKiCharging ? "#FDE047" : "#EAB308");
    backGrad.addColorStop(1, "#FEF08A");

    ctx.fillStyle = backGrad;
    ctx.beginPath();
    ctx.moveTo(-rx * 1.05, R * 0.18);
    ctx.lineTo(-rx * 1.44, -R * 0.28);
    ctx.lineTo(-rx * 0.98, -R * 0.34);
    ctx.lineTo(-rx * 1.32, -R * 0.88);
    ctx.lineTo(-rx * 0.68, -R * 0.64);
    ctx.lineTo(-rx * 0.72, -R * 1.38);
    ctx.lineTo(-rx * 0.18, -R * 0.92);
    ctx.lineTo(rx * 0.12, -R * 1.56);
    ctx.lineTo(rx * 0.42, -R * 0.94);
    ctx.lineTo(rx * 0.92, -R * 1.32);
    ctx.lineTo(rx * 0.82, -R * 0.64);
    ctx.lineTo(rx * 1.36, -R * 0.82);
    ctx.lineTo(rx * 1.02, -R * 0.32);
    ctx.lineTo(rx * 1.42, -R * 0.22);
    ctx.lineTo(rx * 1.04, R * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }

  if (head === "crown") {
    // Parede interna traseira da coroa (dourado escuro dando profundidade cilíndrica 3D!)
    ctx.save();
    const ox = cx + yaw * R * 0.14;
    const oy = cy - ry * 0.84 + pitch * R * 0.08;
    const cw = rx * 0.72;
    const ch = R * 0.56;
    const innerGrad = ctx.createLinearGradient(ox - cw, oy - ch, ox + cw, oy + ch * 0.3);
    innerGrad.addColorStop(0, "#713F12");
    innerGrad.addColorStop(0.5, "#A16207");
    innerGrad.addColorStop(1, "#78350F");
    ctx.fillStyle = innerGrad;
    ctx.beginPath();
    ctx.ellipse(ox, oy + ch * 0.08, cw * 0.94, R * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(ox - cw * 0.84, oy + ch * 0.06);
    ctx.lineTo(ox - cw * 0.5, oy - ch * 0.62);
    ctx.lineTo(ox, oy - ch * 0.22);
    ctx.lineTo(ox + cw * 0.5, oy - ch * 0.62);
    ctx.lineTo(ox + cw * 0.84, oy + ch * 0.06);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

/** Camada frontal volumétrica 2.5D de cada acessório de cabeça/cabelo (ZERO contornos 2D) */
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

  const px = cx + yaw * R * 0.22;
  const py = cy + pitch * R * 0.1;

  ctx.save();

  switch (head) {
    case "beanie": {
      // Touca Azul 2.5D volumétrica (igual à imagem 1!)
      const brimY = py - ry * 0.44;
      const domeGrad = ctx.createRadialGradient(
        px + rx * 0.28,
        brimY - R * 0.52,
        R * 0.08,
        px - rx * 0.15,
        brimY - R * 0.15,
        R * 1.15
      );
      domeGrad.addColorStop(0, "#93C5FD");
      domeGrad.addColorStop(0.35, "#3B82F6");
      domeGrad.addColorStop(0.8, "#1D4ED8");
      domeGrad.addColorStop(1, "#1E3A8A");

      ctx.fillStyle = domeGrad;
      ctx.beginPath();
      ctx.moveTo(px - rx * 0.94, brimY);
      ctx.bezierCurveTo(
        px - rx * 0.86,
        brimY - R * 0.72,
        px + rx * 0.86,
        brimY - R * 0.72,
        px + rx * 0.94,
        brimY
      );
      ctx.closePath();
      ctx.fill();

      // Barra grossa dobrada abraçando a curva 3D da testa
      const cuffGrad = ctx.createLinearGradient(px - rx, brimY, px + rx, brimY + R * 0.28);
      cuffGrad.addColorStop(0, "#1E3A8A");
      cuffGrad.addColorStop(0.35, "#2563EB");
      cuffGrad.addColorStop(0.68, "#60A5FA");
      cuffGrad.addColorStop(1, "#1D4ED8");
      ctx.fillStyle = cuffGrad;
      ctx.beginPath();
      ctx.moveTo(px - rx * 1.0, brimY - R * 0.02);
      ctx.quadraticCurveTo(px, brimY + R * 0.18, px + rx * 1.0, brimY - R * 0.02);
      ctx.quadraticCurveTo(px + rx * 1.02, brimY + R * 0.16, px + rx * 0.95, brimY + R * 0.22);
      ctx.quadraticCurveTo(px, brimY + R * 0.4, px - rx * 0.95, brimY + R * 0.22);
      ctx.quadraticCurveTo(px - rx * 1.02, brimY + R * 0.16, px - rx * 1.0, brimY - R * 0.02);
      ctx.closePath();
      ctx.fill();

      // Brilho macio no topo da barra
      ctx.strokeStyle = "rgba(219, 234, 254, 0.38)";
      ctx.lineWidth = Math.max(1.2, R * 0.045);
      ctx.beginPath();
      ctx.moveTo(px - rx * 0.88, brimY + R * 0.02);
      ctx.quadraticCurveTo(px, brimY + R * 0.2, px + rx * 0.88, brimY + R * 0.02);
      ctx.stroke();

      // Pompom branco 3D no topo com sombra de contato
      const pomX = px - yaw * R * 0.08;
      const pomY = brimY - R * 0.62;
      ctx.fillStyle = "rgba(30, 58, 138, 0.35)";
      ctx.beginPath();
      ctx.ellipse(pomX, pomY + R * 0.12, R * 0.2, R * 0.07, 0, 0, Math.PI * 2);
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
      // Chapéu de Natal 2.5D volumétrico (igual à imagem 1!)
      const brimY = py - ry * 0.42;

      // Corpo de veludo vermelho caindo para a direita
      const redGrad = ctx.createRadialGradient(
        px + rx * 0.18,
        brimY - R * 0.56,
        R * 0.08,
        px - rx * 0.1,
        brimY - R * 0.1,
        R * 1.25
      );
      redGrad.addColorStop(0, "#FCA5A5");
      redGrad.addColorStop(0.28, "#EF4444");
      redGrad.addColorStop(0.75, "#DC2626");
      redGrad.addColorStop(1, "#991B1B");

      ctx.fillStyle = redGrad;
      ctx.beginPath();
      ctx.moveTo(px - rx * 0.92, brimY + R * 0.04);
      ctx.bezierCurveTo(
        px - rx * 0.72,
        brimY - R * 0.88,
        px + rx * 0.52,
        brimY - R * 0.94,
        px + rx * 0.95,
        brimY - R * 0.26
      );
      ctx.quadraticCurveTo(
        px + rx * 1.18,
        brimY - R * 0.02,
        px + rx * 1.12,
        brimY + R * 0.16
      );
      ctx.quadraticCurveTo(
        px + rx * 0.92,
        brimY + R * 0.08,
        px + rx * 0.76,
        brimY + R * 0.02
      );
      ctx.quadraticCurveTo(px, brimY + R * 0.14, px - rx * 0.92, brimY + R * 0.04);
      ctx.closePath();
      ctx.fill();

      // Pompom branco 3D na ponta direita
      const pomX = px + rx * 1.12;
      const pomY = brimY + R * 0.16;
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

      // Borda fofa de pelúcia branca composta por esferas suaves sobrepostas
      const puffs = 7;
      for (let i = 0; i < puffs; i++) {
        const frac = i / (puffs - 1) - 0.5;
        const bx = px + frac * rx * 1.9;
        const by = brimY + R * 0.06 + (1 - Math.abs(frac) * 2) * R * 0.1;
        const pr = R * (0.21 - Math.abs(frac) * 0.04);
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
      // Chapéu de Bruxa 2.5D volumétrico (igual à imagem 1!)
      const brimY = py - ry * 0.64;

      // Aba larga 3D com gradiente de profundidade
      const brimGrad = ctx.createRadialGradient(
        px + rx * 0.3,
        brimY - R * 0.08,
        R * 0.1,
        px,
        brimY + R * 0.05,
        rx * 1.45
      );
      brimGrad.addColorStop(0, "#A78BFA");
      brimGrad.addColorStop(0.45, "#6D28D9");
      brimGrad.addColorStop(0.85, "#4C1D95");
      brimGrad.addColorStop(1, "#2E1065");

      ctx.fillStyle = brimGrad;
      ctx.beginPath();
      ctx.ellipse(px, brimY + R * 0.04, rx * 1.42, R * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();

      // Realce fino na borda frontal da aba
      ctx.strokeStyle = "rgba(221, 214, 254, 0.32)";
      ctx.lineWidth = Math.max(1, R * 0.035);
      ctx.beginPath();
      ctx.ellipse(px, brimY + R * 0.04, rx * 1.38, R * 0.24, 0, 0.15, Math.PI - 0.15);
      ctx.stroke();

      // Cone curvado pontudo 3D
      const coneGrad = ctx.createLinearGradient(
        px - rx * 0.7,
        brimY - R * 0.8,
        px + rx * 0.7,
        brimY + R * 0.1
      );
      coneGrad.addColorStop(0, "#4C1D95");
      coneGrad.addColorStop(0.45, "#7C3AED");
      coneGrad.addColorStop(0.78, "#A78BFA");
      coneGrad.addColorStop(1, "#5B21B6");

      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(px - rx * 0.68, brimY + R * 0.02);
      ctx.bezierCurveTo(
        px - rx * 0.55,
        brimY - R * 0.58,
        px - rx * 0.18,
        brimY - R * 1.02,
        px + rx * 0.24,
        brimY - R * 1.06
      );
      ctx.bezierCurveTo(
        px + rx * 0.42,
        brimY - R * 1.08,
        px + rx * 0.18,
        brimY - R * 0.76,
        px + rx * 0.32,
        brimY - R * 0.58
      );
      ctx.lineTo(px + rx * 0.68, brimY + R * 0.02);
      ctx.quadraticCurveTo(px, brimY + R * 0.18, px - rx * 0.68, brimY + R * 0.02);
      ctx.closePath();
      ctx.fill();

      // Faixa laranja 3D
      const bandGrad = ctx.createLinearGradient(px - rx * 0.65, brimY, px + rx * 0.65, brimY);
      bandGrad.addColorStop(0, "#C2410C");
      bandGrad.addColorStop(0.5, "#FB923C");
      bandGrad.addColorStop(1, "#EA580C");
      ctx.fillStyle = bandGrad;
      ctx.beginPath();
      ctx.moveTo(px - rx * 0.62, brimY - R * 0.14);
      ctx.quadraticCurveTo(px, brimY + R * 0.02, px + rx * 0.62, brimY - R * 0.14);
      ctx.lineTo(px + rx * 0.67, brimY + R * 0.02);
      ctx.quadraticCurveTo(px, brimY + R * 0.18, px - rx * 0.67, brimY + R * 0.02);
      ctx.closePath();
      ctx.fill();

      // Fivela dourada 3D com brilho
      const bx = px + yaw * R * 0.16;
      const by = brimY - R * 0.04;
      const buckleGrad = ctx.createLinearGradient(bx - R * 0.16, by - R * 0.12, bx + R * 0.16, by + R * 0.12);
      buckleGrad.addColorStop(0, "#FEF08A");
      buckleGrad.addColorStop(0.5, "#FACC15");
      buckleGrad.addColorStop(1, "#B45309");
      ctx.strokeStyle = buckleGrad;
      ctx.lineWidth = Math.max(1.8, R * 0.07);
      ctx.beginPath();
      ctx.roundRect(bx - R * 0.16, by - R * 0.09, R * 0.32, R * 0.21, R * 0.04);
      ctx.stroke();
      break;
    }

    case "crown": {
      // Coroa Real metálica 2.5D (parede frontal + joias com brilho especular!)
      const baseY = py - ry * 0.72;
      const cw = rx * 0.74;
      const ch = R * 0.62;

      const goldGrad = ctx.createLinearGradient(px - cw, baseY - ch, px + cw, baseY + R * 0.15);
      goldGrad.addColorStop(0, "#B45309");
      goldGrad.addColorStop(0.26, "#FACC15");
      goldGrad.addColorStop(0.52, "#FEF9C3");
      goldGrad.addColorStop(0.74, "#EAB308");
      goldGrad.addColorStop(1, "#92400E");

      ctx.fillStyle = goldGrad;
      ctx.beginPath();
      ctx.moveTo(px - cw * 0.9, baseY + R * 0.02);
      ctx.lineTo(px - cw * 1.0, baseY - ch * 0.72);
      ctx.lineTo(px - cw * 0.42, baseY - ch * 0.34);
      ctx.lineTo(px, baseY - ch * 0.96);
      ctx.lineTo(px + cw * 0.42, baseY - ch * 0.34);
      ctx.lineTo(px + cw * 1.0, baseY - ch * 0.72);
      ctx.lineTo(px + cw * 0.9, baseY + R * 0.02);
      ctx.quadraticCurveTo(px, baseY + R * 0.2, px - cw * 0.9, baseY + R * 0.02);
      ctx.closePath();
      ctx.fill();

      // Base metálica levemente iluminada
      ctx.strokeStyle = "rgba(255, 251, 235, 0.55)";
      ctx.lineWidth = Math.max(1, R * 0.038);
      ctx.beginPath();
      ctx.moveTo(px - cw * 0.85, baseY + R * 0.0);
      ctx.quadraticCurveTo(px, baseY + R * 0.16, px + cw * 0.85, baseY + R * 0.0);
      ctx.stroke();

      // Esferas douradas nas 3 pontas
      const tips = [
        { x: px - cw * 1.0, y: baseY - ch * 0.74, r: R * 0.085 },
        { x: px, y: baseY - ch * 0.98, r: R * 0.105 },
        { x: px + cw * 1.0, y: baseY - ch * 0.74, r: R * 0.085 },
      ];
      for (const tip of tips) {
        const tg = ctx.createRadialGradient(
          tip.x + tip.r * 0.3,
          tip.y - tip.r * 0.35,
          tip.r * 0.1,
          tip.x,
          tip.y,
          tip.r * 1.2
        );
        tg.addColorStop(0, "#FFFBEB");
        tg.addColorStop(0.55, "#FACC15");
        tg.addColorStop(1, "#A16207");
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.arc(tip.x, tip.y, tip.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Joias 3D brilhantes
      const gems = [
        { x: px, y: baseY - ch * 0.24, r: R * 0.095, c1: "#FCA5A5", c2: "#EF4444", c3: "#991B1B" },
        { x: px - cw * 0.45, y: baseY - ch * 0.12, r: R * 0.072, c1: "#93C5FD", c2: "#3B82F6", c3: "#1E40AF" },
        { x: px + cw * 0.45, y: baseY - ch * 0.12, r: R * 0.072, c1: "#6EE7B7", c2: "#10B981", c3: "#065F46" },
      ];
      for (const g of gems) {
        const gg = ctx.createRadialGradient(g.x + g.r * 0.25, g.y - g.r * 0.3, g.r * 0.1, g.x, g.y, g.r);
        gg.addColorStop(0, g.c1);
        gg.addColorStop(0.55, g.c2);
        gg.addColorStop(1, g.c3);
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case "party-hat": {
      // Chapéu de Festa 2.5D volumétrico (igual à imagem 1!)
      const baseY = py - ry * 0.76;
      const hw = rx * 0.42;
      const hh = R * 1.02;

      ctx.save();
      ctx.translate(px, baseY);
      ctx.rotate(-0.08 + yaw * 0.18);

      const coneGrad = ctx.createLinearGradient(-hw, -hh * 0.5, hw, 0);
      coneGrad.addColorStop(0, "#9D174D");
      coneGrad.addColorStop(0.45, "#EC4899");
      coneGrad.addColorStop(0.76, "#F9A8D4");
      coneGrad.addColorStop(1, "#BE185D");

      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(-hw, R * 0.04);
      ctx.lineTo(0, -hh);
      ctx.lineTo(hw, R * 0.04);
      ctx.quadraticCurveTo(0, R * 0.2, -hw, R * 0.04);
      ctx.closePath();
      ctx.fill();

      // Bolinhas coloridas suaves
      const dots = [
        { x: -hw * 0.22, y: -hh * 0.26, r: R * 0.075, c: "#4ADE80" },
        { x: hw * 0.26, y: -hh * 0.42, r: R * 0.07, c: "#38BDF8" },
        { x: -hw * 0.04, y: -hh * 0.66, r: R * 0.065, c: "#FEF08A" },
        { x: hw * 0.34, y: -hh * 0.12, r: R * 0.065, c: "#FEF08A" },
        { x: -hw * 0.45, y: -hh * 0.06, r: R * 0.06, c: "#FFFFFF" },
      ];
      for (const d of dots) {
        ctx.fillStyle = d.c;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Pompom amarelo 3D no topo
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
      // Lacinho rosa 2.5D macio no topo direito (igual à imagem 1!)
      const bx = px + rx * 0.42;
      const by = py - ry * 0.68;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(0.28 + yaw * 0.15);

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
      // Cabelo Super Saiyajin (Goku) esculpido em 2.5D volumétrico (sem contornos planos!)
      const lift = isKiCharging
        ? -R * (0.08 + Math.sin(t * 28) * 0.035)
        : Math.sin(t * 2.5) * -R * 0.02;
      ctx.save();
      ctx.translate(px, py - ry * 0.42 + lift);

      // Helper para desenhar cada mecha com volume 3D próprio (luz topo-direita + sombra base)
      const drawGoldenLock = (
        points: Array<[number, number]>,
        highlight: string,
        mid: string,
        shadow: string
      ) => {
        let minY = Infinity;
        let maxY = -Infinity;
        for (const [, y] of points) {
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
        const g = ctx.createLinearGradient(R * 0.25, minY, -R * 0.25, maxY);
        g.addColorStop(0, highlight);
        g.addColorStop(0.5, mid);
        g.addColorStop(1, shadow);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(points[0][0], points[0][1]);
        for (let i = 1; i < points.length; i += 2) {
          const cp = points[i];
          const end = points[i + 1] ?? cp;
          ctx.quadraticCurveTo(cp[0], cp[1], end[0], end[1]);
        }
        ctx.closePath();
        ctx.fill();
      };

      const hi = isKiCharging ? "#FFFFFF" : "#FFFBEB";
      const bright = isKiCharging ? "#FEF08A" : "#FDE047";
      const rich = isKiCharging ? "#FACC15" : "#EAB308";
      const deep = isKiCharging ? "#CA8A04" : "#A16207";

      // Mecha esquerda sweeping
      drawGoldenLock(
        [
          [-rx * 0.88, R * 0.14],
          [-rx * 1.12, -R * 0.34],
          [-rx * 0.92, -R * 0.72],
          [-rx * 0.52, -R * 0.46],
          [-rx * 0.4, -R * 0.08],
          [-rx * 0.68, R * 0.1],
          [-rx * 0.88, R * 0.14],
        ],
        bright,
        rich,
        deep
      );

      // Mecha direita sweeping
      drawGoldenLock(
        [
          [rx * 0.88, R * 0.14],
          [rx * 1.14, -R * 0.3],
          [rx * 0.98, -R * 0.68],
          [rx * 0.56, -R * 0.42],
          [rx * 0.42, -R * 0.08],
          [rx * 0.68, R * 0.1],
          [rx * 0.88, R * 0.14],
        ],
        hi,
        bright,
        rich
      );

      // Grande mecha central-esquerda inclinada para cima
      drawGoldenLock(
        [
          [-rx * 0.56, -R * 0.06],
          [-rx * 0.58, -R * 0.74],
          [-rx * 0.24, -R * 1.18],
          [rx * 0.06, -R * 0.68],
          [rx * 0.04, -R * 0.1],
          [-rx * 0.26, R * 0.02],
          [-rx * 0.56, -R * 0.06],
        ],
        hi,
        bright,
        deep
      );

      // Grande mecha principal central-direita (assinatura do Goku!)
      drawGoldenLock(
        [
          [-rx * 0.08, -R * 0.08],
          [rx * 0.02, -R * 0.82],
          [rx * 0.48, -R * 1.24],
          [rx * 0.58, -R * 0.58],
          [rx * 0.48, -R * 0.08],
          [rx * 0.18, R * 0.04],
          [-rx * 0.08, -R * 0.08],
        ],
        hi,
        bright,
        rich
      );

      // Mecha secundária alta direita
      drawGoldenLock(
        [
          [rx * 0.34, -R * 0.1],
          [rx * 0.62, -R * 0.62],
          [rx * 0.94, -R * 0.92],
          [rx * 0.88, -R * 0.36],
          [rx * 0.72, R * 0.02],
          [rx * 0.52, 0],
          [rx * 0.34, -R * 0.1],
        ],
        hi,
        bright,
        deep
      );

      // Franja frontal icônica caindo levemente sobre a testa
      drawGoldenLock(
        [
          [-rx * 0.58, -R * 0.16],
          [-rx * 0.46, R * 0.14],
          [-rx * 0.28, R * 0.32],
          [-rx * 0.14, R * 0.06],
          [-rx * 0.04, -R * 0.16],
          [-rx * 0.32, -R * 0.24],
          [-rx * 0.58, -R * 0.16],
        ],
        hi,
        bright,
        deep
      );

      drawGoldenLock(
        [
          [rx * 0.02, -R * 0.18],
          [rx * 0.16, R * 0.12],
          [rx * 0.28, R * 0.26],
          [rx * 0.36, R * 0.04],
          [rx * 0.52, -R * 0.14],
          [rx * 0.28, -R * 0.24],
          [rx * 0.02, -R * 0.18],
        ],
        hi,
        bright,
        rich
      );

      // Brilho especular central suave unificando o topo
      const gloss = ctx.createRadialGradient(rx * 0.14, -R * 0.55, R * 0.04, rx * 0.1, -R * 0.45, R * 0.65);
      gloss.addColorStop(0, "rgba(255, 255, 255, 0.55)");
      gloss.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = gloss;
      ctx.beginPath();
      ctx.arc(rx * 0.14, -R * 0.55, R * 0.65, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      break;
    }
  }

  ctx.restore();
}

/** Headset musical 2.5D quando o Spotify estiver tocando */
function drawMusicHeadset25D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  R: number,
  t: number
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

  // Nota musical sutil flutuando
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
  const cy = height * 0.56;
  // Raio base R proporcional ao tamanho do palco (superelipse 2*1.14 R × 2*0.88 R)
  const R = Math.min(width, height) * 0.245;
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

  // 1. Camada traseira de cabelo/coroa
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
    effectivePitch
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

  // 7. Headset musical Spotify (quando tocando música)
  if (frame.musicVibing) {
    drawMusicHeadset25D(ctx, 0, 0, rx, ry, R, t);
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
