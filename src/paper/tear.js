// Paper tear: a rip runs across the page from left to right, then the two
// halves pull apart. Drawn as clip-paths only:
//   gap  — the opening, clipped onto the section underneath-to-be (it sits on
//          top, so the old page seems to tear open over it)
//   rim  — the gap grown by a few ragged px, on the old page: the torn paper's
//          light core showing along both edges
//   shade — a soft shadow the torn edges cast inside the opening
// t 0..1. No layout, nothing redrawn when t does not change.

const N = 72
const NONE = 'polygon(0 0,0 0,0 0)'
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)
const ease = (t) => t * t * (3 - 2 * t)

// small deterministic noise, so the rip is the same every visit
const rnd = (i, s) => {
  const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453
  return x - Math.floor(x)
}

export function createTear({ gap, rim, shade }) {
  let W = 1, H = 1, last = -1
  const jagT = [], jagB = [], fibT = [], fibB = [], dx = []
  for (let i = 0; i <= N; i++) {
    // a ragged line with the odd deeper bite, the two edges nearly matching
    const spike = rnd(i, 9) > 0.86 ? (rnd(i, 4) - 0.5) * 26 : 0
    jagT[i] = (rnd(i, 1) - 0.5) * 12 + spike
    jagB[i] = jagT[i] + (rnd(i, 2) - 0.5) * 5
    fibT[i] = 1.5 + rnd(i, 3) * 6
    fibB[i] = 1.5 + rnd(i, 5) * 6
    dx[i] = (rnd(i, 7) - 0.5) * 0.7
  }

  const pts = (xs, ys) => xs.map((x, i) => `${x.toFixed(1)}px ${ys[i].toFixed(1)}px`).join(',')

  function render(t) {
    t = clamp01(t)
    const key = Math.round(t * 2000)
    if (key === last) return
    last = key
    if (t <= 0) {
      gap.style.clipPath = NONE
      if (rim) rim.style.clipPath = NONE
      if (shade) shade.style.opacity = '0'
      return
    }
    if (t >= 1) {
      gap.style.clipPath = 'none'
      if (rim) rim.style.clipPath = NONE
      if (shade) shade.style.opacity = '0'
      return
    }
    const crack = ease(clamp01(t / 0.34))
    const open = ease(clamp01((t - 0.2) / 0.8))
    const tip = -40 + crack * (W + 260)
    const m = (H * 0.07) / W // a slight downhill slope
    const base = (x) => H * 0.5 + (x - W / 2) * m

    const xs = [], top = [], bot = [], rTop = [], rBot = []
    for (let i = 0; i <= N; i++) {
      const x = -20 + ((i + dx[i]) / N) * (W + 40)
      const k = clamp01((tip - x) / 180) // tapers to nothing at the tip of the rip
      const y = base(x)
      // the top half lifts faster on the left, the bottom half drops faster on the right
      const up = open * (y + 50) * (1 + 0.25 * (1 - x / W))
      const down = open * (H - y + 50) * (1 + 0.25 * (x / W))
      const a = y + jagT[i] - k * (2.5 + up)
      const b = Math.max(a, y + jagB[i] + k * (2.5 + down))
      xs.push(x); top.push(a); bot.push(b)
      const f = k * Math.min(1, crack * 3)
      rTop.push(a - fibT[i] * f); rBot.push(b + fibB[i] * f)
    }
    const rx = [...xs].reverse()
    gap.style.clipPath = `polygon(${pts(xs, top)},${pts(rx, [...bot].reverse())})`
    if (rim) rim.style.clipPath = `polygon(${pts(xs, rTop)},${pts(rx, [...rBot].reverse())})`

    if (shade) {
      // two gradients perpendicular to the rip, starting at each torn edge
      const n = Math.hypot(m, 1)
      const deg = (Math.atan2(-m, -1) * 180) / Math.PI // pointing down the slope's normal
      const rad = (deg * Math.PI) / 180
      const L = Math.abs(W * Math.sin(rad)) + Math.abs(H * Math.cos(rad))
      const cy = H / 2
      const midT = top.reduce((s, v) => s + v, 0) / top.length
      const midB = bot.reduce((s, v) => s + v, 0) / bot.length
      const sT = L / 2 + (midT - cy) / n
      const sB = L / 2 - (midB - cy) / n
      const w = 30 + open * 40
      shade.style.background =
        `linear-gradient(${deg.toFixed(2)}deg, rgba(0,0,0,0.3) ${(sT - 6).toFixed(1)}px, transparent ${(sT + w).toFixed(1)}px),` +
        `linear-gradient(${(deg + 180).toFixed(2)}deg, rgba(0,0,0,0.3) ${(sB - 6).toFixed(1)}px, transparent ${(sB + w).toFixed(1)}px)`
      shade.style.opacity = (1 - open * 0.6).toFixed(3)
    }
  }

  return {
    resize(w, h) { W = Math.max(1, w); H = Math.max(1, h); last = -1 },
    render,
  }
}
