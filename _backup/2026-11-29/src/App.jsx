import { useEffect, useRef } from 'react'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import Background from './components/Background'
import Chrome from './components/Chrome'
import { About, Contact, Experience, Project, Skills, Tech } from './components/Sections'
import TechStackEndSection from './components/TechStackEndSection'
import ScrollCanvas from './components/ScrollCanvas'
import { HeroNameBack, HeroNameFront } from './components/HeroNameBackdrop'
import Preloader from './components/Preloader'
import { initScrollStore, store } from './scrollStore'
import { FluidCursor } from './webgl/FluidCursor'
import { observeScramble } from './utils/scrambleText'
import { initMagneticHover } from './utils/magneticHover'

export default function App() {
  const cursorWrapRef = useRef(null)

  useEffect(() => {
    // 1. Initialize custom scroll store
    const cleanupStore = initScrollStore()

    // 2. Initialize Lenis smooth scroll
    const lenis = new Lenis({
      duration: 0.9,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: true,
      wheelMultiplier: 1.15,
      touchMultiplier: 2.0,
      infinite: false,
    })

    store.lenis = lenis
    window.lenis = lenis

    // Sync Lenis scroll with store
    lenis.on('scroll', (e) => {
      store.scrollY = e.scroll
      store.maxScroll = e.limit
      store.scrollRatio = e.progress
      store.progress = e.progress * 5
    })

    // requestAnimationFrame loop for Lenis + 60fps spatial drift on open editorial blocks
    const driftTargets = Array.from(document.querySelectorAll('.editorial-surface'))
    let rafId
    function raf(time) {
      lenis.raf(time)
      const vh = window.innerHeight || 1
      for (let i = 0; i < driftTargets.length; i++) {
        const el = driftTargets[i]
        const sec = el.closest('.section')
        if (!sec) continue
        const r = sec.getBoundingClientRect()
        if (r.bottom > -120 && r.top < vh + 120) {
          const norm = Math.max(-1, Math.min(1, r.top / vh))
          el.style.setProperty('--drift', norm.toFixed(4))
        }
      }
      rafId = requestAnimationFrame(raf)
    }
    rafId = requestAnimationFrame(raf)

    // Intercept in-page anchor links for smooth Lenis scrolling
    const handleAnchorClick = (e) => {
      const anchor = e.target.closest('a[href^="#"]')
      if (!anchor) return
      const href = anchor.getAttribute('href')
      if (href && href.startsWith('#')) {
        const target = document.querySelector(href)
        if (target) {
          e.preventDefault()
          lenis.scrollTo(target, { offset: 0, duration: 1.3 })
        }
      }
    }
    document.addEventListener('click', handleAnchorClick)

    // 3. Toggle .is-in on sections as they enter/leave → CSS animates .reveal children
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.target.classList.toggle('is-in', e.isIntersecting)),
      { threshold: 0.25 },
    )
    document.querySelectorAll('.section').forEach((s) => io.observe(s))
    document.querySelector('#about')?.classList.add('is-in')

    // 4. Card Entering Water Observer
    const waterIo = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('in-view')
          }
        })
      },
      { threshold: 0.15 }
    )
    document.querySelectorAll('.water-card-enter').forEach((el) => waterIo.observe(el))

    // 5. Initialize Iridescent Fluid Cursor Background Effect (fresh WebGL canvas)
    let fluidCursor
    if (cursorWrapRef.current) {
      fluidCursor = new FluidCursor(cursorWrapRef.current)
    }

    // 6. Observe scramble text elements
    const scrambleIo = observeScramble('.lusion-work-tags, .intel-code, .category-title')

    // 7. Magnetic cursor hover physics on pills & interactive buttons
    const cleanupMagnetic = initMagneticHover()

    return () => {
      cleanupStore?.()
      cancelAnimationFrame(rafId)
      lenis.destroy()
      store.lenis = null
      document.removeEventListener('click', handleAnchorClick)
      io.disconnect()
      waterIo.disconnect()
      scrambleIo?.disconnect?.()
      fluidCursor?.destroy?.()
      cleanupMagnetic?.()
    }
  }, [])

  return (
    <>
      {/* J-Monogram Portal Zoom Preloader */}
      <Preloader />

      {/* WebGL FBO Curl-Noise Fluid Background Effect Container */}
      <div ref={cursorWrapRef} className="fluid-cursor-wrap" aria-hidden="true" />

      <Background />
      <HeroNameBack />
      <div className="scene-wrap">
        <ScrollCanvas />
      </div>
      <HeroNameFront />
      <Chrome />
      <main>
        <About />
        <Skills />
        <Experience />
        <Project />
        <Tech />
        <Contact />
        <TechStackEndSection />
      </main>
    </>
  )
}
