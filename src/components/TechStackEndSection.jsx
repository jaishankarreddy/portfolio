import { useEffect, useRef, useState } from 'react'
import { TechStackFlipSim } from '../physics/TechStackFlipSim'
import { scrollToId } from '../scrollStore'
import { profile } from '../content'

const YEAR = new Date().getFullYear()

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
          // The pile first drops in at 8% visible; after that it just pauses
          // whenever the section leaves the screen and resumes on return.
          if (!entry.isIntersecting) sim.pause()
          else if (sim.isActive || entry.intersectionRatio >= 0.08) sim.resume()
        })
      },
      { threshold: [0, 0.08] }
    )
    io.observe(sectionEl)

    return () => {
      io.disconnect()
      sim.destroy()
      simRef.current = null
    }
  }, [])

  const scrollToTarget = (selector) => {
    scrollToId(selector.replace('#', ''), 2.4)
  }

  const triggerBurst = () => {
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
        <span className="end-meta-corner" />
        <span className="end-meta-corner">16 technologies</span>
      </div>

      <div className="end-footer" aria-hidden="true">
        <span>© {YEAR} {profile.name}</span>
        <span>Bengaluru, India</span>
      </div>

      <div id="end-section-content">
        <h2 id="end-section-title">
          <a
            id="end-section-title-link"
            href="#contact"
            onClick={(e) => {
              e.preventDefault()
              scrollToTarget('#contact')
            }}
          >
            <span className="end-section-title-line">
              <span className="end-section-title-text">Ship your</span>
              <span className="end-section-title-text-hover" aria-hidden="true">Ship your</span>
            </span>
            <span className="end-section-title-line">
              <span className="end-section-title-text">next vision</span>
              <span className="end-section-title-text-hover" aria-hidden="true">next vision</span>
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
          onClick={triggerBurst}
        >
          <span>Scatter stack</span>
          <span aria-hidden="true">↻</span>
        </button>

        <button
          id="end-bottom"
          type="button"
          className="end-action-pill"
          onClick={() => scrollToTarget('#hero')}
        >
          <span>Back to top</span>
          <span aria-hidden="true">↑</span>
        </button>
      </div>
    </section>
  )
}
