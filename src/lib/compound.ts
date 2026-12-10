/**
 * NYRYN Compound – Prúdy: WebGL2 port of the Figma shader fill (WGSL → GLSL ES 3.0, line by line).
 * Source: Figma file shader f039c8a8… version d2bed805 (main.ts, with the dark `mode`). The maths, uniform packing and
 * colour handling are identical; only the language changed. The Figma shader is static ("phase replaces time"),
 * so the loop animates `phase` 0→1, which is periodic in every term (cos/sin of phase·2π with integer multipliers),
 * so the loop is seamless.
 *
 * Usage: <canvas data-compound='{"c0":"#f3f4ff",...,"phase":0.23}'> – see PRESETS below.
 */

type RGB = { r: number; g: number; b: number };
export type CompoundParams = Record<string, number | RGB | { x: number; y: number }>;

const VERT = `#version 300 es
in vec2 pos; in vec2 uv0; out vec2 uv;
void main(){ uv = uv0; gl_Position = vec4(pos, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec4 C[5];
uniform vec4 Ua, Ub, Uc, Ud, Ue, Uf, Ug, Uh;
in vec2 uv; out vec4 outColor;

vec3 col(int i){ return C[i].rgb; }
float h11(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float h21(vec2 p0){ vec2 p = fract(p0 * vec2(123.34, 456.21)); p = p + dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), u.x), u.y); }
// WGSL mat2x2f(a,b,c,d) is column-major, same as GLSL mat2(a,b,c,d)
float fbm(vec2 p){ float a = 0.5; float s = 0.0; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++){ s += a * vn(p); p = m * p; a *= 0.5; } return s; }
float fbmD(vec2 p){ float a = 0.5; float s = 0.0; float n = 0.0; float dd = Uf.z * Uf.z; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++){ float w = 1.0; if (i >= 2) w = dd; s += a * w * vn(p); n += a * w; p = m * p; a *= 0.5; }
  return s / n * 0.94 + 0.03; }
mat2 rot(float a){ float c = cos(a); float s = sin(a); return mat2(c, s, -s, c); }
vec3 ramp(float t0){ float t = clamp(t0, 0.0, 1.0); float a = Ud.y;
  if (Uh.x > 0.5){ // dark: the dark base dominates, vivid colour lives in the streams, light only at the very top
    float td = pow(t, 1.25); vec3 acc = mix(col(3), col(4), a);
    if (td < 0.35) return mix(col(0), col(1), td / 0.35);
    if (td < 0.65) return mix(col(1), col(3), (td - 0.35) / 0.3);
    if (td < 0.88) return mix(col(3), acc, (td - 0.65) / 0.23);
    return mix(acc, col(2), (td - 0.88) / 0.12); }
  vec3 deep = mix(col(3), col(4), a * 0.85); vec3 peri = mix(col(1), col(3), 0.55);
  if (t < 0.18) return mix(deep, peri, t / 0.18);
  if (t < 0.38) return mix(peri, col(1), (t - 0.18) / 0.2);
  if (t < 0.58) return mix(col(1), col(0), (t - 0.38) / 0.2);
  if (t < 0.78) return mix(col(0), col(2), (t - 0.58) / 0.2);
  return mix(col(2), mix(col(2), col(1), 0.6), (t - 0.78) / 0.22); }
float spread(float v){ return clamp((v - 0.5) * 2.3 + 0.5, 0.0, 1.0); }
vec2 dirv(){ return vec2(cos(Ud.x), sin(Ud.x)); }

struct F { float a; float b; vec2 q; vec2 r; };
F liquid(vec2 p0){
  float form = Uc.y; float chaos = mix(1.0, 0.3, form) * Uc.z;
  vec2 d = dirv(); vec2 n = vec2(-d.y, d.x); vec2 p = p0 * Uc.w;
  vec2 pl = vec2(dot(p, d) * mix(1.0, 0.4, form), dot(p, n));
  vec2 L1 = Ub.xy; vec2 L2 = Ub.zw; float k = mix(1.3, 4.0, Uf.z) * chaos;
  vec2 q = vec2(fbmD(pl + L1), fbmD(pl + vec2(5.2, 1.3) - L1));
  vec2 r = vec2(fbmD(pl + k * q + vec2(1.7, 9.2) + L2 * 0.7), fbmD(pl + k * q + vec2(8.3, 2.8) - L2 * 0.7));
  float a = fbmD(pl + k * r + L1 * 0.3);
  float b = fbmD(pl * 1.05 + k * r.yx + vec2(3.1, -1.7) - L2 * 0.3);
  float th = Uc.x;
  a = mix(a, 0.5 + 0.42 * sin(pl.y * 1.2 + 3.0 * (a - 0.5) + th), form * 0.6);
  b = mix(b, 0.5 + 0.42 * sin(pl.y * 1.2 + 1.6 + 3.0 * (b - 0.5) - th), form * 0.6);
  return F(a, b, q, r); }
vec3 bondMix(vec3 c0, F f){
  float dd = abs(f.a - f.b);
  float meet = 1.0 - smoothstep(0.0, Ud.w * 0.05, dd);
  float glow = 1.0 - smoothstep(0.0, Ud.w * 0.22, dd);
  vec3 c = mix(c0, col(2), glow * Ud.z * 0.45);
  return mix(c, mix(col(2), col(3), 0.35 * Ud.y), meet * Ud.z * 0.7); }
vec3 streams(vec2 p){ F f = liquid(p); vec3 c = ramp(spread(f.a * 0.62 + f.b * 0.38));
  c = mix(c, mix(col(1), col(3), 0.5), smoothstep(0.55, 1.0, length(f.r)) * 0.25 * Ud.y); return bondMix(c, f); }
float hgt(vec2 p){ F f = liquid(p); return f.a * 0.7 + f.b * 0.3; }
vec3 softBg(vec2 p){ return ramp(clamp(0.5 + 0.55 * (fbm(p * 0.55 + Ub.xy * 0.25) - 0.5) * 2.0 + 0.18 * p.y, 0.0, 1.0)); }
vec3 liquidGlass(vec2 p){
  F f = liquid(p); float h = f.a * 0.7 + f.b * 0.3; float e = 0.006;
  vec2 g = vec2(hgt(p + vec2(e, 0.0)) - h, hgt(p + vec2(0.0, e)) - h) / e;
  vec2 off = g * 0.05 * Ue.x * Ue.y;
  vec3 c = softBg(p - off) * 0.5 + softBg(p - off * 1.3 + vec2(0.01, 0.0)) * 0.25 + softBg(p - off * 0.75 - vec2(0.0, 0.01)) * 0.25;
  vec3 n = normalize(vec3(-g * 0.35 * Ue.y, 1.0));
  vec3 H = normalize(normalize(vec3(-0.45, 0.6, 0.65)) + vec3(0.0, 0.0, 1.0));
  c += pow(max(dot(n, H), 0.0), 90.0) * 0.5 * Ud.z;
  c = mix(c, mix(col(1), col(3), 0.55), smoothstep(0.1, 1.2, length(g) * 0.1 * Ue.y) * 0.6 * Ud.y);
  return bondMix(c, f); }
vec2 blobH(vec2 p, F f, float many){
  float warp = Uc.z;
  vec2 w = p + (f.r - 0.5) * warp * 0.45 + (f.q - 0.5) * warp * 0.2;
  float s = 0.0; float m1 = 0.0; float m2 = 0.0;
  float N = Ue.z + many * 3.0; float th = Uc.x; float form = Uc.y; float ang = Ud.x;
  for (int i = 0; i < 9; i++){
    float fi = float(i); if (fi >= N) break;
    float k = 1.0 + (fi - 2.0 * floor(fi * 0.5));
    vec2 c = vec2(cos(th * k + fi * 2.4) * 0.7 + (fi - N * 0.5) * 0.22, sin(th + fi * 1.7) * 0.45 + 0.2 * cos(fi * 3.1));
    c = mix(c, vec2((fi - (N - 1.0) * 0.5) * mix(0.32, 0.2, many), 0.06 * sin(th + fi)), form * 0.8);
    c = rot(ang) * c;
    float an = ang + (1.0 - form) * (h11(fi * 7.3) - 0.5) * 1.2 + 0.3 * sin(th + fi);
    vec2 dd = rot(-an) * (w - c); dd.x = dd.x / Ue.w;
    float r = (0.25 + 0.15 * h11(fi * 3.7)) * Uc.w * mix(1.0, 0.62, many);
    float g = exp(-dot(dd, dd) / (r * r));
    s += g;
    if (g > m1){ m2 = m1; m1 = g; } else if (g > m2){ m2 = g; }
  }
  float bond = smoothstep(0.35, 0.9, m2 / max(m1, 0.0001)) * smoothstep(0.15, 0.5, m1 + m2);
  float sat = 0.75 + 1.1 * (1.0 - Uf.x);
  return vec2(1.0 - exp(-s * sat), bond); }
float sheetH(vec2 p, float many){ F f = liquid(p); return (f.a * 0.6 + f.b * 0.4) * 0.35 + blobH(p, f, many).x * Uf.y; }
vec3 blobSheet(vec2 p, int kind){
  float many = 0.0; if (kind == 3) many = 1.0;
  F f = liquid(p); vec2 bh = blobH(p, f, many); float hb = bh.x; float bond = bh.y;
  float blob = Uf.y; float relief = Ue.y; float accent = Ud.y;
  float H = (f.a * 0.6 + f.b * 0.4) * 0.35 + hb * blob; float e = 0.008;
  vec2 g = vec2(sheetH(p + vec2(e, 0.0), many) - H, sheetH(p + vec2(0.0, e), many) - H) / e;
  vec3 n = normalize(vec3(-g * 0.22 * relief, 1.0));
  vec3 L = normalize(vec3(-0.45, 0.6, 0.65)); vec3 Hv = normalize(L + vec3(0.0, 0.0, 1.0));
  float dif = dot(n, L); float spec = pow(max(dot(n, Hv), 0.0), 22.0); float wide = pow(max(dot(n, Hv), 0.0), 5.0);
  vec3 c = vec3(0.0);
  if (kind == 0){
    c = ramp(clamp(spread(f.a * 0.62 + f.b * 0.38) - hb * blob * 0.28, 0.0, 1.0));
    c = c * (0.84 + 0.22 * dif); c += spec * 0.14 * relief;
    c = mix(c, mix(col(3), col(4), accent * 0.6), hb * blob * 0.22 * accent); c = bondMix(c, f);
  } else if (kind == 2){
    c = ramp(clamp(0.62 - hb * blob * 0.42 + 0.25 * (spread(f.a) - 0.5), 0.0, 1.0));
    c = c * (0.78 + 0.3 * dif); c += spec * 0.22 * relief + wide * 0.05;
    c = mix(c, mix(col(1), col(3), 0.6), pow(1.0 - n.z, 2.0) * 0.55 * accent);
  } else {
    vec2 off = g * 0.05 * Ue.x * relief;
    c = softBg(p - off) * 0.5 + softBg(p - off * 1.3 + vec2(0.01, 0.0)) * 0.25 + softBg(p - off * 0.75 - vec2(0.0, 0.01)) * 0.25;
    c = mix(c, c * mix(col(1), col(3), 0.6) * 1.5, hb * blob * 0.75 * (0.4 + accent));
    float thick = smoothstep(0.3, 1.6, length(g) * 0.12 * relief) * smoothstep(0.05, 0.4, hb);
    c = mix(c, c * mix(col(3), col(4), 0.5 * accent) * 1.2, thick * 0.35);
    c += pow(hb, 4.0) * 0.12 * mix(col(2), col(1), 0.3);
    c += spec * 0.2 * relief + wide * 0.04;
    c = mix(c, mix(col(1), col(3), 0.5), smoothstep(0.2, 1.4, length(g) * 0.12 * relief) * 0.35 * accent);
    c = bondMix(c, f);
  }
  return mix(c, mix(col(2), col(3), 0.2 * accent), bond * Ud.z * 0.45); }
vec3 scene(vec2 p){
  int dir = int(Ua.z + 0.5); vec3 c;
  if (dir == 0) c = streams(p);
  else if (dir == 1) c = liquidGlass(p);
  else if (dir == 2) c = blobSheet(p, 0);
  else if (dir == 3) c = blobSheet(p, 1);
  else if (dir == 4) c = blobSheet(p, 2);
  else c = blobSheet(p, 3);
  bool dark = Uh.x > 0.5;
  vec3 mid = mix(col(0), col(2), 0.5); if (dark) mid = mix(col(0), col(1), 0.5);
  c = mix(mid, c, Uf.w);
  if (Ug.w > 0.0){ float m = 1.0 - smoothstep(Ug.z * 0.35, Ug.z, length(p - Ug.xy));
    vec3 calm = mix(col(0), col(2), 0.45 + 0.25 * p.y); if (dark) calm = mix(col(0), col(1), 0.35 + 0.2 * p.y);
    c = mix(c, calm, m * Ug.w); }
  return c; }
void main(){
  vec2 res = Ua.xy; float asp = res.x / max(res.y, 1.0);
  vec2 p = vec2((uv.x - 0.5) * 2.0 * asp, (0.5 - uv.y) * 2.0);
  vec3 c = scene(p);
  c = pow(max(c, vec3(0.0)), vec3(1.0 / 2.2));
  c += (h21(uv * res + 3.1) - 0.5) * Ua.w * 0.12;
  outColor = vec4(clamp(c, vec3(0.0), vec3(1.0)), 1.0);
}`;

const hex = (h: string): RGB => {
  const n = parseInt(h.replace("#", ""), 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
};

/** Same packing as the Figma render() (12 vec4 rows). `res` is the logical size the design was made at,
 *  so `grain` and the aspect behave as in Figma even when we render at a lower resolution. */
function pack(params: CompoundParams, W: number, H: number, phase: number): Float32Array {
  const num = (k: string, f: number) => { const v = Number(params[k]); return Number.isFinite(v) ? v : f; };
  const lin = (k: string, f: [number, number, number]) => {
    const c = (params[k] as RGB) || ({} as RGB);
    const ch = (v: number, fb: number) => Math.pow(Math.max(0, Number.isFinite(v) ? v : fb), 2.2);
    return [ch(c.r, f[0]), ch(c.g, f[1]), ch(c.b, f[2]), 1];
  };
  const asp = W / Math.max(H, 1), TAU = Math.PI * 2;
  const th = phase * TAU, fl = num("flow", 0.45) * 1.4;
  const cp = (params.calm as { x: number; y: number }) || { x: 30, y: 25 };
  let cx = Number(cp.x), cy = Number(cp.y);
  if (!Number.isFinite(cx)) cx = 30; if (!Number.isFinite(cy)) cy = 25;
  if (cx <= 1.0001 && cy <= 1.0001) { cx *= 100; cy *= 100; }
  const rows = [
    lin("c0", [0.953, 0.965, 0.98]), lin("c1", [0.788, 0.863, 0.961]), lin("c2", [1, 1, 1]),
    lin("c3", [0.561, 0.682, 1]), lin("c4", [0.184, 0.357, 1]),
    [W, H, num("variant", 0), num("grain", 0.25)],
    [fl * Math.cos(th), fl * Math.sin(th), fl * 0.7 * Math.cos(th + 2.1), fl * 0.7 * Math.sin(2 * th + 1)],
    [th, num("form", 0.3), num("warp", 0.8), num("scale", 0.9)],
    [num("angle", -20) * Math.PI / 180, num("accent", 0.35), num("bond", 0.8), num("bondW", 0.6)],
    [num("refr", 0.7), num("relief", 1), num("count", 4), num("stretch", 1.5)],
    [num("soft", 0.35), num("blob", 1), num("detail", 0.12), num("contrast", 1)],
    [(cx / 100 - 0.5) * 2 * asp, (0.5 - cy / 100) * 2, num("calmSize", 45) / 100 * 2, num("calmStrength", 0)],
    [num("mode", 0), 0, 0, 0],
  ];
  return new Float32Array(rows.flat());
}

/* ---- Colour families (Primitives). c0 base, c1 pale, c2 white, c3 mid, c4 accent – one family per instance. ---- */
const FAMILY = {
  ultramarine: { c0: hex("#f3f4ff"), c1: hex("#c9ccff"), c2: hex("#ffffff"), c3: hex("#7b6bff"), c4: hex("#4b3be0") },
  violet: { c0: hex("#f7f2ff"), c1: hex("#e3ccff"), c2: hex("#ffffff"), c3: hex("#a970f0"), c4: hex("#6e24b4") },
  teal: { c0: hex("#eef9f8"), c1: hex("#bfe9e4"), c2: hex("#ffffff"), c3: hex("#3fb5ad"), c4: hex("#07767a") },
};

/** Parameter sets read from the Figma shader instances (get_design_context). */
export const PRESETS: Record<string, CompoundParams> = {
  // AI orb (Story 3 chat header, AI card): 130:1441
  orb: {
    bondW: 0.6, contrast: 1, form: 0.34, scale: 0.9, grain: 0.25, accent: 0.5, bond: 0.8, calmSize: 45, soft: 0.3, mode: 0,
    stretch: 2.2, warp: 0.9, flow: 0.59, blob: 0, refr: 0.5, calmStrength: 0.34, detail: 0.12, count: 4, relief: 1,
    calm: { x: 50, y: 57.506629943847656 }, variant: 0, angle: -20, phase: 0.57,
    c0: { r: 0.9529411792755127, g: 0.95686274766922, b: 1 }, c1: { r: 0.7882353067398071, g: 0.8, b: 1 }, c2: { r: 1, g: 1, b: 1 },
    c3: { r: 0.48235294222831726, g: 0.41960784792900085, b: 1 }, c4: { r: 0.29411765933036804, g: 0.23137255012989044, b: 0.8784313797950745 },
  },
  // Hero › Path (110:87294)
  hero: {
    bondW: 0.6, contrast: 1, form: 0.52, scale: 0.9, grain: 0.25, accent: 0.5, bond: 0.8, calmSize: 68, soft: 0.3,
    stretch: 2.2, warp: 0.9, flow: 0.95, blob: 0, refr: 0.5, calmStrength: 0.44, detail: 0.08, count: 4, relief: 1,
    calm: { x: 8.2245512008667, y: 41.63768005371094 }, variant: 0, angle: 28, phase: 0.232,
    c0: { r: 0.9529411792755127, g: 0.95686274766922, b: 1 }, c1: { r: 0.7882353067398071, g: 0.8, b: 1 }, c2: { r: 1, g: 1, b: 1 },
    c3: { r: 0.48235294222831726, g: 0.41960784792900085, b: 1 }, c4: { r: 0.29411765933036804, g: 0.23137255012989044, b: 0.8784313797950745 },
  },
};
// Teams › Team visual backgrounds (130:2026): Marketing / Leadership / Options / Product use the hero set,
// Sales overrides phase, flow, form, angle and calm through data-params. Colour family comes from data-family.
PRESETS.team = { ...PRESETS.hero };
// CTA background (119:1041)
PRESETS.cta = {
  ...PRESETS.hero, form: 0.34, flow: 1.33, angle: -20, phase: 0.08, calmSize: 70, calmStrength: 0.42,
  calm: { x: 48.86901092529297, y: 34.00131607055664 }, detail: 0.12,
};
// Statement "Nyryn never does." orb (Stepper 1 · 110:88377): the AI orb set, full size
PRESETS.statement = { ...PRESETS.orb, phase: 0.42, calmStrength: 0.2, flow: 0.85, warp: 1.1 };
export const family = (name: keyof typeof FAMILY) => FAMILY[name];

/* ---------------------------------------------------------------------------------------------------------- */

const LOOP_SECONDS = 48;            // one full phase cycle
const MAX_RENDER_PX = 900 * 700;    // soft image: render at reduced resolution, the browser upscales smoothly

/* One shared WebGL2 context renders every compound canvas (browsers keep only ~16 live contexts per page, and
   the page has more shader canvases than that); each visible canvas gets the frame copied into its own 2D context. */
let shared: { canvas: HTMLCanvasElement; gl: WebGL2RenderingContext; locs: Record<string, WebGLUniformLocation | null> } | null = null;
function getShared() {
  if (shared) return shared;
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { antialias: false, premultipliedAlpha: true, alpha: true });
  if (!gl) throw new Error("webgl2");
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader");
    return s;
  };
  const p = gl.createProgram()!;
  gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.bindAttribLocation(p, 0, "pos"); gl.bindAttribLocation(p, 1, "uv0"); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "link");
  gl.useProgram(p);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 1, 1, -1, 1, 1, -1, 1, 0, 0, -1, 1, 0, 0, 1, -1, 1, 1, 1, 1, 1, 0]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
  const locs: Record<string, WebGLUniformLocation | null> = {};
  for (const n of ["C", "Ua", "Ub", "Uc", "Ud", "Ue", "Uf", "Ug", "Uh"]) locs[n] = gl.getUniformLocation(p, n);
  return (shared = { canvas, gl, locs });
}

class CompoundCanvas {
  ctx: CanvasRenderingContext2D;
  visible = false;
  phase0: number;
  speed: number;
  constructor(public canvas: HTMLCanvasElement, public params: CompoundParams) {
    getShared();
    this.ctx = canvas.getContext("2d")!;
    this.phase0 = Number(params.phase ?? 0.2);
    this.speed = Number(canvas.dataset.speed ?? 1);
  }
  resize() {
    const r = this.canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    let w = r.width * dpr, h = r.height * dpr;
    const k = Math.min(1, Math.sqrt(MAX_RENDER_PX / Math.max(1, w * h)));
    w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(h * k));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.logical = [r.width, r.height];
  }
  logical: [number, number] = [1, 1];
  draw(t: number) {
    const W = this.canvas.width, H = this.canvas.height;
    if (W < 2 || H < 2 || !this.canvas.offsetParent) return;          // hidden (e.g. the other breakpoint's layer)
    const { canvas, gl, locs } = getShared();
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const phase = this.phase0 + (t / LOOP_SECONDS) * this.speed;
    // design-space resolution: the grain hash and aspect use the CSS size (in design px), as Figma does
    const scale = 16 / parseFloat(getComputedStyle(document.documentElement).fontSize);
    const d = pack(this.params, this.logical[0] * scale, this.logical[1] * scale, phase);
    gl.viewport(0, 0, W, H);
    gl.uniform4fv(locs.C, d.subarray(0, 20));
    ["Ua", "Ub", "Uc", "Ud", "Ue", "Uf", "Ug", "Uh"].forEach((n, i) => gl.uniform4fv(locs[n], d.subarray(20 + i * 4, 24 + i * 4)));
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    this.ctx.clearRect(0, 0, W, H);
    this.ctx.drawImage(canvas, 0, 0);
  }
}

let started = false;
/** Finds every canvas[data-compound], renders it while visible. reduced motion → one still frame at the Figma phase. */
export function initCompound() {
  if (started) return; started = true;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const items: CompoundCanvas[] = [];
  document.querySelectorAll<HTMLCanvasElement>("canvas[data-compound]").forEach(cv => {
    const key = cv.dataset.compound!;
    let params: CompoundParams = PRESETS[key] ? { ...PRESETS[key] } : {};
    if (cv.dataset.params) params = { ...params, ...JSON.parse(cv.dataset.params) };
    if (cv.dataset.family) params = { ...params, ...family(cv.dataset.family as keyof typeof FAMILY) };
    try { items.push(new CompoundCanvas(cv, params)); } catch (e) { console.warn("compound shader", e); cv.classList.add("no-gl"); }
  });
  if (!items.length) return;
  const io = new IntersectionObserver(es => es.forEach(e => {
    const it = items.find(i => i.canvas === e.target); if (it) it.visible = e.isIntersecting;
  }), { rootMargin: "200px" });
  let last = 0, prev = 0;
  items.forEach(i => { i.resize(); io.observe(i.canvas); i.draw(0); i.canvas.classList.add("is-ready"); });
  addEventListener("resize", () => items.forEach(i => { i.resize(); i.draw(last); }));
  if (reduce) return;
  const loop = (now: number) => {
    // ~30 fps is plenty for a slow liquid and halves GPU time
    if (now - prev > 32) { prev = now; last = now / 1000; items.forEach(i => { if (i.visible) { i.resize(); i.draw(last); } }); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
