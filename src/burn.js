/* ── Theme switch: paper burn (to dark) and freeze (to light) ──
   The old page is eaten away from the toggle, the new theme showing
   through the hole: going dark it catches fire and burns, going light it
   ices over and the frost clears it away. Built to hold 60fps on a laptop
   GPU:

   - The hole is one ragged polygon that only ever grows: a burn front
     (broad lobes, finer tongues, a jagged edge) or a freeze front (rounder,
     with sharp crystal arms). It is a clip-path on
     ::view-transition-new(root), animated through ~40 keyframes that the
     browser interpolates itself.
   - Everything that makes it look like fire or ice is one WebGL pass, read
     off the clip animation's own clock so it sits exactly on the cut.
     Fire: a brown heat stain running ahead, a charred black rim still
     glowing in spots, the hot front with flickering tongues, a flare where
     it caught. Ice: frost veins creeping ahead, a rim of pale faceted ice
     with glints, a hard white freezing line, a cold bloom where it started.
     Sparks and ash, or glints and snow, are GPU points. The canvas is its
     own view-transition group, above both pages.
   - The animation ends the moment the hole covers the screen (a clip-path
     far bigger than the viewport is still work for the compositor), and the
     GL context and its compiled shaders are kept between switches; warm()
     builds them before the first click (theme.js calls it on hover). */
const DURATION = 2700 // ms for the front to reach the far corner (1400, then 2100: both felt rushed)
const TAIL = 500 // the last sparks and ash fade after the page is gone
const N = 144 // points on the front (the shader's u_r holds them)
const K = 40 // clip-path keyframes
const TAU = Math.PI * 2
const S = 0.5 // effect canvas px per CSS px

const hash = (i, s) => {
  const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453
  return v - Math.floor(v)
}

/* How each front is shaped. `lobes` are waves around the circle (they can
   pull the edge in), `spikes` are narrow arms that only push it out, `rim` is
   the px of char / ice between the hole and the front line (same formula as
   the shader's `cw`). */
const STYLES = {
  fire: {
    lobes: [[2, 0.09], [3, 0.075], [5, 0.06], [7, 0.045], [11, 0.03], [17, 0.02], [29, 0.012]],
    spikes: [],
    jag: (th, t, jp, jq) => 1.8 * Math.sin(53 * th + jp + 6 * t) + 1.2 * Math.sin(89 * th + jq - 4 * t),
    reach: (t) => 0.03 * t + 0.97 * t ** 1.85, // slow to catch, then it runs
    rim: (th, t, seed, grow) =>
      (5 + 4 * (0.5 + 0.5 * Math.sin(41 * th + seed + 3 * t)) + 4 * (0.5 + 0.5 * Math.sin(67 * th - seed - 5 * t))) * grow,
  },
  ice: {
    lobes: [[3, 0.05], [5, 0.04], [8, 0.03], [13, 0.02]],
    spikes: [[6, 0.16], [9, 0.1], [14, 0.07]], // crystal arms reaching ahead of the frost
    jag: (th, t, jp, jq) => 2.6 * (Math.abs(Math.sin(31 * th + jp + 2 * t)) - 0.5) + 1.4 * Math.sin(97 * th + jq - 3 * t),
    reach: (t) => 0.08 * t + 0.92 * t ** 1.6, // takes hold faster, spreads more evenly
    rim: (th, t, seed, grow) =>
      (6 + 6 * (0.5 + 0.5 * Math.sin(37 * th + seed + 2 * t)) + 5 * (0.5 + 0.5 * Math.sin(73 * th - seed - 3 * t))) * grow,
  },
}

function makeFront(x, y, st) {
  const seed = Math.random() * TAU
  const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  // each wave drifts a little as the front moves
  const harm = st.lobes.map(([k, a], i) => ({ k, a, p: hash(i, seed) * TAU, w: (hash(i, seed + 7) - 0.5) * 2.4 }))
  const arms = st.spikes.map(([k, a], i) => ({ k, a, p: hash(i + 40, seed) * TAU, w: (hash(i + 40, seed + 7) - 0.5) * 0.8 }))
  const amp = harm.reduce((s, h) => s + h.a, 0) // only lobes pull the edge in
  const end = far / (1 - amp) + 90 // by t = 1 every point is past the farthest corner
  const R = (t) => end * st.reach(t)
  const cos = new Float32Array(N), sin = new Float32Array(N)
  for (let i = 0; i < N; i++) { cos[i] = Math.cos((i / N) * TAU); sin[i] = Math.sin((i / N) * TAU) }
  const jp = hash(91, seed) * TAU, jq = hash(92, seed) * TAU

  const frames = []
  let prev = new Float32Array(N)
  for (let f = 0; f <= K; f++) {
    const t = f / K
    const rr = R(t)
    const out = new Float32Array(N)
    for (let i = 0; i < N; i++) {
      const th = (i / N) * TAU
      let s = 1
      for (const h of harm) s += h.a * Math.sin(h.k * th + h.p + h.w * t)
      for (const h of arms) s += h.a * (0.5 + 0.5 * Math.sin(h.k * th + h.p + h.w * t)) ** 8
      // a ragged edge, not a smooth flower (kept off the first spark)
      const jag = st.jag(th, t, jp, jq) * Math.min(1, rr / 40)
      out[i] = Math.max(prev[i], rr * s + jag) // the hole never shrinks
    }
    frames.push(out)
    prev = out
  }

  // When does the hole cover the screen? Along every edge of the polygon, the
  // chord's nearest point must be past the screen's edge in that direction.
  const exit = (c, s) => Math.min(
    c > 1e-6 ? (innerWidth - x) / c : c < -1e-6 ? -x / c : Infinity,
    s > 1e-6 ? (innerHeight - y) / s : s < -1e-6 ? -y / s : Infinity,
  )
  const MARGIN = 10 // the rim reaches a few px inside the hole
  const need = new Float32Array(N)
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N, m = ((i + 0.5) / N) * TAU
    need[i] = Math.max(exit(cos[i], sin[i]), exit(Math.cos(m), Math.sin(m)), exit(cos[j], sin[j])) + MARGIN
  }
  const chord = Math.cos(Math.PI / N)
  const reach = (r) => {
    let g = Infinity
    for (let i = 0; i < N; i++) g = Math.min(g, (Math.min(r[i], r[(i + 1) % N]) * chord) / need[i])
    return g // >= 1: covered
  }
  let cover = 1
  const shown = [frames[0]]
  for (let f = 1; f <= K; f++) {
    const g1 = reach(frames[f])
    if (g1 < 1) { shown.push(frames[f]); continue }
    const g0 = reach(frames[f - 1])
    const k = Math.min(1, Math.max(0.05, (1 - g0) / (g1 - g0)))
    const last = frames[f - 1].map((v, i) => v + (frames[f][i] - v) * k)
    // one more pass of the coverage test on the interpolated frame; else take the whole step
    if (reach(last) >= 1) { shown.push(last); cover = (f - 1 + k) / K } else { shown.push(frames[f]); cover = f / K }
    break
  }

  const buf = new Float32Array(N)
  return {
    x, y, cos, sin, seed, rim: st.rim,
    // the hole at time t, exactly as the browser interpolates the keyframes
    at(t) {
      const u = Math.min(1, Math.max(0, t)) * K
      const f = Math.min(K - 1, Math.floor(u)), k = u - f
      const a = frames[f], b = frames[f + 1]
      for (let i = 0; i < N; i++) buf[i] = a[i] + (b[i] - a[i]) * k
      return buf
    },
    // t at which the hole covers the whole screen: the animation stops there
    cover,
    keyframes: shown.map((r, j) => ({
      clipPath: `polygon(${Array.from(r, (v, i) => `${(x + cos[i] * v).toFixed(1)}px ${(y + sin[i] * v).toFixed(1)}px`).join(',')})`,
      offset: Math.min(1, j / K / cover),
    })),
  }
}

const FULL_VERT = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

// shared by both effects: inputs, noise, and where this pixel sits against the front
const FRAG_HEAD = `#version 300 es
precision highp float;
uniform vec2 u_res;    // canvas px
uniform float u_scale; // canvas px per CSS px
uniform vec2 u_c;      // where it started, CSS px
uniform vec4 u_r[36];  // the hole's radius at 144 angles, CSS px
uniform float u_t, u_time, u_grow, u_seed;
out vec4 o;
const float TAU = 6.2831853;
float rad(int i) { i = i >= 144 ? i - 144 : i; return u_r[i >> 2][i & 3]; }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
`
const FRAG_EDGE = `
  vec2 p = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y) / u_scale;
  vec2 d = p - u_c;
  float r = length(d);
  vec2 dir = d / max(r, 0.001); // angle-periodic noise input: no seam where the angle wraps
  float th = atan(d.y, d.x);
  if (th < 0.0) th += TAU;
  float u = th / TAU * 144.0;
  float fi = floor(u);
  int i0 = int(fi);
  float D = r - mix(rad(i0), rad(i0 + 1), u - fi); // px outside the hole's edge
`

const FIRE_FRAG = `${FRAG_HEAD}
void main() {${FRAG_EDGE}
  vec3 col = vec3(0.0);
  float a = 0.0;
  // the char: 5–13px of black paper between the hole and the flame (STYLES.fire.rim in JS)
  float cw = (5.0 + 4.0 * (0.5 + 0.5 * sin(41.0 * th + u_seed + 3.0 * u_t)) + 4.0 * (0.5 + 0.5 * sin(67.0 * th - u_seed - 5.0 * u_t))) * u_grow;
  float inner = -1.5 - 3.0 * noise(dir * 70.0 + u_seed); // crumbling edge, a little over the new page: no seam
  if (D > inner && D < cw + 240.0) {
    if (D < cw) {
      // charred paper, still smouldering in spots
      float ember = smoothstep(0.62, 0.92, noise(dir * 140.0 + vec2(D * 0.35, u_time * 1.7)));
      col = mix(vec3(0.075, 0.045, 0.03), vec3(0.95, 0.32, 0.06), ember * 0.8);
      a = 1.0;
    } else {
      // brown heat stain running ahead of the flame, mottled
      float s = 0.5 * exp(-(D - cw) / 42.0) * (0.7 + 0.6 * noise(p * 0.035)) * u_grow;
      col = vec3(0.36, 0.19, 0.07) * s;
      a = s;
    }
    // the burning front: a hot line, flickering tongues licking outward
    float x = D - cw;
    float len = (7.0 + 20.0 * pow(noise(dir * 26.0 + vec2(u_time * 5.0, u_seed)), 2.0)) * u_grow;
    float flame = x > 0.0 ? exp(-x / max(len, 1.0)) : exp(-x * x / 6.0);
    float core = exp(-x * x / 2.2);
    float flick = 0.85 + 0.15 * sin(u_time * 31.0 + th * 9.0);
    vec3 e = min(vec3(1.0, 0.42, 0.08) * flame * 0.9 * flick + vec3(1.0, 0.9, 0.68) * core, vec3(1.0));
    float ea = max(e.r, max(e.g, e.b));
    col = e + (1.0 - ea) * col;
    a = ea + (1.0 - ea) * a;
  }
  // where it caught: a flare that fades as the fire spreads
  float fl = clamp(1.0 - u_t / 0.18, 0.0, 1.0) * exp(-r * r / 2400.0);
  a = clamp(a + fl * 0.85, 0.0, 1.0);
  col = min(col + vec3(1.0, 0.7, 0.35) * fl, vec3(a));
  o = vec4(col, a);
}`

const ICE_FRAG = `${FRAG_HEAD}
vec2 hash2(vec2 p) {
  return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453);
}
// ice facets: distance to the nearest facet border, and that facet's id (0..1)
vec2 facets(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float d1 = 8.0, d2 = 8.0;
  vec2 id = vec2(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y));
    vec2 c = g + hash2(i + g) - f;
    float dd = dot(c, c);
    if (dd < d1) { d2 = d1; d1 = dd; id = i + g; } else if (dd < d2) d2 = dd;
  }
  return vec2(sqrt(d2) - sqrt(d1), hash(id));
}
void main() {${FRAG_EDGE}
  vec3 col = vec3(0.0);
  float a = 0.0;
  // the ice: 6–17px of frozen page between the hole and the freezing line (STYLES.ice.rim in JS)
  float cw = (6.0 + 6.0 * (0.5 + 0.5 * sin(37.0 * th + u_seed + 2.0 * u_t)) + 5.0 * (0.5 + 0.5 * sin(73.0 * th - u_seed - 3.0 * u_t))) * u_grow;
  float inner = -2.0 - 3.0 * noise(dir * 60.0 + u_seed); // a little over the new page: no seam
  if (D > inner && D < cw + 200.0) {
    if (D < cw) {
      // pale ice cut into facets, brighter along their seams, a glint here and there
      vec2 f = facets(p * 0.085 + u_seed);
      float seam = 1.0 - smoothstep(0.0, 0.12, f.x);
      float depth = clamp(D / max(cw, 1.0), 0.0, 1.0);
      vec3 ice = mix(vec3(0.80, 0.90, 0.98), vec3(0.56, 0.72, 0.89), f.y * 0.6 + depth * 0.3);
      ice = mix(ice, vec3(1.0), seam * 0.7);
      float glint = step(0.93, f.y) * (0.5 + 0.5 * sin(u_time * 9.0 + f.y * 60.0));
      ice = min(ice + glint * 0.5, vec3(1.0));
      a = 0.94;
      col = ice * a;
    } else {
      // frost creeping ahead: fine needles pointing outward, thinning with distance
      float xs = D - cw;
      float n = 0.55 * noise(dir * 38.0 + vec2(r * 0.012, u_seed)) + 0.45 * noise(p * 0.09);
      float vein = pow(1.0 - abs(2.0 * n - 1.0), 6.0);
      float s = (0.16 + 0.7 * vein) * exp(-xs / 55.0) * u_grow;
      col = vec3(0.78, 0.9, 1.0) * s;
      a = s;
    }
    // the freezing line: a hard white edge with a cold blue haze ahead of it
    float x = D - cw;
    float core = exp(-x * x / 2.0);
    float haze = x > 0.0 ? exp(-x / 16.0) * 0.35 : 0.0;
    vec3 e = min(vec3(0.92, 0.97, 1.0) * core + vec3(0.45, 0.7, 1.0) * haze, vec3(1.0));
    float ea = max(e.r, max(e.g, e.b));
    col = e + (1.0 - ea) * col;
    a = ea + (1.0 - ea) * a;
  }
  // where it started: a cold bloom that fades as the frost spreads
  float fl = clamp(1.0 - u_t / 0.18, 0.0, 1.0) * exp(-r * r / 2400.0);
  a = clamp(a + fl * 0.8, 0.0, 1.0);
  col = min(col + vec3(0.75, 0.9, 1.0) * fl, vec3(a));
  o = vec4(col, a);
}`

// kind: 0 spark, 1 ash, 2 ice glint, 3 snowflake
const DOT_VERT = `#version 300 es
in vec2 a_pos;  // CSS px
in vec4 a_p;    // size, life left (1..0), kind, angle
uniform vec2 u_view;
uniform float u_scale;
out vec4 v_p;
void main() {
  v_p = a_p;
  vec2 c = a_pos / u_view * 2.0 - 1.0;
  gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
  float k = a_p.z;
  float px = k < 0.5 ? a_p.x * (0.5 + a_p.y) * 2.6 : k < 1.5 ? a_p.x * 1.6 : k < 2.5 ? a_p.x * 3.2 : a_p.x * 1.8;
  gl_PointSize = max(1.0, px * u_scale);
}`

const DOT_FRAG = `#version 300 es
precision mediump float;
in vec4 v_p;
out vec4 o;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float k = v_p.y;
  float kind = v_p.z;
  if (kind < 0.5) {
    // a spark, cooling from yellow to red
    float a = smoothstep(0.5, 0.0, length(q)) * k;
    o = vec4(mix(vec3(0.9, 0.18, 0.02), vec3(1.0, 0.86, 0.5), k) * a, a * 0.9);
  } else if (kind < 1.5) {
    // a flake of ash, turning as it drifts
    float c = cos(v_p.w), s = sin(v_p.w);
    vec2 r = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
    float a = step(abs(r.x), 0.45) * step(abs(r.y), 0.26) * 0.78 * k;
    o = vec4(vec3(0.13, 0.11, 0.1) * a, a);
  } else if (kind < 2.5) {
    // a glint off the ice: a small four-point star that flares and goes out
    vec2 b = abs(q);
    float star = smoothstep(0.16, 0.0, length(q))
      + 0.7 * (exp(-b.x * 38.0) * smoothstep(0.5, 0.0, b.y) + exp(-b.y * 38.0) * smoothstep(0.5, 0.0, b.x));
    float a = min(1.0, star) * sin(k * 3.14159);
    o = vec4(vec3(0.86, 0.95, 1.0) * a, a);
  } else {
    // a snowflake, soft and round
    float a = smoothstep(0.5, 0.12, length(q)) * min(1.0, k * 2.5) * 0.85;
    o = vec4(vec3(0.95, 0.97, 1.0) * a, a);
  }
}`

function program(gl, vs, fs) {
  const p = gl.createProgram()
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type)
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
    gl.attachShader(p, s)
  }
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p))
  return p
}

const MAX_DOTS = 400

// The canvas, its context and the compiled programs live across switches
let G = null, failed = false
function gpu() {
  if (G && !G.gl.isContextLost()) return G
  if (failed) return null
  const cv = document.createElement('canvas')
  cv.className = 'theme-burn'
  cv.setAttribute('aria-hidden', 'true')
  const gl = cv.getContext('webgl2', { premultipliedAlpha: true, antialias: false, depth: false, stencil: false })
  if (!gl) { failed = true; return null }
  let fire, ice, dots
  try {
    fire = program(gl, FULL_VERT, FIRE_FRAG)
    ice = program(gl, FULL_VERT, ICE_FRAG)
    dots = program(gl, DOT_VERT, DOT_FRAG)
  } catch {
    failed = true
    return null
  }
  const U = (p, n) => gl.getUniformLocation(p, n)
  const front = (p) => ({ p, res: U(p, 'u_res'), scale: U(p, 'u_scale'), c: U(p, 'u_c'), r: U(p, 'u_r'), t: U(p, 'u_t'), time: U(p, 'u_time'), grow: U(p, 'u_grow'), seed: U(p, 'u_seed') })
  const fx = { fire: front(fire), ice: front(ice) }
  const du = { view: U(dots, 'u_view'), scale: U(dots, 'u_scale') }
  const emptyVao = gl.createVertexArray()
  const dotVao = gl.createVertexArray()
  const dotBuf = gl.createBuffer()
  const dotData = new Float32Array(MAX_DOTS * 6)
  gl.bindVertexArray(dotVao)
  gl.bindBuffer(gl.ARRAY_BUFFER, dotBuf)
  gl.bufferData(gl.ARRAY_BUFFER, dotData.byteLength, gl.DYNAMIC_DRAW)
  const aPos = gl.getAttribLocation(dots, 'a_pos'), aP = gl.getAttribLocation(dots, 'a_p')
  gl.enableVertexAttribArray(aPos)
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 24, 0)
  gl.enableVertexAttribArray(aP)
  gl.vertexAttribPointer(aP, 4, gl.FLOAT, false, 24, 8)
  gl.bindVertexArray(null)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA) // premultiplied
  gl.clearColor(0, 0, 0, 0)
  // one tiny draw with each program, so the driver finishes compiling now and not on the first frame
  cv.width = cv.height = 1
  gl.viewport(0, 0, 1, 1)
  gl.bindVertexArray(emptyVao)
  for (const p of [fire, ice]) { gl.useProgram(p); gl.drawArrays(gl.TRIANGLES, 0, 3) }
  gl.useProgram(dots)
  gl.bindVertexArray(dotVao)
  gl.drawArrays(gl.POINTS, 0, 1)
  gl.bindVertexArray(null)
  gl.clear(gl.COLOR_BUFFER_BIT)
  G = { cv, gl, fx, dots, du, emptyVao, dotVao, dotBuf, dotData }
  return G
}

/** Builds the GL context and shaders ahead of the first switch (cheap if already built) */
export function warm() { gpu() }

const onScreen = (px, py) => px > -10 && py > -10 && px < innerWidth + 10 && py < innerHeight + 10

function effectLayer(front, kind) {
  const { x, y, cos, sin, seed, cover, rim } = front
  const g = gpu()
  if (!g) return null
  const { cv, gl, dots, du, emptyVao, dotVao, dotBuf, dotData } = g
  const fu = g.fx[kind]
  const ice = kind === 'ice'
  const w = Math.ceil(innerWidth * S), h = Math.ceil(innerHeight * S)
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h }
  gl.viewport(0, 0, w, h)
  gl.clear(gl.COLOR_BUFFER_BIT)

  const parts = [] // { x, y, vx, vy, life, max, size, kind, a, va }
  let raf = 0, last = 0, t0 = 0, clock = null

  // fire: sparks off the flame, ash off the crumbling edge
  const spawnFire = (r, t, grow) => {
    for (let n = 0; n < 5 && parts.length < MAX_DOTS; n++) {
      const i = (Math.random() * N) | 0
      const rc = r[i] + rim((i / N) * TAU, t, seed, grow)
      const px = x + cos[i] * rc, py = y + sin[i] * rc
      if (!onScreen(px, py)) continue
      const sp = 30 + Math.random() * 70
      parts.push({
        x: px, y: py, vx: cos[i] * sp + (Math.random() - 0.5) * 40, vy: sin[i] * sp * 0.6 - 50 - Math.random() * 80,
        life: 0, max: 0.4 + Math.random() * 0.55, size: 0.7 + Math.random() * 1.5, kind: 0, a: 0, va: 0,
      })
    }
    if (Math.random() < 0.6 && parts.length < MAX_DOTS) {
      const i = (Math.random() * N) | 0
      const px = x + cos[i] * r[i], py = y + sin[i] * r[i]
      if (onScreen(px, py)) {
        parts.push({
          x: px, y: py, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 40,
          life: 0, max: 0.8 + Math.random() * 0.6, size: 2 + Math.random() * 3.5, kind: 1, a: Math.random() * TAU, va: (Math.random() - 0.5) * 8,
        })
      }
    }
  }
  // ice: glints flashing on the freezing line, snow shaken loose ahead of it
  const spawnIce = (r, t, grow) => {
    for (let n = 0; n < 3 && parts.length < MAX_DOTS; n++) {
      const i = (Math.random() * N) | 0
      const rc = r[i] + rim((i / N) * TAU, t, seed, grow) * Math.random()
      const px = x + cos[i] * rc, py = y + sin[i] * rc
      if (!onScreen(px, py)) continue
      parts.push({
        x: px, y: py, vx: cos[i] * 12, vy: sin[i] * 12,
        life: 0, max: 0.3 + Math.random() * 0.5, size: 1.2 + Math.random() * 1.6, kind: 2, a: 0, va: 0,
      })
    }
    if (Math.random() < 0.7 && parts.length < MAX_DOTS) {
      const i = (Math.random() * N) | 0
      const rc = r[i] + rim((i / N) * TAU, t, seed, grow) + Math.random() * 30
      const px = x + cos[i] * rc, py = y + sin[i] * rc
      if (onScreen(px, py)) {
        parts.push({
          x: px, y: py, vx: (Math.random() - 0.5) * 24, vy: 8 + Math.random() * 26,
          life: 0, max: 1 + Math.random() * 0.7, size: 1.4 + Math.random() * 2.2, kind: 3, a: 0, va: 0,
        })
      }
    }
  }
  const spawn = ice ? spawnIce : spawnFire

  const draw = (now) => {
    if (!t0) t0 = now
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016)
    last = now
    // follow the clip animation's own clock, so the effect sits exactly on the cut
    const ms = clock?.currentTime ?? now - t0
    const t = Math.min(1, ms / DURATION)
    const grow = Math.min(1, t * 14) // the rim and front build up from the first moment
    const r = front.at(t)

    if (t < cover - 0.12) spawn(r, t, grow)
    let n = 0
    const damp = Math.exp(-3 * dt)
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i]
      q.life += dt
      if (q.life > q.max) { parts.splice(i, 1); continue }
      if (q.kind === 0) { q.vx += (Math.random() - 0.5) * 260 * dt; q.vy -= 60 * dt } // sparks rise and dart
      else if (q.kind === 1) { q.vx += (Math.random() - 0.5) * 120 * dt; q.vy -= 18 * dt; q.a += q.va * dt } // ash drifts, turning
      else if (q.kind === 2) { q.vx *= damp; q.vy *= damp } // glints barely move
      else { q.vx += (Math.random() - 0.5) * 70 * dt; q.vy += 14 * dt } // snow sways as it falls
      q.x += q.vx * dt; q.y += q.vy * dt
      const o = n * 6
      dotData[o] = q.x; dotData[o + 1] = q.y
      dotData[o + 2] = q.size; dotData[o + 3] = 1 - q.life / q.max; dotData[o + 4] = q.kind; dotData[o + 5] = q.a
      n++
    }

    gl.viewport(0, 0, cv.width, cv.height)
    gl.clear(gl.COLOR_BUFFER_BIT)
    if (t < cover) {
      gl.useProgram(fu.p)
      gl.uniform2f(fu.res, cv.width, cv.height)
      gl.uniform1f(fu.scale, S)
      gl.uniform2f(fu.c, x, y)
      gl.uniform4fv(fu.r, r)
      gl.uniform1f(fu.t, t)
      gl.uniform1f(fu.time, (now - t0) / 1000)
      gl.uniform1f(fu.grow, grow)
      gl.uniform1f(fu.seed, seed)
      gl.bindVertexArray(emptyVao)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    if (n) {
      gl.useProgram(dots)
      gl.uniform2f(du.view, innerWidth, innerHeight)
      gl.uniform1f(du.scale, S)
      gl.bindVertexArray(dotVao)
      gl.bindBuffer(gl.ARRAY_BUFFER, dotBuf)
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, dotData, 0, n * 6)
      gl.drawArrays(gl.POINTS, 0, n)
    }
    gl.bindVertexArray(null)
    raf = requestAnimationFrame(draw)
  }

  return {
    el: cv,
    start: (anim) => { clock = anim; raf = requestAnimationFrame(draw) },
    stop: () => {
      cancelAnimationFrame(raf)
      gl.clear(gl.COLOR_BUFFER_BIT) // so its next switch doesn't open on this one's last frame
      cv.remove()
    },
  }
}

/** Eats the old page away from (x, y) with fire or ice; `apply` switches the theme inside the view transition */
function swap(kind, x, y, apply) {
  const front = makeFront(x, y, STYLES[kind])
  const fx = effectLayer(front, kind) // null without WebGL2: the page still clears away, just without the effect
  const ms = Math.round(DURATION * front.cover)
  const vt = document.startViewTransition(() => {
    apply()
    if (fx) document.body.appendChild(fx.el) // only in the new state: its own group, on top
  })
  vt.ready.then(() => {
    const root = document.documentElement
    const anim = root.animate(front.keyframes, {
      duration: ms, easing: 'linear', fill: 'forwards', pseudoElement: '::view-transition-new(root)',
    })
    if (!fx) return
    // the effect layer outlives the page by a moment, so the last sparks or snow fade instead of vanishing
    root.animate([{ opacity: 1 }, { opacity: 1, offset: ms / (ms + TAIL) }, { opacity: 0 }], {
      duration: ms + TAIL, easing: 'linear', pseudoElement: '::view-transition-new(theme-burn)',
    })
    fx.start(anim)
  }).catch(() => {})
  vt.finished.finally(() => fx?.stop())
}

/** To dark: the page catches fire at (x, y) and burns away */
export const burn = (x, y, apply) => swap('fire', x, y, apply)
/** To light: the page freezes from (x, y) and the frost clears it away */
export const freeze = (x, y, apply) => swap('ice', x, y, apply)
