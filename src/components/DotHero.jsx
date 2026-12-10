import { useEffect, useRef } from 'react'
import { about, profile } from '../content'
import { store, subscribe } from '../scrollStore'
import { createProgram } from '../webgl/gl'

/** Words that brighten one by one as --q passes their threshold */
function Words({ text, from, to }) {
  const tokens = text.split(/\s+/)
  return tokens.map((w, i) => (
    <span key={i} className="w" style={{ '--a': (from + ((to - from) * i) / tokens.length).toFixed(3) }}>
      {w}{' '}
    </span>
  ))
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

const INK = '#0b0c0e'
const RED = '#b83a26'
const PORTRAIT = '/assets/portrait.webp' // 800×722 head-and-shoulders crop
const P_ASPECT = 800 / 722

let portraitPromise = null
function loadPortrait() {
  if (!portraitPromise) {
    portraitPromise = new Promise((resolve) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => resolve(null)
      img.src = PORTRAIT
    })
  }
  return portraitPromise
}

/**
 * Halftone: the portrait is cut into a hex grid of cells and every cell on
 * the subject becomes one dot whose size follows its darkness (plus a little
 * edge emphasis so eyes, nose and lips read). The flat grey backdrop gets no
 * dots. Gold pixels (the chain) are flagged for the accent colour.
 * Returns per-dot u, v (0..1 in the portrait box), size factor and gold flag.
 */
function halftonePortrait(img, cols) {
  const rows = Math.round(cols / P_ASPECT)
  const c = document.createElement('canvas')
  c.width = cols
  c.height = rows
  const x = c.getContext('2d', { willReadFrequently: true })
  x.imageSmoothingQuality = 'high'
  x.drawImage(img, 0, 0, cols, rows)
  const d = x.getImageData(0, 0, cols, rows).data
  const N = cols * rows
  const L = new Float32Array(N)
  for (let i = 0; i < N; i++) L[i] = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) / 255
  const l = (cx, cy) => L[Math.min(rows - 1, Math.max(0, cy)) * cols + Math.min(cols - 1, Math.max(0, cx))]

  const u = [], v = [], size = [], gold = []
  for (let cy = 0; cy < rows - 2; cy++) { // last rows are the crop edge
    for (let cx = 0; cx < cols; cx++) {
      const i = cy * cols + cx
      const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2]
      // backdrop is a neutral grey around (170,166,167): distance from it = "subject"
      const subject = smooth(18, 42, Math.hypot(r - 170, g - 166, b - 167))
      if (subject < 0.3) continue
      // contrast-stretched darkness: skin ≈ 0.15–0.4, shadows ≈ 0.6, hair/beard ≈ 1
      // then a curve so skin stays light and eyes/brows/beard carry the likeness
      const dark = Math.pow(Math.min(1, Math.max(0, (0.78 - L[i]) / 0.6)), 1.35)
      const gx = l(cx + 1, cy) - l(cx - 1, cy)
      const gy = l(cx, cy + 1) - l(cx, cy - 1)
      const edge = Math.min(1, Math.hypot(gx, gy) * 2.2)
      const fade = 1 - smooth(0.78, 0.98, cy / rows) // the shirt dissolves instead of ending on a hard edge
      // dot area ∝ ink, so the radius follows the square root
      const k = Math.sqrt(Math.min(1, dark * 0.92 + edge * 0.3)) * subject * fade
      if (k < 0.14) continue
      u.push((cx + 0.5 + (cy % 2) * 0.5) / cols)
      v.push((cy + 0.5) / rows)
      size.push(k)
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b)
      const sat = mx ? (mx - mn) / mx : 0
      const hue = mx === mn ? 0 : mx === r ? (60 * (g - b)) / (mx - mn) : 0
      gold.push(hue > 36 && hue < 62 && sat > 0.5 && mx > 150 ? 1 : 0)
    }
  }
  return { u, v, size, gold, count: u.length }
}

// ── Point renderer ─────────────────────────────────────────────
// Each dot is 4 floats: x, y (CSS px), size (CSS px), and alpha + 2 if red.
// WebGL draws all of them in one call; Canvas 2D is the fallback.
const POINT_VERT = `
attribute vec4 position;
uniform vec2 u_res;
uniform float u_dpr;
varying float v_red;
varying float v_a;
varying float v_size;
void main() {
  vec2 clip = position.xy / u_res * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
  gl_PointSize = max(1.0, position.z * u_dpr);
  v_size = gl_PointSize;
  v_red = step(1.5, position.w);
  v_a = position.w - 2.0 * v_red;
}
`
const POINT_FRAG = `
precision mediump float;
varying float v_red;
varying float v_a;
varying float v_size;
void main() {
  vec3 ink = vec3(0.043, 0.047, 0.055);
  vec3 red = vec3(0.722, 0.227, 0.149);
  // round, anti-aliased dots (tiny ones stay square so they don't vanish)
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float edge = 2.0 / max(v_size, 1.0);
  float cover = v_size < 2.5 ? 1.0 : 1.0 - smoothstep(1.0 - edge, 1.0, d);
  float a = v_a * cover;
  if (a <= 0.0) discard;
  gl_FragColor = vec4(mix(ink, red, v_red) * a, a);
}
`

function createRenderer(canvas) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false })
  if (gl) {
    try {
      const { program, u } = createProgram(gl, POINT_VERT, POINT_FRAG)
      const buf = gl.createBuffer()
      gl.useProgram(program)
      gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      gl.enableVertexAttribArray(0)
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      let cap = 0
      return {
        resize(w, h, dpr) {
          gl.useProgram(program)
          gl.viewport(0, 0, canvas.width, canvas.height)
          gl.uniform2f(u('u_res'), w, h)
          gl.uniform1f(u('u_dpr'), dpr)
        },
        draw(data, count) {
          // bind our own state every draw: robust if anything else touched the context
          gl.useProgram(program)
          gl.bindBuffer(gl.ARRAY_BUFFER, buf)
          gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0)
          gl.clearColor(0, 0, 0, 0)
          gl.clear(gl.COLOR_BUFFER_BIT)
          if (data.length !== cap) {
            cap = data.length
            gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW)
          } else {
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, data)
          }
          gl.drawArrays(gl.POINTS, 0, count)
        },
        destroy() {
          gl.deleteBuffer(buf)
          gl.deleteProgram(program)
        },
      }
    } catch { /* fall through to 2D */ }
  }
  const ctx = canvas.getContext('2d')
  let W = 0, H = 0, D = 1
  return {
    resize(w, h, dpr) { W = w; H = h; D = dpr },
    draw(data, count) {
      ctx.setTransform(D, 0, 0, D, 0, 0)
      ctx.clearRect(0, 0, W, H)
      for (let i = 0; i < count; i++) {
        const o = i * 4
        const w = data[o + 3]
        const isRed = w >= 1.5
        const a = isRed ? w - 2 : w
        if (a < 0.02) continue
        // fallback stays cheap: squares, no per-dot paths
        ctx.fillStyle = isRed ? RED : INK
        ctx.globalAlpha = a
        const s = data[o + 2]
        ctx.fillRect(data[o] - s / 2, data[o + 1] - s / 2, s, s)
      }
      ctx.globalAlpha = 1
    },
    destroy() {},
  }
}

/**
 * HERO + ABOUT — one pinned scene.
 * Dots spell the name and scatter away from the cursor. Scrolling swirls
 * them into a stippled portrait that tilts toward the pointer, carrying the
 * About copy; the portrait finally bursts as the next scene opens.
 * The loop only runs while the hero is on screen and sleeps when nothing moves.
 */
export default function DotHero() {
  const sectionRef = useRef(null)
  const canvasRef = useRef(null)

  useEffect(() => {
    const section = sectionRef.current
    const canvas = canvasRef.current
    const renderer = createRenderer(canvas)
    let out = new Float32Array(0) // packed dots for the renderer
    const reduced = store.reducedMotion

    let W = 0, H = 0, dpr = 1, n = 0, narrow = false, cols = 1
    // per particle: name target, portrait (u,v in box), tone, flags, motion
    let tx, ty, pu, pv, ptone, pgold, red, delay, arc, px, py, vx, vy, scatterX, scatterY
    let top = 0, len = 1
    let raf = 0, visible = true, built = false
    let lastM = -1
    const mouse = { x: -9999, y: -9999, moved: false }
    // React may unmount us while build() is still awaiting fonts/the photo
    let alive = true

    async function build() {
      try { await document.fonts.load('600 200px "Clash Display"') } catch { /* fall back to sans */ }
      const img = await loadPortrait()
      if (!alive) return
      W = window.innerWidth
      H = window.innerHeight
      narrow = W < 768
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(W * dpr)
      canvas.height = Math.round(H * dpr)
      renderer.resize(W, H, dpr)
      top = section.offsetTop
      len = Math.max(1, section.offsetHeight - H)

      // 1) the name, rasterised off-screen and sampled on a grid
      const off = document.createElement('canvas')
      off.width = W
      off.height = H
      const o = off.getContext('2d', { willReadFrequently: true })
      let fs = narrow ? W * 0.24 : Math.min(W * 0.165, H * 0.32)
      const setFont = () => {
        o.font = `600 ${fs}px "Clash Display", "Plus Jakarta Sans", sans-serif`
        o.letterSpacing = narrow ? '-0.05em' : '-0.02em'
      }
      setFont()
      const wMax = o.measureText('Jaishankar').width
      if (wMax > W * 0.94) { fs *= (W * 0.94) / wMax; setFont() }
      o.textAlign = 'center'
      o.textBaseline = 'middle'
      o.fillStyle = '#000'
      const cy = H * (narrow ? 0.44 : 0.46)
      o.fillText('Jaishankar', W / 2, cy - fs * 0.46)
      o.fillText('Reddy', W / 2, cy + fs * 0.5)
      const data = o.getImageData(0, 0, W, H).data
      const gap = narrow ? 3 : 4
      const pts = []
      for (let y = 0; y < H; y += gap)
        for (let x = 0; x < W; x += gap) if (data[(y * W + x) * 4 + 3] > 128) pts.push(x, y)
      const nameN = Math.max(1, pts.length / 2)

      // 2) the portrait halftone — one particle per dot
      cols = narrow ? 120 : 190
      const map = img ? halftonePortrait(img, cols) : null

      n = map ? map.count : narrow ? 6000 : 14000
      tx = new Float32Array(n); ty = new Float32Array(n)
      pu = new Float32Array(n); pv = new Float32Array(n); ptone = new Float32Array(n)
      pgold = new Uint8Array(n); red = new Uint8Array(n)
      delay = new Float32Array(n); arc = new Float32Array(n)
      vx = new Float32Array(n); vy = new Float32Array(n)
      scatterX = new Float32Array(n); scatterY = new Float32Array(n)
      if (out.length !== n * 4) out = new Float32Array(n * 4)
      const fresh = !px || px.length !== n
      if (fresh) { px = new Float32Array(n); py = new Float32Array(n) }

      for (let i = 0; i < n; i++) {
        // more particles than name samples: extras double up with a little jitter
        const k = (i % nameN) * 2
        tx[i] = (pts[k] ?? W / 2) + (Math.random() - 0.5) * gap * 0.9
        ty[i] = (pts[k + 1] ?? H / 2) + (Math.random() - 0.5) * gap * 0.9
        if (map) {
          pu[i] = map.u[i]
          pv[i] = map.v[i]
          ptone[i] = map.size[i]
          pgold[i] = map.gold[i]
        } else {
          pu[i] = Math.random(); pv[i] = Math.random(); ptone[i] = 0.5
        }
        red[i] = i % 17 === 0 ? 1 : 0
        delay[i] = Math.random()
        arc[i] = (Math.random() - 0.5) * 0.7
        const a = Math.random() * Math.PI * 2
        const dd = Math.max(W, H) * (0.6 + Math.random() * 0.6)
        scatterX[i] = W / 2 + Math.cos(a) * dd
        scatterY[i] = H / 2 + Math.sin(a) * dd
        if (fresh) {
          px[i] = reduced ? tx[i] : scatterX[i]
          py[i] = reduced ? ty[i] : scatterY[i]
        }
      }
      built = true
      lastM = -1
      wake()
    }

    function frame() {
      raf = 0
      if (!built || !visible) return

      const p = Math.min(1, Math.max(0, (store.scrollY - top) / len))
      const ready = document.documentElement.classList.contains('is-ready')
      const m = smooth(0.05, 0.36, p) // name → portrait
      const shift = smooth(0.36, 0.52, p) // portrait slides aside for the copy
      const ex = smooth(0.84, 1, p) // portrait bursts

      // Portrait box: a bust rising from the bottom edge (phones: top half)
      const boxH = narrow ? Math.min(H * 0.5, (W * 0.95) / P_ASPECT) : H * 0.9
      const boxW = boxH * P_ASPECT
      const bx = narrow ? W / 2 : W / 2 + shift * W * 0.2
      const by = narrow ? 70 + boxH / 2 : H - boxH / 2 + boxH * 0.03
      const scale = 1 + ex * 2.2
      const cellPx = (boxW / cols) * 1.18 * scale // full-tone dots just touch their neighbours
      // 3D tilt toward the pointer, on a shallow dome
      const ry = store.mouse.x * 0.17
      const rx = -store.mouse.y * 0.1
      const cRY = Math.cos(ry), sRY = Math.sin(ry), cRX = Math.cos(rx), sRX = Math.sin(rx)
      const F = 1500

      const rad = narrow ? 60 : 110
      const rad2 = rad * rad
      const spring = reduced ? 1 : 0.08
      const damp = reduced ? 0 : 0.8
      const alphaAll = 1 - ex
      const baseSize = narrow ? 1.5 : 1.8
      let energy = 0

      {
        for (let i = 0; i < n; i++) {
          const accent = m < 0.5 ? red[i] : pgold[i]

          // this particle's own progress: staggered, eased
          const mi = reduced ? m : smooth(0, 1, m * 1.6 - delay[i] * 0.6)

          let goalX, goalY
          if (!ready) {
            goalX = scatterX[i]; goalY = scatterY[i]
          } else {
            // portrait point in 3D
            const X0 = (pu[i] - 0.5) * boxW
            const Y0 = (pv[i] - 0.5) * boxH
            const du = (pu[i] - 0.5) * 2, dv = (pv[i] - 0.42) * 2
            const Z0 = (1 - Math.min(1, du * du + dv * dv)) * boxH * 0.22 + (ptone[i] - 0.5) * 12
            const x1 = X0 * cRY + Z0 * sRY
            const z1 = -X0 * sRY + Z0 * cRY
            const y2 = Y0 * cRX - z1 * sRX
            const z2 = Y0 * sRX + z1 * cRX
            const s = (F / (F - z2)) * scale
            const qx = bx + x1 * s
            const qy = by + y2 * s
            // swirl: bow the path sideways, strongest mid-flight
            const bow = Math.sin(mi * Math.PI) * arc[i]
            const dx = qx - tx[i], dy = qy - ty[i]
            goalX = tx[i] + dx * mi - dy * bow
            goalY = ty[i] + dy * mi + dx * bow
          }

          vx[i] = (vx[i] + (goalX - px[i]) * spring) * damp
          vy[i] = (vy[i] + (goalY - py[i]) * spring) * damp
          if (ready && ex < 0.05) {
            const ddx = px[i] - mouse.x, ddy = py[i] - mouse.y
            const d2 = ddx * ddx + ddy * ddy
            if (d2 < rad2) {
              const f = (1 - d2 / rad2) * 6
              const d = Math.sqrt(d2) || 1
              vx[i] += (ddx / d) * f
              vy[i] += (ddy / d) * f
            }
          }
          px[i] += vx[i]
          py[i] += vy[i]
          energy += Math.abs(vx[i]) + Math.abs(vy[i])

          const a = alphaAll * Math.min(1, 0.85 + 0.15 * (1 - mi) + 0.2 * ptone[i] * mi)
          const o = i * 4
          out[o] = px[i]
          out[o + 1] = py[i]
          out[o + 2] = baseSize * (1 - mi) + cellPx * ptone[i] * mi
          out[o + 3] = a + (accent ? 2 : 0)
        }
      }
      renderer.draw(out, n)

      // Sleep once everything has settled and neither scroll nor pointer moved
      const settled = energy / n < 0.004 && !mouse.moved && m === lastM && ready
      lastM = m
      mouse.moved = false
      if (!settled) raf = requestAnimationFrame(frame)
    }

    function wake() {
      if (alive && !raf && visible) raf = requestAnimationFrame(frame)
    }

    const onMove = (e) => {
      mouse.x = e.clientX
      mouse.y = e.clientY
      mouse.moved = true
      wake()
    }
    const onLeave = () => { mouse.x = mouse.y = -9999; wake() }
    let rt = 0
    const onResize = () => { clearTimeout(rt); rt = setTimeout(build, 150) }
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake() })
    io.observe(section)
    // Wake on scroll, and when the preloader opens (dots fly in)
    const unsubScroll = subscribe(() => wake())
    const mo = new MutationObserver(() => wake())
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })

    build()
    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerleave', onLeave)
    window.addEventListener('resize', onResize)
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      raf = 0
      io.disconnect()
      unsubScroll()
      mo.disconnect()
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('resize', onResize)
      renderer.destroy()
    }
  }, [])

  return (
    <section id="hero" ref={sectionRef} className="dot-hero" data-scene aria-label={`${profile.name} — ${profile.role}`}>
      {/* Menu target for "About" sits where the portrait has slid aside */}
      <span id="about" className="anchor" style={{ top: '52%' }} />
      <div className="dot-pin">
        <canvas ref={canvasRef} className="dot-canvas" aria-hidden="true" />
        <h1 className="sr-only">{profile.name}, {profile.role}</h1>
        <p className="dot-role" aria-hidden="true">
          {profile.role} <span>·</span> {profile.location}
        </p>
        <div className="dot-about">
          <h2 className="heading rv" style={{ '--a': 0.02 }}>{about.heading}</h2>
          <p className="manifesto">
            <Words text={about.manifesto} from={0.08} to={0.62} />
          </p>
          <dl className="stats">
            {about.stats.map((s, i) => (
              <div key={s.label} className="stat rv" style={{ '--a': 0.64 + i * 0.06 }}>
                <dt className="stat-value">{s.value}</dt>
                <dd className="stat-label">{s.label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  )
}
