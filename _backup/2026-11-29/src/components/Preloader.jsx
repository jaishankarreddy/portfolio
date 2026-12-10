import { useEffect, useRef, useState } from 'react'

function expoInOut(t) {
  if (t === 0) return 0
  if (t === 1) return 1
  return (t *= 2) < 1 ? 0.5 * Math.pow(1024, t - 1) : 0.5 * (-Math.pow(2, -10 * (t - 1)) + 2)
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

/**
 * Custom J-Monogram Zoom Portal Preloader.
 * -Phase 1 (0 -> 1.05s): Bespoke obsidian telemetry boot counter [000 -> 100] & cobalt bar
 * -Phase 2 (1.05s -> 1.60s): Bar morphs into the iconic geometric 'J' monogram
 * -Phase 3 (1.60s -> 2.45s): 'J' turns into a cutout portal that rotates & zooms straight into Hero
 */
export default function Preloader({ onPortalOpen, onDone }) {
  const canvasRef = useRef(null)
  const [percent, setPercent] = useState(0)
  const [phase, setPhase] = useState('loading') // 'loading' | 'morph' | 'zoom' | 'done'
  const [isDone, setIsDone] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    document.documentElement.classList.remove('is-ready')
    let rafId = null
    let startedPortal = false
    const startTime = performance.now()

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = window.innerWidth + 2
      const h = window.innerHeight + 2
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
    }
    resize()
    window.addEventListener('resize', resize)

    const drawFrame = (now) => {
      const elapsed = (now - startTime) / 1000
      const w = window.innerWidth + 2
      const h = window.innerHeight + 2
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const unit = Math.floor(Math.min(42, Math.max(22, window.innerWidth / 30)))
      const diagRatio = Math.hypot(w, h) / unit

      // Timings: 5.0s load (0->5.00s) -> morph into J (5.00->5.53s) -> crisp J hold (5.53->5.87s) -> portal zoom (5.87->6.77s)
      const loadDuration = 5.0
      const morphEnd = loadDuration + 0.53
      const zoomStart = morphEnd + 0.34
      const loadRatio = clamp01(elapsed / loadDuration)
      const morphRatio = expoInOut(clamp01((elapsed - loadDuration) / 0.53))
      const zoomRatio = clamp01((elapsed - zoomStart) / 0.90)
      const easedZoom = expoInOut(zoomRatio)

      const curPct = Math.min(100, Math.round(loadRatio * 100))
      setPercent((prev) => (prev !== curPct ? curPct : prev))

      if (elapsed >= zoomStart) {
        setPhase((p) => (p !== 'zoom' ? 'zoom' : p))
        if (!startedPortal) {
          startedPortal = true
          document.documentElement.classList.add('is-ready')
          onPortalOpen?.()
        }
      } else if (elapsed >= loadDuration) {
        setPhase((p) => (p !== 'morph' ? 'morph' : p))
      }

      // Draw backdrop + geometric J portal
      ctx.save()
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)

      // Smooth fade at very end of zoom
      const backdropAlpha = zoomRatio > 0.85 ? clamp01(1 - (zoomRatio - 0.85) / 0.15) : 1
      ctx.globalAlpha = backdropAlpha
      ctx.fillStyle = '#0d0e14'
      ctx.fillRect(0, 0, w, h)

      const scale = (1 + easedZoom * diagRatio) * unit
      ctx.translate(w * 0.5, h * 0.5)
      ctx.rotate(-easedZoom * 0.95)
      ctx.translate(unit * easedZoom * diagRatio, -unit * 0.5 * easedZoom * diagRatio)
      ctx.scale(scale, scale)

      if (morphRatio <= 0.001) {
        // Horizontal minimalist progress bar with cobalt lead
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)'
        ctx.fillRect(-2.6, -0.32, 5.2, 0.64)
        ctx.fillStyle = '#4A57FF'
        ctx.fillRect(-2.6, -0.32, 5.2 * loadRatio, 0.64)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(-2.6 + 5.2 * Math.max(0, loadRatio - 0.12), -0.32, 5.2 * Math.min(0.12, loadRatio), 0.64)
      } else {
        // Bar morphs into signature 'J' monogram and cuts out transparent portal on zoom
        const l = morphRatio
        ctx.translate(-0.2 * l, 0.8 * l)

        const drawJRect = (rx, ry, rw, rh) => {
          // Cut out transparent window as zoom progresses (xor/destination-out portal into Hero!)
          if (zoomRatio > 0) {
            ctx.save()
            ctx.globalCompositeOperation = 'destination-out'
            ctx.fillStyle = '#000'
            ctx.fillRect(rx, ry, rw, rh)
            ctx.restore()
          }
          // Solid J silhouette fading cleanly as it turns into portal aperture
          const solidAlpha = zoomRatio > 0 ? clamp01(1 - easedZoom * 1.45) : 1
          if (solidAlpha > 0.005) {
            ctx.save()
            ctx.globalAlpha = solidAlpha * backdropAlpha
            ctx.fillStyle = zoomRatio > 0 ? '#ffffff' : '#f4f5f8'
            ctx.fillRect(rx, ry, rw, rh)
            ctx.restore()
          }
        }

        // Exact proportional J monogram geometry
        drawJRect(0.3, -3.2 * l - 0.32 * (1 - l), 0.9, 3.8 * l + 0.64 * (1 - l))
        drawJRect(-1.4 * l, 0.6 * l - 0.32 * (1 - l), 2.6 * l + 2.6 * (1 - l), 0.9 * l + 0.64 * (1 - l))
        if (l > 0.08) {
          drawJRect(-1.4 * l, -0.6 * l, 0.9, 1.2 * l)
          drawJRect(-0.8 * l, -3.2 * l, 2.3 * l, 0.8 * l)
        }
      }

      ctx.restore()

      if (zoomRatio >= 1) {
        setPhase('done')
        setIsDone(true)
        onDone?.()
        return
      }
      rafId = requestAnimationFrame(drawFrame)
    }

    rafId = requestAnimationFrame(drawFrame)
    return () => {
      window.removeEventListener('resize', resize)
      if (rafId) cancelAnimationFrame(rafId)
      document.documentElement.classList.add('is-ready')
    }
  }, [onPortalOpen, onDone])

  if (isDone) return null

  return (
    <div
      id="j-preloader"
      className={`j-preloader --${phase}`}
      aria-hidden={phase === 'done'}
    >
      <canvas ref={canvasRef} className="j-preloader-canvas" />

      <div className={`j-preloader-hud ${phase !== 'loading' ? '--fade' : ''}`}>
        <div className="j-preloader-left">
          <span className="j-preloader-tag">JAISHANKAR // SYSTEM INITIALIZATION</span>
          <span className="j-preloader-sub">CALIBRATING 476 SCROLL FRAMES · WEBGL FLUID</span>
        </div>
        <div className="j-preloader-counter" aria-live="off">
          <span className="j-preloader-bracket">[</span>
          <span className="j-preloader-num">{String(percent).padStart(3, '0')}</span>
          <span className="j-preloader-unit">%</span>
          <span className="j-preloader-bracket">]</span>
        </div>
      </div>
    </div>
  )
}
