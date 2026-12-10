import { useEffect, useRef, useState } from 'react'
import { store } from '../scrollStore'
import { profile } from '../content'

const MIN_LOAD = 1.2 // s — never faster than this, so the intro reads
const MAX_LOAD = 8 // s — never stuck longer than this on slow networks
const MORPH = 0.5
const HOLD = 0.22
const ZOOM = 0.9

const INK = '#0d0e14'
const PAPER = '#f4f5f8'
const ACCENT = '#b83a26'

function expoInOut(t) {
  if (t === 0) return 0
  if (t === 1) return 1
  return (t *= 2) < 1 ? 0.5 * Math.pow(1024, t - 1) : 0.5 * (-Math.pow(2, -10 * (t - 1)) + 2)
}
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)

/**
 * J-monogram portal preloader: a progress bar tracks real frame loading,
 * morphs into a 'J', and the J becomes a window that zooms into the hero.
 */
export default function Preloader() {
  const canvasRef = useRef(null)
  const [percent, setPercent] = useState(0)
  const [phase, setPhase] = useState('loading') // loading | morph | zoom
  const [isDone, setIsDone] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!ctx) return

    document.documentElement.classList.remove('is-ready')
    let raf = 0
    let portalOpened = false
    let shown = 0
    let loadEnd = null
    const start = performance.now()

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round((window.innerWidth + 2) * dpr)
      canvas.height = Math.round((window.innerHeight + 2) * dpr)
      canvas.style.width = `${window.innerWidth + 2}px`
      canvas.style.height = `${window.innerHeight + 2}px`
    }
    resize()
    window.addEventListener('resize', resize)

    const draw = (now) => {
      const elapsed = (now - start) / 1000
      const w = window.innerWidth + 2
      const h = window.innerHeight + 2
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const unit = Math.floor(Math.min(42, Math.max(22, window.innerWidth / 30)))
      const diag = Math.hypot(w, h) / unit

      const target = elapsed > MAX_LOAD ? 1 : Math.min(store.loadProgress, elapsed / MIN_LOAD)
      shown += (target - shown) * 0.12
      if (target >= 1 && shown > 0.995) shown = 1
      if (shown >= 1 && loadEnd === null) loadEnd = elapsed

      const morphStart = loadEnd ?? Infinity
      const zoomStart = morphStart + MORPH + HOLD
      const morph = expoInOut(clamp01((elapsed - morphStart) / MORPH))
      const zoomT = clamp01((elapsed - zoomStart) / ZOOM)
      const zoom = expoInOut(zoomT)

      const pct = Math.round(shown * 100)
      setPercent((p) => (p !== pct ? pct : p))

      if (elapsed >= zoomStart) {
        setPhase((p) => (p !== 'zoom' ? 'zoom' : p))
        if (!portalOpened) {
          portalOpened = true
          document.documentElement.classList.add('is-ready')
          store.lenis?.start()
        }
      } else if (elapsed >= morphStart) {
        setPhase((p) => (p !== 'morph' ? 'morph' : p))
      }

      ctx.save()
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)

      const backdropAlpha = zoomT > 0.85 ? clamp01(1 - (zoomT - 0.85) / 0.15) : 1
      ctx.globalAlpha = backdropAlpha
      ctx.fillStyle = INK
      ctx.fillRect(0, 0, w, h)

      const scale = (1 + zoom * diag) * unit
      ctx.translate(w * 0.5, h * 0.5)
      ctx.rotate(-zoom * 0.95)
      ctx.translate(unit * zoom * diag, -unit * 0.5 * zoom * diag)
      ctx.scale(scale, scale)

      if (morph <= 0.001) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)'
        ctx.fillRect(-2.6, -0.32, 5.2, 0.64)
        ctx.fillStyle = ACCENT
        ctx.fillRect(-2.6, -0.32, 5.2 * shown, 0.64)
      } else {
        const l = morph
        ctx.translate(-0.2 * l, 0.8 * l)
        const rect = (rx, ry, rw, rh) => {
          if (zoomT > 0) {
            // cut a transparent window — the hero shows through the J
            ctx.save()
            ctx.globalCompositeOperation = 'destination-out'
            ctx.fillRect(rx, ry, rw, rh)
            ctx.restore()
          }
          const solid = zoomT > 0 ? clamp01(1 - zoom * 1.45) : 1
          if (solid > 0.005) {
            ctx.save()
            ctx.globalAlpha = solid * backdropAlpha
            ctx.fillStyle = PAPER
            ctx.fillRect(rx, ry, rw, rh)
            ctx.restore()
          }
        }
        rect(0.3, -3.2 * l - 0.32 * (1 - l), 0.9, 3.8 * l + 0.64 * (1 - l))
        rect(-1.4 * l, 0.6 * l - 0.32 * (1 - l), 2.6 * l + 2.6 * (1 - l), 0.9 * l + 0.64 * (1 - l))
        if (l > 0.08) {
          rect(-1.4 * l, -0.6 * l, 0.9, 1.2 * l)
          rect(-0.8 * l, -3.2 * l, 2.3 * l, 0.8 * l)
        }
      }
      ctx.restore()

      if (zoomT >= 1) {
        setIsDone(true)
        return
      }
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)

    return () => {
      window.removeEventListener('resize', resize)
      cancelAnimationFrame(raf)
      document.documentElement.classList.add('is-ready')
    }
  }, [])

  if (isDone) return null

  return (
    <div id="j-preloader" className={`j-preloader is-${phase}`} aria-hidden="true">
      <canvas ref={canvasRef} className="j-preloader-canvas" />
      <div className={`j-preloader-hud${phase !== 'loading' ? ' is-fading' : ''}`}>
        <div className="j-preloader-left">
          <span className="j-preloader-tag">{profile.name}</span>
          <span className="j-preloader-sub">{profile.role} — Portfolio</span>
        </div>
        <div className="j-preloader-counter">
          <span className="j-preloader-num">{String(percent).padStart(3, '0')}</span>
          <span className="j-preloader-unit">%</span>
        </div>
      </div>
    </div>
  )
}
