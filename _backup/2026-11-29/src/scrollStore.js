// A tiny mutable store shared between the DOM (scroll / mouse listeners)
// and the canvas/3D scene. Mutable on purpose to avoid React re-renders 60fps.

export const SECTION_IDS = ['about', 'skills', 'experience', 'project', 'tech', 'contact']

export const store = {
  /** Continuous section index: 0 = about … 5 = contact */
  progress: 0,
  /** Continuous scroll progress ratio: 0..1 */
  scrollRatio: 0,
  scrollY: 0,
  maxScroll: 1,
  /** Normalised pointer, -1..1 on both axes (y up) */
  mouse: { x: 0, y: 0 },
  /** Lenis instance reference */
  lenis: null,
}

let centers = []

function measure() {
  centers = SECTION_IDS.map((id) => {
    const el = document.getElementById(id)
    if (!el) return 0
    return el.offsetTop + el.offsetHeight / 2
  })
}

function update() {
  // If Lenis is active, Lenis on('scroll') drives store
  if (store.lenis) return

  const docH = Math.max(
    document.documentElement.scrollHeight,
    document.body.scrollHeight,
    document.documentElement.offsetHeight,
    document.body.offsetHeight
  )
  const winH = window.innerHeight || 1
  const maxScroll = Math.max(1, docH - winH)
  const scrollY = window.pageYOffset || window.scrollY || 0
  const ratio = Math.min(1, Math.max(0, scrollY / maxScroll))

  store.scrollY = scrollY
  store.maxScroll = maxScroll
  store.scrollRatio = ratio
  store.progress = ratio * (SECTION_IDS.length - 1)
}

export function initScrollStore() {
  const onResize = () => {
    measure()
    update()
  }
  const onMove = (e) => {
    store.mouse.x = (e.clientX / window.innerWidth) * 2 - 1
    store.mouse.y = -((e.clientY / window.innerHeight) * 2 - 1)
  }
  measure()
  update()
  window.addEventListener('scroll', update, { passive: true })
  window.addEventListener('resize', onResize)
  window.addEventListener('pointermove', onMove, { passive: true })

  const ro = new ResizeObserver(onResize)
  ro.observe(document.body)

  return () => {
    window.removeEventListener('scroll', update)
    window.removeEventListener('resize', onResize)
    window.removeEventListener('pointermove', onMove)
    ro.disconnect()
  }
}
