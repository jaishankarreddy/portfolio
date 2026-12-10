import { useEffect, useRef, useState } from 'react'
import { TechStackFlipSim } from '../physics/TechStackFlipSim'
import { soundManager } from '../audio/soundManager'
import { store } from '../scrollStore'

export default function TechStackEndSection() {
  const sectionRef = useRef(null)
  const canvasRef = useRef(null)
  const simRef = useRef(null)
  const [hoveredTech, setHoveredTech] = useState(null)

  useEffect(() => {
    const sectionEl = sectionRef.current
    const canvasEl = canvasRef.current
    if (!sectionEl || !canvasEl) return

    const sim = new TechStackFlipSim(canvasEl, {
      onHoverTech: (label) => {
        setHoveredTech((prev) => (prev === label ? prev : label))
      }
    })
    simRef.current = sim

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            sim.activate()
          }
        })
      },
      { threshold: 0.08 }
    )
    io.observe(sectionEl)

    return () => {
      io.disconnect()
      sim.destroy()
      simRef.current = null
    }
  }, [])

  const scrollToTarget = (selector) => {
    soundManager.playClick()
    const el = document.querySelector(selector)
    if (!el) return
    if (store.lenis) {
      store.lenis.scrollTo(el, { duration: 1.4 })
    } else {
      el.scrollIntoView({ behavior: 'smooth' })
    }
  }

  const triggerBurst = () => {
    soundManager.playWaterRipple()
    simRef.current?.burst()
  }

  return (
    <section
      id="end-section"
      ref={sectionRef}
      className="end-section"
      aria-label="Interactive Tech Stack Playground CTA"
    >
      <canvas
        ref={canvasRef}
        className="end-physics-canvas"
        aria-hidden="true"
      />

      {/* Bespoke Telemetry Corner Labels */}
      <div className="end-meta-corners" aria-hidden="true">
        <span className="end-meta-corner">BLR · 12.97° N</span>
        <span className="end-meta-corner">STACK // 16 TECHNOLOGIES</span>
      </div>

      <div id="end-section-content">
        <h2 id="end-section-title">
          <a
            id="end-section-title-link"
            href="#contact"
            onMouseEnter={() => soundManager.playHover()}
            onClick={(e) => {
              e.preventDefault()
              scrollToTarget('#contact')
            }}
          >
            <span className="end-section-title-line">
              <span className="end-section-title-text">SHIP YOUR</span>
              <span className="end-section-title-text-hover" aria-hidden="true">SHIP YOUR</span>
            </span>
            <span className="end-section-title-line">
              <span className="end-section-title-text">NEXT VISION</span>
              <span className="end-section-title-text-hover" aria-hidden="true">NEXT VISION</span>
            </span>
          </a>
        </h2>

        <div id="end-section-subtitle">
          <span id="end-section-subtitle-text">
            {hoveredTech
              ? `Stack // ${hoveredTech} — hold pointer to emit.`
              : 'The tools I build with. Hover or hold pointer to scatter.'}
          </span>
        </div>
      </div>

      <div className="end-action-bar">
        <button
          type="button"
          className="end-action-pill end-action-pill--accent"
          onMouseEnter={() => soundManager.playHover()}
          onClick={triggerBurst}
        >
          <span>SCATTER STACK</span>
          <span aria-hidden="true">↻</span>
        </button>

        <button
          id="end-bottom"
          type="button"
          className="end-action-pill"
          onMouseEnter={() => soundManager.playHover()}
          onClick={() => scrollToTarget('#about')}
        >
          <span>BACK TO TOP</span>
          <span aria-hidden="true">↑</span>
        </button>
      </div>
    </section>
  )
}
