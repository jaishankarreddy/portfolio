import { useEffect, useRef } from 'react'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import Chrome from './components/Chrome'
import { About, Bands, Contact, Craft, Experience, Hero, Skills, StackTunnel, Work } from './components/Sections'
import TechStackEndSection from './components/TechStackEndSection'
import ScrollCanvas from './components/ScrollCanvas'
import { HeroNameBack, HeroNameFront } from './components/HeroNameBackdrop'
import Preloader from './components/Preloader'
import { initScrollStore, store, updateScroll } from './scrollStore'
import { FluidCursor } from './webgl/FluidCursor'
import { initMagneticHover } from './utils/magneticHover'

export default function App() {
  const cursorWrapRef = useRef(null)

  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
    window.scrollTo(0, 0)

    const cleanupStore = initScrollStore()
    const reduced = store.reducedMotion

    // Smooth scroll (skipped for reduced-motion users — native scroll instead).
    const lenis = reduced
      ? null
      : new Lenis({
          lerp: 0.085,
          smoothWheel: true,
          wheelMultiplier: 0.9,
          touchMultiplier: 1.6,
        })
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
      <HeroNameBack />
      <div className="scene-wrap">
        <ScrollCanvas />
      </div>
      <HeroNameFront />

      <Chrome />

      <main>
        <Hero />
        <About />
        <StackTunnel />
        <Skills />
        <Work />
        <Craft />
        <Bands />
        <Experience />
        <Contact />
        <TechStackEndSection />
      </main>
    </>
  )
}
