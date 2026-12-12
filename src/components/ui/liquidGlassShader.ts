/**
 * Shader WebGL2 óptico leve inspirado em `bilalgursen/liquid-glass`.
 * Renderiza refração Fresnel, aberração cromática sutil nas bordas da cápsula SDF
 * e brilho especular cáustico acompanhando o ponteiro.
 *
 * Projetado para consumo ~0% em repouso (24/7): o loop só executa enquanto o botão
 * está em hover/press (e desacelera ~260ms ao sair do ponteiro).
 */

const VERTEX_SHADER_SRC = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2( 3.0, -1.0),
  vec2(-1.0,  3.0)
);
out vec2 vUv;
void main() {
  vec2 p = POS[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_SRC = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform vec2 uPointer;
uniform float uHover;
uniform float uPress;
uniform vec3 uTint;

float sdRoundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

void main() {
  vec2 res = max(uResolution, vec2(1.0));
  vec2 px = (vUv - 0.5) * res;
  vec2 halfSize = res * 0.5;
  float radius = min(halfSize.x, halfSize.y);

  float d = sdRoundedBox(px, halfSize - vec2(1.0), max(radius - 1.0, 1.0));
  if (d > 0.5) {
    fragColor = vec4(0.0);
    return;
  }

  // Distância normalizada a partir da borda interna da lente
  float edgeDist = clamp(-d / max(min(res.x, res.y) * 0.42, 4.0), 0.0, 1.0);
  float rim = pow(1.0 - edgeDist, 2.8);

  // Normal aproximada da cápsula para refração direcional e dispersão R/G/B
  vec2 n = normalize(px / max(halfSize, vec2(1.0)) + vec2(0.0001));
  float fresnel = pow(1.0 - edgeDist, 3.6);

  // Caustica especular seguindo o ponteiro com swell ao pressionar
  vec2 ptrPx = (uPointer - 0.5) * res;
  float distPtr = length(px - ptrPx) / max(length(res) * 0.55, 1.0);
  float caustic = exp(-distPtr * distPtr * (5.2 - uPress * 1.8)) * (0.32 + uPress * 0.25);

  // Menisco superior (luz vinda do topo da tela/notch)
  float topSheen = smoothstep(0.55, -0.85, n.y) * pow(1.0 - edgeDist, 1.7) * 0.42;

  // Aberração cromática sutil nas extremidades esquerda/direita da lente
  vec3 chromatic = vec3(
    smoothstep(-0.2, 0.9, n.x) * 0.22,
    0.10,
    smoothstep(0.2, -0.9, n.x) * 0.24
  ) * fresnel;

  vec3 specColor = mix(vec3(1.0), uTint, 0.32);
  vec3 col = specColor * (caustic + topSheen) + mix(uTint, vec3(1.0), 0.55) * rim * 0.26 + chromatic;

  float alpha = clamp((caustic * 0.85 + topSheen * 0.72 + rim * 0.34 + fresnel * 0.22) * uHover, 0.0, 0.62);
  fragColor = vec4(col, alpha);
}
`;

export interface LiquidGlassCanvasHandle {
  updateTargets: (pointerX: number, pointerY: number, hover: number, press: number) => void;
  setTint: (rgb: [number, number, number]) => void;
  dispose: () => void;
}

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function parseRgbTriplet(rgbString: string): [number, number, number] {
  const parts = rgbString
    .split(",")
    .map((p) => Number.parseFloat(p.trim()))
    .filter((n) => Number.isFinite(n));
  if (parts.length >= 3) {
    return [
      Math.min(1, Math.max(0, parts[0] / 255)),
      Math.min(1, Math.max(0, parts[1] / 255)),
      Math.min(1, Math.max(0, parts[2] / 255)),
    ];
  }
  return [1, 1, 1];
}

/**
 * Inicializa o renderer WebGL2 sob demanda em um canvas específico.
 * Retorna `null` silenciosamente quando WebGL2 não está disponível (ex.: JSDOM ou GPU sem suporte),
 * permitindo fallback automático para o vidro óptico em CSS.
 */
export function mountLiquidGlassWebGL(
  canvas: HTMLCanvasElement,
  initialTint: [number, number, number]
): LiquidGlassCanvasHandle | null {
  if (typeof WebGL2RenderingContext === "undefined") {
    return null;
  }
  let gl: WebGL2RenderingContext | null = null;
  try {
    gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: true,
      premultipliedAlpha: false,
      powerPreference: "low-power",
      preserveDrawingBuffer: false,
    });
  } catch {
    return null;
  }
  if (!gl) return null;

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  const uRes = gl.getUniformLocation(program, "uResolution");
  const uPtr = gl.getUniformLocation(program, "uPointer");
  const uHover = gl.getUniformLocation(program, "uHover");
  const uPress = gl.getUniformLocation(program, "uPress");
  const uTint = gl.getUniformLocation(program, "uTint");

  let disposed = false;
  let rafId: number | null = null;
  let tint: [number, number, number] = initialTint;

  // Estado com suavização spring-like (sem gastar CPU quando converge)
  let curX = 0.5;
  let curY = 0.35;
  let curHover = 0;
  let curPress = 0;

  let targetX = 0.5;
  let targetY = 0.35;
  let targetHover = 0;
  let targetPress = 0;

  const drawFrame = () => {
    rafId = null;
    if (disposed || !gl) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    curX += (targetX - curX) * 0.24;
    curY += (targetY - curY) * 0.24;
    curHover += (targetHover - curHover) * 0.22;
    curPress += (targetPress - curPress) * 0.28;

    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    if (curHover > 0.008) {
      gl.useProgram(program);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform2f(uRes, w, h);
      gl.uniform2f(uPtr, curX, 1.0 - curY);
      gl.uniform1f(uHover, curHover);
      gl.uniform1f(uPress, curPress);
      gl.uniform3f(uTint, tint[0], tint[1], tint[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    const settled =
      Math.abs(targetX - curX) < 0.004 &&
      Math.abs(targetY - curY) < 0.004 &&
      Math.abs(targetHover - curHover) < 0.006 &&
      Math.abs(targetPress - curPress) < 0.006;

    if (!settled) {
      rafId = window.requestAnimationFrame(drawFrame);
    }
  };

  const kick = () => {
    if (disposed || rafId !== null) return;
    rafId = window.requestAnimationFrame(drawFrame);
  };

  return {
    updateTargets(pointerX: number, pointerY: number, hover: number, press: number) {
      targetX = pointerX;
      targetY = pointerY;
      targetHover = hover;
      targetPress = press;
      kick();
    },
    setTint(rgb: [number, number, number]) {
      tint = rgb;
      if (curHover > 0.01) kick();
    },
    dispose() {
      disposed = true;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (gl) {
        gl.deleteProgram(program);
      }
    },
  };
}
