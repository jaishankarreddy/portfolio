// Light / dark theme. The initial value is set by an inline script in
// index.html (before first paint) so there is never a flash of the wrong theme.
const KEY = 'theme'
const META = { light: '#e9e2d9', dark: '#171513' }

export const getTheme = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')

function apply(t) {
  document.documentElement.dataset.theme = t
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META[t])
  try { localStorage.setItem(KEY, t) } catch { /* private mode */ }
  window.dispatchEvent(new CustomEvent('themechange', { detail: t }))
}

/* ── Paper burn ───────────────────────────────────────────────
   The old page catches fire at the toggle and burns away, the new theme
   underneath. The hole is a union of wobbling lobes; the same geometry
   drives (a) a precomputed mask flipbook on ::view-transition-old(root)
   and (b) a short-lived canvas that draws the char, the glowing edge and
   embers (its own view-transition group, so it paints above both pages). */
const DURATION = 1500
const LOBES = 14
const CHAR = 46 // px of scorched paper ahead of the flame
const rand = (i, s) => {
  const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453
  return v - Math.floor(v)
}

function makeLobes(x, y) {
  const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  const end = far / 0.72 + CHAR * 2
  const seeds = Array.from({ length: LOBES }, (_, i) => ({
    a: ((i + rand(i, 1) * 0.6) / LOBES) * Math.PI * 2,
    k: 0.22 + rand(i, 2) * 0.24,
    s: 0.4 + rand(i, 3) * 0.22,
    f: 3 + rand(i, 4) * 5,
    p: rand(i, 5) * 6.28,
  }))
  // slow to catch, then it runs
  return (t) => {
    const R = end * (0.04 * t + 0.96 * t ** 1.9)
    const out = [{ x, y, r: R * 0.72 }]
    for (const l of seeds) {
      const s = l.s + 0.07 * Math.sin(t * l.f + l.p)
      out.push({ x: x + Math.cos(l.a) * l.k * R, y: y + Math.sin(l.a) * l.k * R, r: R * s })
    }
    return out
  }
}

function maskFrames(lobes) {
  const frames = []
  const n = 120
  for (let i = 0; i <= n; i++) {
    const g = lobes(i / n).map((c) =>
      `radial-gradient(circle at ${c.x.toFixed(1)}px ${c.y.toFixed(1)}px, transparent ${c.r.toFixed(1)}px, #000 ${(c.r + 1.5).toFixed(1)}px)`)
    frames.push({ maskImage: g.join(','), maskComposite: g.map(() => 'intersect').join(','), offset: i / n })
  }
  return frames
}

function burnCanvas(lobes) {
  const S = 0.5 // half resolution: it's all soft light anyway
  const W = Math.ceil(innerWidth * S), H = Math.ceil(innerHeight * S)
  const cv = document.createElement('canvas')
  cv.className = 'theme-burn'
  cv.width = W; cv.height = H
  const ctx = cv.getContext('2d')
  const off = new OffscreenCanvas(W, H)
  const o = off.getContext('2d')
  const embers = []
  let raf = 0, last = 0, clock = null

  const union = (c, ls, grow) => {
    c.beginPath()
    for (const l of ls) {
      const r = Math.max(0, (l.r + grow) * S)
      c.moveTo(l.x * S + r, l.y * S)
      c.arc(l.x * S, l.y * S, r, 0, Math.PI * 2)
    }
  }
  // a ring: everything within `grow` px outside the hole
  const ring = (ls, grow, color, blur, inset = 0) => {
    o.globalCompositeOperation = 'source-over'
    o.clearRect(0, 0, W, H)
    o.filter = blur ? `blur(${blur * S}px)` : 'none'
    o.fillStyle = color
    union(o, ls, grow)
    o.fill()
    o.filter = 'none'
    o.globalCompositeOperation = 'destination-out'
    o.fillStyle = '#000' // erase fully: the hole must stay clean
    union(o, ls, -inset)
    o.fill()
    return off
  }
  const onEdge = (ls) => {
    for (let tries = 0; tries < 6; tries++) {
      const l = ls[1 + Math.floor(Math.random() * (ls.length - 1))]
      const a = Math.random() * Math.PI * 2
      const px = l.x + Math.cos(a) * l.r, py = l.y + Math.sin(a) * l.r
      if (px < -20 || py < -20 || px > innerWidth + 20 || py > innerHeight + 20) continue
      if (ls.every((m) => m === l || Math.hypot(px - m.x, py - m.y) > m.r - 1)) return { px, py, a }
    }
    return null
  }

  const draw = (now) => {
    if (!last) last = now
    // follow the mask animation's own clock so the glow sits exactly on the cut
    const t = Math.min(1, (clock?.currentTime ?? 0) / DURATION)
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    const ls = lobes(t)

    ctx.clearRect(0, 0, W, H)
    ctx.globalCompositeOperation = 'source-over'
    ctx.drawImage(ring(ls, CHAR, 'rgba(46, 24, 8, 0.62)', 16), 0, 0)
    ctx.drawImage(ring(ls, 9, 'rgba(120, 40, 4, 0.9)', 3), 0, 0)
    ctx.globalCompositeOperation = 'lighter'
    ctx.drawImage(ring(ls, 12, 'rgba(255, 110, 20, 0.85)', 10), 0, 0)
    ctx.drawImage(ring(ls, 3, 'rgba(255, 214, 140, 1)', 1.5, 4), 0, 0)

    if (t < 0.97) {
      for (let i = 0; i < 7; i++) {
        const e = onEdge(ls)
        if (!e) continue
        const sp = 40 + Math.random() * 120
        embers.push({
          x: e.px, y: e.py,
          vx: Math.cos(e.a) * sp * 0.5 + (Math.random() - 0.5) * 40,
          vy: Math.sin(e.a) * sp * 0.5 - 60 - Math.random() * 90,
          life: 0, max: 0.5 + Math.random() * 0.8, r: 0.8 + Math.random() * 2,
        })
      }
    }
    for (let i = embers.length - 1; i >= 0; i--) {
      const e = embers[i]
      e.life += dt
      if (e.life > e.max) { embers.splice(i, 1); continue }
      e.vx += (Math.random() - 0.5) * 300 * dt
      e.vy -= 40 * dt
      e.x += e.vx * dt; e.y += e.vy * dt
      const k = 1 - e.life / e.max
      ctx.fillStyle = `rgba(255, ${(150 + 90 * k) | 0}, ${(60 * k) | 0}, ${k.toFixed(2)})`
      ctx.beginPath()
      ctx.arc(e.x * S, e.y * S, e.r * S * (0.6 + k), 0, Math.PI * 2)
      ctx.fill()
    }
    raf = requestAnimationFrame(draw)
  }

  return {
    el: cv,
    start: (anim) => { clock = anim; raf = requestAnimationFrame(draw) },
    stop: () => { cancelAnimationFrame(raf); cv.remove() },
  }
}

export function toggleTheme(x, y) {
  const next = getTheme() === 'dark' ? 'light' : 'dark'
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!document.startViewTransition || reduced || typeof OffscreenCanvas === 'undefined') return apply(next)

  const lobes = makeLobes(x, y)
  const burn = burnCanvas(lobes)
  const vt = document.startViewTransition(() => {
    apply(next)
    document.body.appendChild(burn.el) // only in the new state: its own group, on top
  })
  vt.ready.then(() => {
    const anim = document.documentElement.animate(maskFrames(lobes), {
      duration: DURATION, easing: 'linear', fill: 'forwards', pseudoElement: '::view-transition-old(root)',
    })
    burn.start(anim)
  }).catch(() => {})
  vt.finished.finally(() => {
    burn.stop()
  })
}
