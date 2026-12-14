import { useEffect } from 'react'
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
import { work } from './content'
import { FluidCursor } from './webgl/FluidCursor'
import { initMagneticHover } from './utils/magneticHover'

/** Preloader progress: display font + the first project screenshots */
function trackLoading() {
  const jobs = [
    document.fonts?.load('600 200px "Clash Display"').catch(() => {}) ?? Promise.resolve(),
    document.fonts?.ready ?? Promise.resolve(),
    ...work.projects.slice(0, 4).map(
      (p) =>
        new Promise((res) => {
          const img = new Image()
          img.onload = img.onerror = res
          img.src = p.image
        }),
    ),
  ]
  let done = 0
  store.loadProgress = 0
  jobs.forEach((j) => j.then(() => (store.loadProgress = ++done / jobs.length)))
}

export default function App() {

  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
    window.scrollTo(0, 0)
    trackLoading()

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

    // one fluid trail over the whole site: above every section, under the header and cursor
    const fluidWrap = document.querySelector('.fluid-cursor-wrap')
    // dark theme only: on light paper the trail read as smudges
    const fluid = !reduced && fluidWrap ? new FluidCursor(fluidWrap, {
      isActive: () => document.documentElement.dataset.theme === 'dark',
      isDark: () => store.onDark || document.documentElement.dataset.theme === 'dark',
    }) : null
    const cleanupMagnetic = initMagneticHover('#header-right-talk-btn, #header-right-menu-btn, .submit-btn')

    return () => {
      cancelAnimationFrame(raf)
      lenis?.destroy()
      store.lenis = null
      cleanupStore()
      fluid?.destroy?.()
      cleanupMagnetic?.()
      document.removeEventListener('click', onAnchor)
    }
  }, [])

  return (
    <>
      <Preloader />
      <a className="skip-link" href="#about">Skip intro</a>

      <div className="fluid-cursor-wrap" aria-hidden="true" />
      <div className="paper" aria-hidden="true" />
      <div className="grain" aria-hidden="true" />

      <Chrome />
      <CursorLabel />
      <ScrollRail />

      <main>
        <Hero />
        <WorkPortal />
        <Work />
        <Process />
        <Experience />
        <StickerWall />
        <Receipt />
        <Contact />
      </main>
    </>
  )
}
