import { useEffect } from 'react'
import { store } from '../scrollStore'

const MIN_LOAD = 1.1 // s — never faster than this, so the fill reads
const MAX_LOAD = 6 // s — never stuck longer than this on slow networks
const HOLD = 0.5 // s — the finished J takes its red full stop before it leaves
const FLY = 950 // ms — the mark's flight into the header logo (index.css)
const LIFT = 1250 // ms — the sheet is gone (index.html)

/**
 * The loader is plain HTML in index.html (#pl), so it paints before any of
 * this arrives. An outlined J fills with light as the fonts load, takes its
 * red full stop, then flies into the header as the logo while the night
 * sheet lifts off the page.
 */
export default function Preloader() {
  useEffect(() => {
    const pl = document.getElementById('pl')
    const root = document.documentElement
    if (!pl) {
      root.classList.add('is-ready', 'is-landed')
      return
    }
    const mark = pl.querySelector('.pl-mark')
    const fill = pl.querySelector('.pl-fill')
    const reduced = store.reducedMotion

    // take over from the CSS wait animation where it got to (its clip: inset(0.83em - l * 0.7em))
    const fs = parseFloat(getComputedStyle(mark).fontSize) || 1
    const m = /inset\(([\d.]+)px/.exec(getComputedStyle(fill).clipPath)
    let shown = m ? Math.min(1, Math.max(0, (0.83 - Number(m[1]) / fs) / 0.7)) : 0
    root.classList.add('pl-js')
    mark.style.setProperty('--l', shown.toFixed(4))

    let progress = 0
    const jobs = [
      document.fonts?.load('600 100px "Clash Display"'),
      document.fonts?.load('500 16px "Plus Jakarta Sans"'),
      document.fonts?.ready,
      store.staged, // every section mounted (App.jsx), so nothing below is missing when it lifts
    ].map((p) => Promise.resolve(p).catch(() => {}))
    jobs.forEach((p) => p.then(() => (progress += 1 / jobs.length)))

    const start = performance.now()
    let raf = 0, endAt = 0
    const timers = []
    const later = (ms, fn) => timers.push(setTimeout(fn, ms))

    const leave = () => {
      root.classList.add('is-ready')
      store.lenis?.start()
      if (reduced) {
        pl.classList.add('is-fade')
        root.classList.add('is-landed')
        later(600, () => pl.remove())
        return
      }
      // FLIP: from the centred mark to the header logo, same glyphs at a smaller size
      const logo = document.getElementById('header-logo')
      const a = mark.getBoundingClientRect()
      const b = logo?.getBoundingClientRect()
      if (b && b.height) {
        const s = b.height / a.height
        mark.style.transform = `translate3d(${(b.left - a.left).toFixed(2)}px,${(b.top - a.top).toFixed(2)}px,0) scale(${s.toFixed(5)})`
        mark.style.color = getComputedStyle(logo).color
      }
      pl.classList.add('is-out')
      later(FLY, () => root.classList.add('is-landed'))
      later(Math.max(FLY + 350, LIFT), () => pl.remove())
    }

    const tick = (now) => {
      const t = (now - start) / 1000
      const target = t > MAX_LOAD ? 1 : Math.min(progress, t / MIN_LOAD)
      shown += (Math.max(shown, target) - shown) * 0.1
      if (target >= 1 && shown > 0.995) shown = 1
      mark.style.setProperty('--l', shown.toFixed(4))
      if (shown < 1) { raf = requestAnimationFrame(tick); return }
      if (!endAt) { endAt = now; pl.classList.add('is-set') }
      if (now - endAt < HOLD * 1000) { raf = requestAnimationFrame(tick); return }
      leave()
    }
    raf = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(raf)
      timers.forEach(clearTimeout)
    }
  }, [])

  return null
}
