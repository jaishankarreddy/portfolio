import { useEffect, useRef } from 'react'
import { about, profile } from '../content'
import { store, subscribe } from '../scrollStore'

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
const GOLDEN = Math.PI * (3 - Math.sqrt(5))

/**
 * HERO + ABOUT — one pinned scene.
 * ~5k dots spell the name and scatter away from the cursor. Scrolling folds
 * them into a rotating 3D globe that carries the About copy, and the globe
 * finally bursts outward as the next scene opens.
 * The canvas loop only runs while the section is on screen, and sleeps when
 * the name is at rest and the pointer is still.
 */
export default function DotHero() {
  const sectionRef = useRef(null)
  const canvasRef = useRef(null)

  useEffect(() => {
    const section = sectionRef.current
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const reduced = store.reducedMotion

    let W = 0, H = 0, dpr = 1, n = 0
    let tx, ty, sx, sy, sz, px, py, vx, vy, red, scatterX, scatterY
    let top = 0, len = 1
    let raf = 0, visible = true, built = false
    let rot = 0, last = performance.now()
    const mouse = { x: -9999, y: -9999, moved: false }

    async function build() {
      try { await document.fonts.load('600 200px "Clash Display"') } catch { /* fall back to sans */ }
      W = window.innerWidth
      H = window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(W * dpr)
      canvas.height = Math.round(H * dpr)
      top = section.offsetTop
      len = Math.max(1, section.offsetHeight - H)

      // Rasterise the name off-screen, then sample it on a grid
      const off = document.createElement('canvas')
      off.width = W
      off.height = H
      const o = off.getContext('2d')
      const narrow = W < 768
      let fs = narrow ? W * 0.24 : Math.min(W * 0.165, H * 0.32)
      o.font = `600 ${fs}px "Clash Display", "Plus Jakarta Sans", sans-serif`
      o.letterSpacing = narrow ? '-0.05em' : '-0.02em'
      const wMax = o.measureText('Jaishankar').width
      if (wMax > W * 0.94) fs *= (W * 0.94) / wMax
      o.font = `600 ${fs}px "Clash Display", "Plus Jakarta Sans", sans-serif`
      o.letterSpacing = narrow ? '-0.05em' : '-0.02em'
      o.textAlign = 'center'
      o.textBaseline = 'middle'
      o.fillStyle = '#000'
      const cy = H * (narrow ? 0.44 : 0.46)
      o.fillText('Jaishankar', W / 2, cy - fs * 0.46)
      o.fillText('Reddy', W / 2, cy + fs * 0.5)
      const data = o.getImageData(0, 0, W, H).data

      let gap = narrow ? 3 : 4
      let pts = []
      for (;;) {
        pts = []
        for (let y = 0; y < H; y += gap)
          for (let x = 0; x < W; x += gap) if (data[(y * W + x) * 4 + 3] > 128) pts.push(x, y)
        if (pts.length / 2 <= (narrow ? 5000 : 9000) || gap > 12) break
        gap++
      }
      n = pts.length / 2
      tx = new Float32Array(n); ty = new Float32Array(n)
      sx = new Float32Array(n); sy = new Float32Array(n); sz = new Float32Array(n)
      vx = new Float32Array(n); vy = new Float32Array(n)
      scatterX = new Float32Array(n); scatterY = new Float32Array(n)
      red = new Uint8Array(n)
      const firstBuild = !px
      if (firstBuild) { px = new Float32Array(n); py = new Float32Array(n) }
      else if (px.length !== n) { px = new Float32Array(n); py = new Float32Array(n) }

      for (let i = 0; i < n; i++) {
        // jitter breaks up the sampling grid so the name reads as grain, not a lattice
        tx[i] = pts[i * 2] + (Math.random() - 0.5) * gap * 0.9
        ty[i] = pts[i * 2 + 1] + (Math.random() - 0.5) * gap * 0.9
        // Fibonacci sphere: evenly spread points on a unit globe
        const yy = 1 - (2 * (i + 0.5)) / n
        const r = Math.sqrt(1 - yy * yy)
        const phi = i * GOLDEN
        sx[i] = Math.cos(phi) * r
        sy[i] = yy
        sz[i] = Math.sin(phi) * r
        red[i] = i % 17 === 0 ? 1 : 0
        const a = Math.random() * Math.PI * 2
        const d = Math.max(W, H) * (0.6 + Math.random() * 0.6)
        scatterX[i] = W / 2 + Math.cos(a) * d
        scatterY[i] = H / 2 + Math.sin(a) * d
        if (firstBuild || px.length !== n) {
          px[i] = reduced ? tx[i] : scatterX[i]
          py[i] = reduced ? ty[i] : scatterY[i]
        }
      }
      built = true
      wake()
    }

    function frame(now) {
      raf = 0
      if (!built || !visible) return
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now

      const p = Math.min(1, Math.max(0, (store.scrollY - top) / len))
      const ready = document.documentElement.classList.contains('is-ready')
      const m = smooth(0.06, 0.36, p) // name → globe
      const shift = smooth(0.36, 0.52, p) // globe slides aside for the copy
      const ex = smooth(0.84, 1, p) // globe bursts
      const narrow = W < 768

      rot += dt * (0.25 + m * 0.2)
      const ry = rot + store.mouse.x * 0.5
      const rx = 0.32 + store.mouse.y * 0.25
      const cRY = Math.cos(ry), sRY = Math.sin(ry), cRX = Math.cos(rx), sRX = Math.sin(rx)
      const R = Math.min(W, H) * (narrow ? 0.34 : 0.3) * (1 + ex * 2.6)
      const gx = W / 2 + (narrow ? 0 : shift * W * 0.22)
      const gy = H / 2 - (narrow ? shift * H * 0.22 : 0)
      const F = 2.6

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, W, H)
      const repel = m < 0.5 && ready
      const rad = narrow ? 60 : 110
      const rad2 = rad * rad
      let energy = 0
      const alphaAll = 1 - ex
      const spring = reduced ? 1 : 0.075
      const damp = reduced ? 0 : 0.8

      for (let pass = 0; pass < 2; pass++) {
        ctx.fillStyle = pass === 0 ? INK : RED
        for (let i = 0; i < n; i++) {
          if (red[i] !== pass) continue
          // globe position (rotate Y then X, perspective)
          const x1 = sx[i] * cRY - sz[i] * sRY
          const z1 = sx[i] * sRY + sz[i] * cRY
          const y2 = sy[i] * cRX - z1 * sRX
          const z2 = sy[i] * sRX + z1 * cRX
          const s = F / (F + z2)
          const gX = gx + x1 * R * s
          const gY = gy + y2 * R * s

          let goalX, goalY
          if (!ready) { goalX = scatterX[i]; goalY = scatterY[i] }
          else { goalX = tx[i] + (gX - tx[i]) * m; goalY = ty[i] + (gY - ty[i]) * m }

          vx[i] = (vx[i] + (goalX - px[i]) * spring) * damp
          vy[i] = (vy[i] + (goalY - py[i]) * spring) * damp
          if (repel) {
            const dx = px[i] - mouse.x, dy = py[i] - mouse.y
            const d2 = dx * dx + dy * dy
            if (d2 < rad2) {
              const f = (1 - d2 / rad2) * 6
              const d = Math.sqrt(d2) || 1
              vx[i] += (dx / d) * f
              vy[i] += (dy / d) * f
            }
          }
          px[i] += vx[i]
          py[i] += vy[i]
          energy += Math.abs(vx[i]) + Math.abs(vy[i])

          // depth shading only once the globe has formed
          const depth = (1 - z2) / 2 // 1 = front
          const a = alphaAll * (1 - m + m * (0.18 + 0.82 * depth))
          if (a < 0.02) continue
          const size = (narrow ? 1.5 : 1.9) * (1 - m + m * (0.6 + depth * 0.9))
          ctx.globalAlpha = a
          ctx.fillRect(px[i] - size / 2, py[i] - size / 2, size, size)
        }
      }
      ctx.globalAlpha = 1

      // Sleep when the name is at rest: nothing moves until scroll/pointer wakes us
      const resting = m === 0 && ready && energy / n < 0.004 && !mouse.moved
      mouse.moved = false
      if (!resting) raf = requestAnimationFrame(frame)
    }

    function wake() {
      if (!raf && visible) {
        last = performance.now()
        raf = requestAnimationFrame(frame)
      }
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
    const unsub = () => { unsubScroll(); mo.disconnect() }

    build()
    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerleave', onLeave)
    window.addEventListener('resize', onResize)
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      unsub()
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  return (
    <section id="hero" ref={sectionRef} className="dot-hero" data-scene aria-label={`${profile.name} — ${profile.role}`}>
      {/* Menu target for "About" sits where the globe has slid aside */}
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
