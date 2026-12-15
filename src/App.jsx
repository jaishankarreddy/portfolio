import { useEffect, useState } from 'react'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import Chrome from './components/Chrome'
import Hero from './components/Hero'
import { Receipt, StickerWall } from './components/Extras'
import {
  Contact,
  CursorLabel,
  Experience,
  Process,
  Work,
  WorkPortal,
} from './components/Sections'
import Preloader from './components/Preloader'
import ScrollRail from './components/ScrollRail'
import { initScrollStore, scrollToId, store, updateScroll } from './scrollStore'
import { initMagneticHover } from './utils/magneticHover'

// Below the fold, mounted one at a time in idle moments after the first paint
// (the loader covers the page meanwhile), so the start-up work never lands as
// one long block. The loader waits for the last one (store.staged).
const LATER = [WorkPortal, Work, Process, Experience, StickerWall, Receipt, Contact]
const idle = window.requestIdleCallback
  ? (fn) => { const id = requestIdleCallback(fn, { timeout: 250 }); return () => cancelIdleCallback(id) }
  : (fn) => { const id = setTimeout(fn, 16); return () => clearTimeout(id) }
let stagedDone
store.staged = new Promise((res) => (stagedDone = res))

export default function App() {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    if (shown >= LATER.length) { stagedDone(); return }
    return idle(() => setShown((n) => n + 1))
  }, [shown])


  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
    window.scrollTo(0, 0)

    // In-page links scroll smoothly and leave the address bar clean (no #contact)
    if (location.hash) history.replaceState(null, '', location.pathname + location.search)
    const onAnchor = (e) => {
      const a = e.target.closest?.('a[href^="#"]')
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey) return
      const id = a.getAttribute('href').slice(1)
      if (!id || !document.getElementById(id)) return
      e.preventDefault()
      scrollToId(id)
    }
    document.addEventListener('click', onAnchor)

    const cleanupStore = initScrollStore()
    const reduced = store.reducedMotion

    const lenis = reduced
      ? null
      : new Lenis({ lerp: 0.1, smoothWheel: true, wheelMultiplier: 1, touchMultiplier: 1.6 })
    store.lenis = lenis
    // Locked until the preloader opens its portal.
    if (lenis && !document.documentElement.classList.contains('is-ready')) lenis.stop()

    let raf = 0
    const loop = (time) => {
      if (lenis) {
        lenis.raf(time)
        updateScroll(lenis.animatedScroll)
      } else {
        updateScroll(window.scrollY)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    // one fluid trail over the whole site: above every section, under the header and
    // cursor. Its shaders compile on the first pointer move, not during the page load.
    const fluidWrap = document.querySelector('.fluid-cursor-wrap')
    let fluid = null, gone = false
    const startFluid = (e) => {
      window.removeEventListener('pointermove', startFluid)
      import('./webgl/FluidCursor').then(({ FluidCursor }) => {
        if (gone) return
        fluid = new FluidCursor(fluidWrap, {
          isDark: () => store.onDark || document.documentElement.dataset.theme === 'dark',
        })
        fluid.onPointerMove?.(e)
      })
    }
    if (!reduced && fluidWrap) window.addEventListener('pointermove', startFluid, { passive: true })
    const cleanupMagnetic = initMagneticHover('#header-right-talk-btn, #header-right-menu-btn')
    // the contact button mounts with the later sections
    let cleanupSubmit = null
    store.staged.then(() => { if (!gone) cleanupSubmit = initMagneticHover('.submit-btn') })

    return () => {
      cancelAnimationFrame(raf)
      lenis?.destroy()
      store.lenis = null
      cleanupStore()
      gone = true
      window.removeEventListener('pointermove', startFluid)
      fluid?.destroy?.()
      cleanupMagnetic?.()
      cleanupSubmit?.()
      document.removeEventListener('click', onAnchor)
    }
  }, [])

  return (
    <>
      <Preloader />
      <a className="skip-link" href="#about">Skip intro</a>

      <div className="fluid-cursor-wrap" aria-hidden="true" />
      <div className="paper" aria-hidden="true" />

      <Chrome />
      <CursorLabel />
      <ScrollRail />

      <main>
        <Hero />
        {LATER.slice(0, shown).map((Section, i) => <Section key={i} />)}
      </main>
    </>
  )
}
