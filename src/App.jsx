import { useEffect, useRef } from 'react'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import Chrome from './components/Chrome'
import DotHero from './components/DotHero'
import {
  Bands,
  Contact,
  CursorLabel,
  Experience,
  Process,
  Shutter,
  Skills,
  StackTunnel,
  Work,
} from './components/Sections'
import TechStackEndSection from './components/TechStackEndSection'
import Preloader from './components/Preloader'
import { initScrollStore, store, updateScroll } from './scrollStore'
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
  const cursorWrapRef = useRef(null)

  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
    window.scrollTo(0, 0)
    trackLoading()

    const cleanupStore = initScrollStore()
    const reduced = store.reducedMotion

    const lenis = reduced
      ? null
      : new Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 0.9, touchMultiplier: 1.6 })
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

    const fluid = !reduced && cursorWrapRef.current ? new FluidCursor(cursorWrapRef.current) : null
    const cleanupMagnetic = initMagneticHover('#header-right-talk-btn, #header-right-menu-btn, .submit-btn')

    return () => {
      cancelAnimationFrame(raf)
      lenis?.destroy()
      store.lenis = null
      cleanupStore()
      fluid?.destroy?.()
      cleanupMagnetic?.()
    }
  }, [])

  return (
    <>
      <Preloader />
      <a className="skip-link" href="#about">Skip intro</a>

      <div ref={cursorWrapRef} className="fluid-cursor-wrap" aria-hidden="true" />
      <div className="paper" aria-hidden="true" />
      <div className="grain" aria-hidden="true" />

      <Chrome />
      <CursorLabel />

      <main>
        <DotHero />
        <StackTunnel />
        <Skills />
        <Shutter />
        <Work />
        <Process />
        <Bands />
        <Experience />
        <Contact />
        <TechStackEndSection />
      </main>
    </>
  )
}
