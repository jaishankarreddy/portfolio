import { useEffect, useRef } from 'react'
import { store, subscribe } from '../scrollStore'

/**
 * A thin scroll rail in place of the native bar. It inverts against whatever
 * sits under it (paper or ink), shows while you scroll or hover, and can be
 * dragged. Native scrolling, keys and wheel are untouched.
 */
export default function ScrollRail() {
  const railRef = useRef(null)
  const thumbRef = useRef(null)

  useEffect(() => {
    const rail = railRef.current
    const thumb = thumbRef.current
    let vh = 0, docH = 1, thumbH = 0, raf = 0, idle = 0, drag = null

    const measure = () => {
      vh = window.innerHeight
      docH = Math.max(vh + 1, document.documentElement.scrollHeight)
      thumbH = Math.max(48, (vh / docH) * vh)
      thumb.style.height = `${thumbH.toFixed(1)}px`
      draw()
    }
    const draw = () => {
      raf = 0
      const p = Math.min(1, Math.max(0, store.scrollY / (docH - vh)))
      thumb.style.transform = `translate3d(0,${(p * (vh - thumbH)).toFixed(1)}px,0)`
    }
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(draw)
      rail.classList.add('is-active')
      clearTimeout(idle)
      idle = setTimeout(() => !drag && rail.classList.remove('is-active'), 1100)
    }

    const toY = (clientY) => ((clientY - drag.offset) / (vh - thumbH)) * (docH - vh)
    const scrollTo = (y) => (store.lenis ? store.lenis.scrollTo(y, { immediate: true }) : window.scrollTo(0, y))
    const onDown = (e) => {
      e.preventDefault()
      const r = thumb.getBoundingClientRect()
      const onThumb = e.target === thumb
      drag = { offset: onThumb ? e.clientY - r.top : thumbH / 2 }
      rail.classList.add('is-dragging')
      if (!onThumb) scrollTo(toY(e.clientY))
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp, { once: true })
    }
    const onMove = (e) => drag && scrollTo(toY(e.clientY))
    const onUp = () => {
      drag = null
      rail.classList.remove('is-dragging')
      window.removeEventListener('pointermove', onMove)
      wake()
    }

    const ro = new ResizeObserver(measure)
    ro.observe(document.body)
    window.addEventListener('resize', measure)
    rail.addEventListener('pointerdown', onDown)
    const unsub = subscribe(wake)
    measure()
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(idle)
      ro.disconnect()
      unsub()
      window.removeEventListener('resize', measure)
      window.removeEventListener('pointermove', onMove)
      rail.removeEventListener('pointerdown', onDown)
    }
  }, [])

  return (
    <div ref={railRef} className="scroll-rail" aria-hidden="true">
      <span ref={thumbRef} className="scroll-rail-thumb" />
    </div>
  )
}
