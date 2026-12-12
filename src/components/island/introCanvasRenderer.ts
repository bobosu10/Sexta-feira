import { MINI_MASCOT_AGENTS, type MiniAgentSpec } from "@/components/mascot/MiniMascotSquad";

export const INTRO_PILL_WIDTH = 420;
export const INTRO_PILL_HEIGHT = 120;
export const COMPACT_PILL_WIDTH = 264;
export const COMPACT_PILL_HEIGHT = 48;

export interface MiniPetAnimState {
  /** 0 = invisível, 1 = totalmente visível */
  alpha: number;
  /** 0 = ponto de saída próximo ao pet principal, 1 = encaixado no lado direito */
  walkProgress: number;
  /** 0 = repouso sem pezinhos, 1 = caminhando com pezinhos/mãozinhas */
  strideAlpha: number;
  /** Pequeno impacto elástico ao aterrissar no lado direito */
  landBounce: number;
  /** Tamanho atual em px (19 na pista → 16 no repouso compacto) */
  size: number;
}

export interface IntroSceneState {
  pillWidth: number;
  pillHeight: number;
  /** Intensidade do glow central/envolvente (0..1) */
  glowAlpha: number;
  glowScale: number;
  /** Opacidade global da nuvem de estrelas 3D (0..1) */
  sparkleAlpha: number;
  /** Expansão radial das estrelas (0.85..1.18) */
  sparkleSpread: number;
  /** Pet principal */
  petAlpha: number;
  petX: number;
  petY: number;
  petSize: number;
  petScaleX: number;
  petScaleY: number;
  petRotate: number; // radianos
  /** 1 = sorrindo (^ ^), 0 = olhos abertos redondos (• •) */
  eyeSmile: number;
  /** 0 = olhos abertos, 1 = olhos fechados (piscada suave) */
  eyeBlink: number;
  gazeX: number; // -1..1
  gazeY: number; // -1..1
  /** Mãozinhas flutuantes */
  leftHandScale: number;
  rightHandScale: number;
  /** Ângulo do aceno da mão direita em radianos */
  rightHandWave: number;
  /** Bolha expressiva (...) no topo esquerdo (0..1) */
  bubbleScale: number;
  /** 0 = intro aberta, 1 = encaixado no modo compacto */
  dockProgress: number;
  /** Texto "Sexta-Feira" aparecendo no dock final (0..1) */
  labelAlpha: number;
  labelOffsetX: number;
  /** Os 4 mini-pets coloridos (Núcleo, Treinos, Agenda, Financeiro) */
  minis: [MiniPetAnimState, MiniPetAnimState, MiniPetAnimState, MiniPetAnimState];
}

export interface StarParticle {
  angle: number;
  radiusNorm: number;
  yJitter: number;
  size: number;
  speed: number;
  twinklePhase: number;
  twinkleSpeed: number;
  tint: string;
}

const STAR_TINTS = ["#FFFFFF", "#FFFFFF", "#EDE9FE", "#DDD6FE", "#C4B5FD", "#F5F3FF"];

/**
 * Gera uma nuvem elíptica determinística de ~76 micro-estrelas em órbita 3D
 * (sem Math.random para ficar sempre equilibrada e reproduzível).
 */
export function createStarfield(count = 76): StarParticle[] {
  const stars: StarParticle[] = [];
  for (let i = 0; i < count; i++) {
    // Sequência áurea para distribuição orgânica uniforme sem buracos
    const golden = (i * 2.399963229728653) % (Math.PI * 2);
    const ringBand = 0.56 + ((i * 37) % 100) / 100 * 0.54;
    const yJitter = (((i * 53) % 100) / 100 - 0.5) * 18;
    const size = 0.65 + ((i * 29) % 100) / 100 * 1.15;
    const speed = 0.14 + ((i * 17) % 100) / 100 * 0.16;
    const twinklePhase = ((i * 71) % 100) / 100 * Math.PI * 2;
    const twinkleSpeed = 2.0 + ((i * 43) % 100) / 100 * 2.6;
    const tint = STAR_TINTS[i % STAR_TINTS.length];
    stars.push({
      angle: golden,
      radiusNorm: ringBand,
      yJitter,
      size,
      speed,
      twinklePhase,
      twinkleSpeed,
      tint,
    });
  }
  return stars;
}

export function createInitialIntroScene(): IntroSceneState {
  const makeMini = (): MiniPetAnimState => ({
    alpha: 0,
    walkProgress: 0,
    strideAlpha: 0,
    landBounce: 0,
    size: 19,
  });

  return {
    pillWidth: INTRO_PILL_WIDTH,
    pillHeight: INTRO_PILL_HEIGHT,
    glowAlpha: 0,
    glowScale: 0.82,
    sparkleAlpha: 0,
    sparkleSpread: 0.88,
    petAlpha: 0,
    petX: INTRO_PILL_WIDTH / 2,
    petY: INTRO_PILL_HEIGHT / 2 + 8,
    petSize: 64,
    petScaleX: 0.88,
    petScaleY: 0.88,
    petRotate: 0,
    eyeSmile: 1,
    eyeBlink: 0,
    gazeX: 0,
    gazeY: 0,
    leftHandScale: 0,
    rightHandScale: 0,
    rightHandWave: -0.58,
    bubbleScale: 0,
    dockProgress: 0,
    labelAlpha: 0,
    labelOffsetX: -6,
    minis: [makeMini(), makeMini(), makeMini(), makeMini()],
  };
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawStarsPass(
  ctx: CanvasRenderingContext2D,
  stars: StarParticle[],
  scene: IntroSceneState,
  timeSec: number,
  frontPass: boolean
) {
  if (scene.sparkleAlpha <= 0.005) return;

  const cx = scene.petX;
  const cy = scene.petY;
  const rxBase = 114 * scene.sparkleSpread;
  const ryBase = 36 * scene.sparkleSpread;
  const tilt = -0.14; // ~ -8 graus como na referência visual 1
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);

  ctx.save();
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    const theta = s.angle + timeSec * s.speed;
    const z = Math.sin(theta); // -1 = atrás do pet, +1 = na frente do pet
    if (frontPass ? z < 0 : z >= 0) continue;

    const lx = Math.cos(theta) * rxBase * s.radiusNorm;
    const ly = z * ryBase * s.radiusNorm + s.yJitter * scene.sparkleSpread;

    const px = cx + lx * cosT - ly * sinT;
    const py = cy + lx * sinT + ly * cosT;

    // Suaviza estrelas muito perto do núcleo para destacar o contorno do pet
    const distNorm = Math.hypot((px - cx) / 48, (py - cy) / 34);
    if (distNorm < 0.88) continue;

    const twinkle = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(timeSec * s.twinkleSpeed + s.twinklePhase));
    const depthAlpha = frontPass ? 0.68 + 0.32 * z : 0.34 + 0.24 * (1 + z);
    const alpha = scene.sparkleAlpha * twinkle * depthAlpha;
    if (alpha <= 0.02) continue;

    const r = s.size * (frontPass ? 0.92 + 0.22 * z : 0.72 + 0.14 * (1 + z));

    ctx.globalAlpha = alpha;
    ctx.fillStyle = s.tint;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawMainPet(ctx: CanvasRenderingContext2D, scene: IntroSceneState, timeSec: number) {
  if (scene.petAlpha <= 0.005) return;

  // Respiração orgânica contínua suavizada conforme entra no dock
  const breathAmp = 1 - scene.dockProgress * 0.65;
  const breathY = Math.sin(timeSec * 2.5) * 1.45 * breathAmp;
  const breathScaleY = 1 + Math.sin(timeSec * 2.5) * 0.014 * breathAmp;
  const breathScaleX = 1 / Math.sqrt(breathScaleY);

  // Mesma proporção do SVG viewBox="0 0 120 100" com width={size * 1.18}, height={size}
  const unitScale = (scene.petSize * 1.18) / 120;

  ctx.save();
  ctx.globalAlpha = scene.petAlpha;
  ctx.translate(scene.petX, scene.petY + breathY);

  // Halo suave imediato ao redor do corpo branco
  const localGlowAlpha = (0.55 - scene.dockProgress * 0.25) * scene.petAlpha;
  if (localGlowAlpha > 0.01) {
    const rOuter = scene.petSize * (0.98 - scene.dockProgress * 0.25);
    const aura = ctx.createRadialGradient(0, 0, scene.petSize * 0.1, 0, 0, rOuter);
    aura.addColorStop(0, `rgba(255, 255, 255, ${0.28 * localGlowAlpha})`);
    aura.addColorStop(0.42, `rgba(139, 92, 246, ${0.52 * localGlowAlpha})`);
    aura.addColorStop(1, "rgba(139, 92, 246, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, rOuter, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sombra elíptica sutil abaixo do corpo (em coordenadas 120x100)
  ctx.save();
  ctx.scale(unitScale, unitScale);
  ctx.translate(-60, -50);
  ctx.fillStyle = `rgba(139, 92, 246, ${0.28 * (1 - scene.dockProgress * 0.2)})`;
  ctx.beginPath();
  ctx.ellipse(60, 89 - breathY * 0.35, 23 * scene.petScaleX, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Grupo transformado do corpo + mãos + rosto + bolha
  ctx.rotate(scene.petRotate);
  ctx.scale(
    unitScale * scene.petScaleX * breathScaleX,
    unitScale * scene.petScaleY * breathScaleY
  );
  ctx.translate(-60, -50);

  // Gradiente compartilhado das mãos
  const handGrad = ctx.createRadialGradient(54, 42, 1, 60, 50, 56);
  handGrad.addColorStop(0, "#FFFFFF");
  handGrad.addColorStop(1, "#DFDCEB");

  // Mãozinha esquerda redondinha (referência visual 2)
  if (scene.leftHandScale > 0.02) {
    ctx.save();
    ctx.translate(16.5, 67);
    ctx.scale(scene.leftHandScale, scene.leftHandScale);
    ctx.fillStyle = "#FFFFFF";
    ctx.shadowColor = "rgba(168, 85, 247, 0.45)";
    ctx.shadowBlur = 8 * unitScale;
    ctx.beginPath();
    ctx.arc(0, 0, 8.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Mãozinha direita em cápsula acenando (referência visual 2)
  if (scene.rightHandScale > 0.02) {
    ctx.save();
    ctx.translate(97, 50);
    ctx.rotate(scene.rightHandWave);
    ctx.scale(scene.rightHandScale, scene.rightHandScale);
    ctx.fillStyle = "#FFFFFF";
    ctx.shadowColor = "rgba(168, 85, 247, 0.45)";
    ctx.shadowBlur = 8 * unitScale;
    drawRoundedRectPath(ctx, -2, -5.6, 22, 11.2, 5.6);
    ctx.fill();
    ctx.restore();
  }

  // Corpo squircle branco macio (estilo Poro minimalista)
  const bodyGrad = ctx.createRadialGradient(52, 34, 4, 60, 50, 52);
  bodyGrad.addColorStop(0, "#FFFFFF");
  bodyGrad.addColorStop(0.68, "#F5F4FC");
  bodyGrad.addColorStop(1, "#DFDBF0");

  ctx.save();
  ctx.shadowColor = `rgba(139, 92, 246, ${0.46 * (1 - scene.dockProgress * 0.45)})`;
  ctx.shadowBlur = (16 - scene.dockProgress * 8) * unitScale;

  // Topinho fofinho Poro
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(52, 24);
  ctx.quadraticCurveTo(56, 17, 61, 23);
  ctx.quadraticCurveTo(65, 18, 68, 24);
  ctx.closePath();
  ctx.fill();

  // Squircle principal
  drawRoundedRectPath(ctx, 25, 22, 70, 56, 27);
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.restore();

  // Reflexo colorido suave na base do corpo (rim light roxo)
  const rimGrad = ctx.createRadialGradient(60, 74, 2, 60, 70, 44);
  rimGrad.addColorStop(0, "rgba(139, 92, 246, 0.44)");
  rimGrad.addColorStop(0.55, "rgba(196, 181, 253, 0.14)");
  rimGrad.addColorStop(1, "rgba(139, 92, 246, 0)");
  drawRoundedRectPath(ctx, 25, 22, 70, 56, 27);
  ctx.fillStyle = rimGrad;
  ctx.fill();

  // Brilho especular suave no topo
  ctx.fillStyle = "rgba(255, 255, 255, 0.68)";
  ctx.beginPath();
  ctx.ellipse(53, 31, 18, 5.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Borda iluminada
  drawRoundedRectPath(ctx, 25.75, 22.75, 68.5, 54.5, 26.25);
  ctx.strokeStyle = `rgba(216, 180, 254, ${0.58 - scene.dockProgress * 0.1})`;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Bochechas sutis
  ctx.fillStyle = "rgba(139, 92, 246, 0.16)";
  ctx.beginPath();
  ctx.ellipse(40, 57, 5, 2.6, 0, 0, Math.PI * 2);
  ctx.ellipse(80, 57, 5, 2.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // ================= OLHOS COM MORPHING CONTÍNUO (ZERO CORTE) =================
  const gx = scene.gazeX * 3.2;
  const gy = scene.gazeY * 2.1;
  const openness = Math.max(0, 1 - scene.eyeBlink); // 1 = aberto, 0 = fechado

  ctx.save();
  ctx.translate(gx, gy);

  const eyeCenters = [47, 73];
  for (let i = 0; i < eyeCenters.length; i++) {
    const ex = eyeCenters[i];
    const ey = 50.5;

    if (scene.eyeSmile > 0.02) {
      // Arco sorridente contínuo que suaviza até linha na piscada/morph
      const smileAlpha = Math.min(1, scene.eyeSmile * 1.15);
      const archLift = 8.8 * scene.eyeSmile * openness;
      ctx.save();
      ctx.globalAlpha *= smileAlpha;
      ctx.strokeStyle = "#171422";
      ctx.lineWidth = 4.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(ex - 6, ey + 2.2);
      ctx.quadraticCurveTo(ex, ey + 2.2 - archLift, ex + 6, ey + 2.2);
      ctx.stroke();
      ctx.restore();
    }

    if (scene.eyeSmile < 0.98) {
      // Olho redondo glossy que abre/fecha continuamente com openness e (1 - eyeSmile)
      const roundMix = 1 - scene.eyeSmile;
      const ry = Math.max(0.9, 5.5 * openness * roundMix);
      const rx = 4.4 * (0.75 + 0.25 * openness) * Math.min(1, roundMix * 1.15);

      ctx.save();
      ctx.globalAlpha *= Math.min(1, roundMix * 1.25);
      ctx.fillStyle = "#161321";
      ctx.beginPath();
      ctx.ellipse(ex, ey - 0.5, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Ponto de brilho especular nos olhos quando suficientemente abertos
      if (openness > 0.45 && roundMix > 0.45) {
        ctx.fillStyle = `rgba(255, 255, 255, ${0.9 * openness * roundMix})`;
        ctx.beginPath();
        ctx.arc(ex - 1.4, ey - 2.4, 1.45, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
  ctx.restore();

  // ================= BOLHA EXPRESSIVA (...) (REFERÊNCIA 3) =================
  if (scene.bubbleScale > 0.02) {
    ctx.save();
    ctx.translate(34, 27);
    ctx.scale(scene.bubbleScale, scene.bubbleScale);

    ctx.fillStyle = "#38BDF8";
    ctx.strokeStyle = "#06060B";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 10.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 3 pontinhos com onda animada contínua
    for (let d = 0; d < 3; d++) {
      const dx = (d - 1) * 4.4;
      const wave = Math.sin(timeSec * 10 - d * 1.1);
      const dy = wave * 1.1;
      const dr = 1.35 + Math.max(0, wave) * 0.28;
      ctx.fillStyle = "#0A1424";
      ctx.beginPath();
      ctx.arc(dx, dy, dr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Evita aviso de variável caso handGrad seja usado futuramente
  void handGrad;
  ctx.restore();
}

function drawMiniPet(
  ctx: CanvasRenderingContext2D,
  agent: MiniAgentSpec,
  mini: MiniPetAnimState,
  index: number,
  scene: IntroSceneState,
  timeSec: number
) {
  if (mini.alpha <= 0.005) return;

  // Grade 2x2 alinhada exatamente ao lado direito da pílula (em qualquer pillWidth!)
  const col = index % 2; // 0 = esquerda, 1 = direita
  const row = Math.floor(index / 2); // 0 = cima, 1 = baixo

  // No modo compacto (264x48 com border 1px → conteúdo 262x46): col 0 = 220 (w - 44), col 1 = 242 (w - 22)
  const targetX = col === 0 ? scene.pillWidth - 44 : scene.pillWidth - 22;
  const rowSpread = 11 - scene.dockProgress * 2; // 11px na intro → 9px exato no compacto
  const innerCenterY = (scene.pillHeight - 2) / 2;
  const targetY = innerCenterY + (row === 0 ? -rowSpread : rowSpread);

  // Ponto de partida próximo ao pet principal à esquerda
  const startX = 104 + col * 10;
  const startY = innerCenterY + (row === 0 ? -6 : 6);

  const p = mini.walkProgress;
  const baseX = startX + (targetX - startX) * p;
  const baseY = startY + (targetY - startY) * p;

  // Física parabólica contínua de caminhada (4 passinhos elásticos com amortecimento no pouso)
  const steps = 4;
  const strideWave = Math.sin(p * Math.PI * steps);
  const hopEnv = Math.sin(p * Math.PI); // 0 no início e 0 no final
  const hopHeight = Math.abs(strideWave) * (1 - p * 0.35) * 9.5 * mini.strideAlpha;
  const landSquash = mini.landBounce * 0.16;

  // Squash & stretch sincronizado com cada passo + pouso final
  const stretchFromHop = (hopHeight / 9.5) * 0.1;
  const impactMoment = Math.max(0, 1 - Math.abs(strideWave) * 3.5) * hopEnv * 0.09 * mini.strideAlpha;
  const scaleY = 1 + stretchFromHop - impactMoment - landSquash;
  const scaleX = 1 / Math.sqrt(Math.max(0.75, scaleY));

  // Leve inclinação para frente + gingado de caminhada
  const waddle = Math.cos(p * Math.PI * steps) * 0.15 * mini.strideAlpha;
  const forwardLean = 0.08 * hopEnv * mini.strideAlpha;
  const idleFloat =
    (1 - mini.strideAlpha) *
    (1 - scene.dockProgress * 0.5) *
    Math.sin(timeSec * 2.5 + index * 0.9) *
    0.8;

  const drawX = baseX;
  const drawY = baseY - hopHeight + idleFloat;

  // Mesma proporção do MiniMascotSquad: viewBox="0 0 60 52", width={size * 1.14}, height={size}
  const unitScale = (mini.size * 1.14) / 60;

  ctx.save();
  ctx.globalAlpha = mini.alpha;

  // Sombra/rastro colorido no chão (encolhe quando sobe no salto!)
  const shadowScale = 1 - (hopHeight / 9.5) * 0.35;
  const glowR = mini.size * (0.72 + mini.strideAlpha * 0.18) * shadowScale;
  const miniAura = ctx.createRadialGradient(baseX, baseY + 3, 1, baseX, baseY + 3, glowR);
  miniAura.addColorStop(0, `rgba(${agent.rgb}, ${0.52 - scene.dockProgress * 0.12})`);
  miniAura.addColorStop(1, `rgba(${agent.rgb}, 0)`);
  ctx.fillStyle = miniAura;
  ctx.beginPath();
  ctx.arc(baseX, baseY + 3, glowR, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(drawX, drawY);
  ctx.rotate(waddle + forwardLean);
  ctx.scale(unitScale * scaleX, unitScale * scaleY);
  ctx.translate(-30, -26);

  // Gradientes do mini-pet (idênticos ao MiniMascotSquad)
  const bodyGrad = ctx.createRadialGradient(25, 16, 2, 30, 26, 24);
  bodyGrad.addColorStop(0, "#FFFFFF");
  bodyGrad.addColorStop(0.68, "#F2F1FA");
  bodyGrad.addColorStop(1, agent.rimHex);

  const rimGrad = ctx.createRadialGradient(30, 40, 1, 30, 36, 24);
  rimGrad.addColorStop(0, `rgba(${agent.rgb}, 0.62)`);
  rimGrad.addColorStop(1, `rgba(${agent.rgb}, 0)`);

  // Pezinhos alternados durante a caminhada
  if (mini.strideAlpha > 0.03) {
    const stride = Math.sin(p * Math.PI * steps * 2);
    ctx.save();
    ctx.globalAlpha *= mini.strideAlpha;
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = `rgba(${agent.rgb}, 0.72)`;
    ctx.lineWidth = 1.0;

    // Pé esquerdo
    ctx.beginPath();
    ctx.ellipse(22.5 + stride * 2.2, 42.5 - Math.max(0, stride) * 3.2, 4.3, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pé direito (em oposição de fase)
    ctx.beginPath();
    ctx.ellipse(37.5 - stride * 2.2, 42.5 - Math.max(0, -stride) * 3.2, 4.3, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Mãozinhas balançando durante a caminhada (recolhem ao pousar no repouso)
  if (mini.strideAlpha > 0.03) {
    const armSwing = Math.sin(p * Math.PI * steps * 2) * 2.6;
    ctx.save();
    ctx.globalAlpha *= mini.strideAlpha;
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = `rgba(${agent.rgb}, 0.55)`;
    ctx.lineWidth = 0.9;

    ctx.beginPath();
    ctx.arc(9.5, 32 + armSwing, 4.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(50.5, 32 - armSwing, 4.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Topinho fofo Poro
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(25, 12);
  ctx.quadraticCurveTo(28, 7, 30.5, 11.5);
  ctx.quadraticCurveTo(33, 8, 35, 12);
  ctx.closePath();
  ctx.fill();

  // Corpo squircle + rim light + contorno colorido
  drawRoundedRectPath(ctx, 13, 11, 34, 29, 13.5);
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.fillStyle = rimGrad;
  ctx.fill();

  drawRoundedRectPath(ctx, 13.75, 11.75, 32.5, 27.5, 12.75);
  ctx.strokeStyle = `rgba(${agent.rgb}, 0.78)`;
  ctx.lineWidth = 1.45;
  ctx.stroke();

  // Olhinhos (olham levemente à direita durante a caminhada e centralizam ao pousar)
  const lookShift = mini.strideAlpha * 1.6;
  ctx.fillStyle = "#161321";
  ctx.beginPath();
  ctx.ellipse(24 + lookShift, 25.5, 2.5, 3.1, 0, 0, Math.PI * 2);
  ctx.ellipse(36 + lookShift, 25.5, 2.5, 3.1, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
  ctx.beginPath();
  ctx.arc(23.2 + lookShift, 24.4, 0.9, 0, Math.PI * 2);
  ctx.arc(35.2 + lookShift, 24.4, 0.9, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Renderiza 1 frame completo da intro em 60–120fps sem alocações pesadas.
 */
export function drawIntroScene(
  ctx: CanvasRenderingContext2D,
  scene: IntroSceneState,
  stars: StarParticle[],
  timeSec: number
) {
  ctx.clearRect(0, 0, INTRO_PILL_WIDTH, INTRO_PILL_HEIGHT);

  // 1. Glow ambiente luminoso ao redor do pet (respiração suave)
  if (scene.glowAlpha > 0.005) {
    const pulse = 1 + Math.sin(timeSec * 2.1) * 0.045;
    const rx = 128 * scene.glowScale * pulse;
    const ry = 76 * scene.glowScale * pulse;

    ctx.save();
    ctx.translate(scene.petX, scene.petY);
    ctx.scale(1, ry / rx);
    const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, rx);
    halo.addColorStop(0, `rgba(255, 255, 255, ${0.22 * scene.glowAlpha})`);
    halo.addColorStop(0.28, `rgba(139, 92, 246, ${0.42 * scene.glowAlpha})`);
    halo.addColorStop(0.62, `rgba(168, 85, 247, ${0.14 * scene.glowAlpha})`);
    halo.addColorStop(1, "rgba(139, 92, 246, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 2. Plano traseiro da nuvem 3D de partículas estelares
  drawStarsPass(ctx, stars, scene, timeSec, false);

  // 3. Os 4 mini-pets coloridos (aparecem somente na etapa final da caminhada)
  for (let i = 0; i < MINI_MASCOT_AGENTS.length; i++) {
    drawMiniPet(ctx, MINI_MASCOT_AGENTS[i], scene.minis[i], i, scene, timeSec);
  }

  // 4. Pet principal da Sexta-Feira
  drawMainPet(ctx, scene, timeSec);

  // 5. Plano frontal da nuvem 3D de partículas estelares (com parallax)
  drawStarsPass(ctx, stars, scene, timeSec, true);

  // 6. Texto "Sexta-Feira" entrando suavemente no encaixe final para handoff 100% contínuo
  if (scene.labelAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = scene.labelAlpha;
    ctx.fillStyle = "#F4F4F8";
    ctx.font =
      '500 12.5px "Plus Jakarta Sans", "Segoe UI Variable", "Segoe UI", system-ui, -apple-system, sans-serif';
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    // Posição exata do modo compacto: px-3 (12) + pet(32) + gap-2.5(10) = 54px
    ctx.fillText("Sexta-Feira", 54 + scene.labelOffsetX, (scene.pillHeight - 2) / 2 + 0.5);
    ctx.restore();
  }
}
