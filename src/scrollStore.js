// A tiny mutable store shared between the scroll loop, the frame canvas and
// the HUD. Mutable on purpose: it updates every animation frame and must not
// trigger React renders.
import { CHAPTERS, TOTAL_FRAMES, interp } from './chapters'

export const store = {
  scrollY: 0,
  maxScroll: 1,
  /** 0..1 over the whole document */
  ratio: 0,
  /** Frame the scroll position asks for (float) */
  frameTarget: 0,
  /** Frame currently drawn (float, lerped toward frameTarget) */
  frame: 0,
  /** Index into CHAPTERS of the chapter that owns the viewport */
  activeIdx: 0,
  /** Per chapter: t = section scroll progress (0..1), q = reveal progress (0..1) */
  chapters: CHAPTERS.map(() => ({ t: 0, q: 0 })),
  /** Normalised pointer, -1..1 (y up) */
  mouse: { x: 0, y: 0 },
  /** Where the current frame is drawn on screen: { ox, oy, sw, sh } in CSS px */
  imageRect: null,
  /** 0..1 share of the critical frames that have loaded */
  loadProgress: 0,
  lenis: null,
  reducedMotion: false,
  /** Document top of the dark end section (for the header's colour swap) */
  endTop: Infinity,
  /** Smoothed scroll velocity, roughly -1..1 (px per frame / 60) */
  velocity: 0,
  /** True while a dark scene (or the end section) sits under the header */
  onDark: false,
  /** True while a [data-light] window (light even in the dark theme) sits under the header */
  onLight: false,
}

// ── Scenes: any element with [data-scene] gets --p = progress (0..1) through
// its sticky pin (top of element at top of viewport → bottom at bottom).
// [data-dark="a,b"] marks the p-window during which the stage is dark.
let scenes = []
// [data-view] elements get --v: 0 when their top meets the viewport bottom,
// 1 when it reaches the viewport top (reveals for sections that don't pin).
let views = []
// [data-vel] elements get --vel. Written only to them: a custom property on
// <html> would restyle the entire document on every scroll frame.
let velEls = []

function measureScenes(sy) {
  // Each [data-vel] element is live only while its section is on screen (the
  // element itself may sit in a sticky pin, so the section gives the range)
  velEls = [...document.querySelectorAll('[data-vel]')].map((el) => {
    const r = (el.closest('section') || el).getBoundingClientRect()
    return { el, top: r.top + sy, bottom: r.bottom + sy, on: false }
  })
  // data-view="<selector>" writes --v only onto the matching children (measured
  // from the section): an inherited variable on the section would restyle all of it
  views = [...document.querySelectorAll('[data-view]')].map((el) => ({
    el, top: el.getBoundingClientRect().top + sy, lastV: -1,
    targets: el.dataset.view ? [...el.querySelectorAll(el.dataset.view)] : [el],
  }))
  scenes = [...document.querySelectorAll('[data-scene]')].map((el) => {
    const r = el.getBoundingClientRect()
    const dark = el.dataset.dark ? el.dataset.dark.split(',').map(Number) : null
    // [data-light="a,b"]: a window that is light in the dark theme (the sand About sheet)
    const light = el.dataset.light ? el.dataset.light.split(',').map(Number) : null
    // data-scene="quiet": dark-window bookkeeping only, no --p (its CSS never reads it,
    // and writing an inherited variable restyles the whole subtree every frame)
    return { el, top: r.top + sy, len: Math.max(1, r.height - vh), dark, light, lastP: -1, quiet: el.dataset.scene === 'quiet' }
  })
}
let velSmooth = 0
let lastVelWritten = 0

// Cheap per-scroll subscribers (the header) — called only when y changes.
const subs = new Set()
export function subscribe(fn) {
  subs.add(fn)
  fn(store)
  return () => subs.delete(fn)
}

let dirty = true

let metrics = []
let vh = 1

export function measure() {
  vh = window.innerHeight || 1
  const sy = window.scrollY
  metrics = CHAPTERS.map((c) => {
    const el = document.getElementById(c.id)
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { el, top: r.top + sy, height: r.height, lastQ: -1, lastX: -1 }
  })
  const doc = document.documentElement
  store.maxScroll = Math.max(1, doc.scrollHeight - vh)
  const end = document.getElementById('end-section')
  store.endTop = end ? end.getBoundingClientRect().top + sy : Infinity
  measureScenes(sy)
  dirty = true
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)

export function updateScroll(y) {
  // Velocity decays toward 0 even when nothing moves, so skewed text settles.
  const dy = y - store.scrollY
  velSmooth += (Math.max(-1, Math.min(1, dy / 60)) - velSmooth) * 0.12
  if (Math.abs(velSmooth) < 0.0005) velSmooth = 0
  store.velocity = velSmooth
  if (Math.abs(velSmooth - lastVelWritten) > 0.002 || (velSmooth === 0 && lastVelWritten !== 0)) {
    const v = velSmooth.toFixed(3)
    for (const e of velEls) {
      const on = y + vh > e.top && y < e.bottom
      if (on) e.el.style.setProperty('--vel', v)
      else if (e.on) e.el.style.setProperty('--vel', '0')
      e.on = on
    }
    lastVelWritten = velSmooth
  }

  // Nothing moved and nothing was re-measured: skip the whole pass.
  if (!dirty && y === store.scrollY) return
  dirty = false
  store.scrollY = y
  store.ratio = clamp01(y / store.maxScroll)

  let frame = 0
  let active = 0
  let lastEnd = 0

  for (let i = 0; i < metrics.length; i++) {
    const m = metrics[i]
    if (!m) continue
    const c = CHAPTERS[i]
    const t = clamp01((y - m.top) / Math.max(1, m.height))
    if (y >= m.top) frame = interp(c.frames, t)
    if (y >= m.top - vh * 0.5) active = i
    lastEnd = m.top + m.height

    // q: reveal progress (0..1). x: exit fade over the 30vh after the pin
    // releases — the previous chapter is always gone before the next reveals.
    const pinLen = Math.max(vh * 0.6, m.height - vh)
    // Reveal starts while the section is still sliding in (25vh before it
    // pins) and completes within the first ~45% of the pin, so copy appears
    // as you scroll instead of trailing behind. The hero name is fully gone
    // ~37vh before the next section pins, so the two never overlap.
    const revealStart = m.top - vh * 0.25
    const revealLen = pinLen * 0.45 + vh * 0.25
    const q = clamp01((y - revealStart) / revealLen)
    const x = clamp01((y - m.top - pinLen) / (vh * 0.3))

    const s = store.chapters[i]
    s.t = t
    s.q = q
    s.x = x
    // No CSS variables here any more: writing --q/--x on a whole section
    // restyled every element in it each frame. Sections reveal from their
    // own --p / --v instead.
  }
  if (y >= lastEnd) frame = TOTAL_FRAMES - 1

  // Scenes: --p is written only when it changes
  let dark = y >= store.endTop - 56
  let light = false
  for (const sc of scenes) {
    const p = clamp01((y - sc.top) / sc.len)
    if (!sc.quiet && Math.abs(p - sc.lastP) > 0.0002) {
      sc.el.style.setProperty('--p', p.toFixed(4))
      sc.lastP = p
    }
    // A scene that ends dark stays dark while its pin scrolls away
    const tail = sc.dark && sc.dark[1] >= 1 ? vh : 0
    if (sc.dark && y >= sc.top && y <= sc.top + sc.len + tail && p >= sc.dark[0] && p <= sc.dark[1]) dark = true
    if (sc.light && y >= sc.top && y <= sc.top + sc.len && p >= sc.light[0] && p <= sc.light[1]) light = true
  }
  for (const v of views) {
    const val = clamp01((y + vh - v.top) / vh)
    if (Math.abs(val - v.lastV) > 0.0002) {
      const s = val.toFixed(4)
      for (const t of v.targets) t.style.setProperty('--v', s)
      v.lastV = val
    }
  }
  store.onDark = dark
  store.onLight = light

  store.frameTarget = Math.min(TOTAL_FRAMES - 1, Math.max(0, frame))
  store.activeIdx = active
  subs.forEach((fn) => fn(store))
}

export function initScrollStore() {
  store.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

  const onResize = () => {
    measure()
    updateScroll(store.lenis ? store.lenis.scroll : window.scrollY)
  }
  const onMove = (e) => {
    store.mouse.x = (e.clientX / window.innerWidth) * 2 - 1
    store.mouse.y = -((e.clientY / window.innerHeight) * 2 - 1)
  }

  measure()
  updateScroll(window.scrollY)
  window.addEventListener('resize', onResize)
  window.addEventListener('pointermove', onMove, { passive: true })
  const ro = new ResizeObserver(onResize)
  ro.observe(document.body)
  document.fonts?.ready.then(onResize)

  return () => {
    window.removeEventListener('resize', onResize)
    window.removeEventListener('pointermove', onMove)
    ro.disconnect()
  }
}

// data-land="90": land that many vh past the element's top (sections whose
// first stretch is a transition from the one before)
export function scrollToId(id, duration = 1.6) {
  const el = document.getElementById(id)
  if (!el) return
  const offset = ((Number(el.dataset.land) || 0) * window.innerHeight) / 100
  if (store.lenis) store.lenis.scrollTo(el, { duration, offset })
  else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + offset, behavior: store.reducedMotion ? 'auto' : 'smooth' })
}
