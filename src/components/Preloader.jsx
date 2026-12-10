import { useEffect, useRef, useState } from 'react'
import { store } from '../scrollStore'

const MIN_LOAD = 1.4 // s — never faster than this, so the fill reads
const MAX_LOAD = 8 // s — never stuck longer than this on slow networks
const HOLD = 0.45 // s — the finished mark rests (and gets its dot) before the lift
const STRIPS = 5
const OUT = 1.5 // s — curtain lift, start to last strip gone

/**
 * One mark, nothing else: an outlined J fills with ink-light from the bottom as
 * the site loads, takes its red full stop, and the curtain lifts in strips.
 */
export default function Preloader() {
  const markRef = useRef(null)
  const [stage, setStage] = useState('load') // load | set | out
  const [done, setDone] = useState(false)

  useEffect(() => {
    document.documentElement.classList.remove('is-ready')
    const start = performance.now()
    let raf = 0, shown = 0, endAt = 0, timer = 0

    const tick = (now) => {
      const t = (now - start) / 1000
      const target = t > MAX_LOAD ? 1 : Math.min(store.loadProgress, t / MIN_LOAD)
      shown += (target - shown) * 0.09
      if (target >= 1 && shown > 0.996) shown = 1
      markRef.current.style.setProperty('--l', shown.toFixed(4))

      if (shown < 1) { raf = requestAnimationFrame(tick); return }
      if (!endAt) { endAt = now; setStage('set') }
      if (now - endAt < HOLD * 1000) { raf = requestAnimationFrame(tick); return }

      setStage('out')
      document.documentElement.classList.add('is-ready')
      store.lenis?.start()
      timer = setTimeout(() => setDone(true), OUT * 1000)
    }
    raf = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(timer)
      document.documentElement.classList.add('is-ready')
    }
  }, [])

  if (done) return null

  return (
    <div id="j-preloader" className={`pl is-${stage}`} aria-hidden="true">
      <div className="pl-strips">
        {Array.from({ length: STRIPS }, (_, i) => <span key={i} style={{ '--i': i }} />)}
      </div>
      <div className="pl-mark" ref={markRef}>
        <span className="pl-j pl-j--line">J</span>
        <span className="pl-j pl-j--fill">J</span>
        <span className="pl-dot" />
      </div>
    </div>
  )
}
