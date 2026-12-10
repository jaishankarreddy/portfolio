// Magnetic cursor attraction & hover spring physics matching localhost:5174

export function initMagneticHover(
  selector = '.expertise-pill, .skill-pill, .tag-pill, .project-tab-pill, .hero-btn-primary, .hero-btn-secondary, .primary-btn, .secondary-btn, .submit-btn, .social-link, #header-right-talk-btn, #header-right-menu-btn'
) {
  const cleanups = []

  const elements = Array.from(document.querySelectorAll(selector))
  elements.forEach((el) => {
    let bounds = el.getBoundingClientRect()
    let targetX = 0
    let targetY = 0
    let currentX = 0
    let currentY = 0
    let isHovered = false
    let rafId = null

    const updateBounds = () => {
      bounds = el.getBoundingClientRect()
    }

    const animate = () => {
      currentX += (targetX - currentX) * 0.18
      currentY += (targetY - currentY) * 0.18
      const scale = isHovered ? 1.04 : 1.0
      el.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0) scale(${scale})`

      if (
        isHovered ||
        Math.abs(targetX - currentX) > 0.05 ||
        Math.abs(targetY - currentY) > 0.05
      ) {
        rafId = requestAnimationFrame(animate)
      } else {
        el.style.transform = ''
        rafId = null
      }
    }

    const onEnter = () => {
      isHovered = true
      updateBounds()
      if (!rafId) rafId = requestAnimationFrame(animate)
    }

    const onMove = (e) => {
      const centerX = bounds.left + bounds.width / 2
      const centerY = bounds.top + bounds.height / 2
      const deltaX = (e.clientX - centerX) * 0.28
      const deltaY = (e.clientY - centerY) * 0.28
      targetX = Math.max(-18, Math.min(18, deltaX))
      targetY = Math.max(-12, Math.min(12, deltaY))
      if (!rafId) rafId = requestAnimationFrame(animate)
    }

    const onLeave = () => {
      isHovered = false
      targetX = 0
      targetY = 0
      if (!rafId) rafId = requestAnimationFrame(animate)
    }

    const onDown = () => {
      el.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0) scale(0.95)`
    }

    el.addEventListener('mouseenter', onEnter)
    el.addEventListener('mousemove', onMove)
    el.addEventListener('mouseleave', onLeave)
    el.addEventListener('mousedown', onDown)

    cleanups.push(() => {
      if (rafId) cancelAnimationFrame(rafId)
      el.removeEventListener('mouseenter', onEnter)
      el.removeEventListener('mousemove', onMove)
      el.removeEventListener('mouseleave', onLeave)
      el.removeEventListener('mousedown', onDown)
      el.style.transform = ''
    })
  })

  return () => {
    cleanups.forEach((fn) => fn())
  }
}
