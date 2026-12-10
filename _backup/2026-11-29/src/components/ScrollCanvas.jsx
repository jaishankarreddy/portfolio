import { useEffect, useRef } from 'react'
import { store } from '../scrollStore'

const TOTAL_FRAMES = 476
const CUTOUT_FRAMES = 50

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

export default function ScrollCanvas() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) return

    let animId = null
    let needsRender = true
    let currentFrame = 0
    let lastDrawnFrame = -1
    let smoothMx = 0
    let smoothMy = 0
    let lastDrawnMx = 0
    let lastDrawnMy = 0

    // Progressive loaders: full studio WebP frames + Hero transparent cutout WebPs
    const images = new Array(TOTAL_FRAMES)
    const cutouts = new Array(CUTOUT_FRAMES)

    function getBestFrom(arr, idx, len) {
      const direct = arr[idx]
      if (direct && direct.complete && direct.naturalWidth > 0) {
        return direct
      }
      for (let offset = 1; offset < len; offset++) {
        const prev = idx - offset
        if (prev >= 0 && arr[prev]?.complete && arr[prev]?.naturalWidth > 0) {
          return arr[prev]
        }
        const next = idx + offset
        if (next < len && arr[next]?.complete && arr[next]?.naturalWidth > 0) {
          return arr[next]
        }
      }
      return null
    }

    function drawScaledImage(img, dpr, w, h, px, py, scaleBoost, alpha = 1, mobileHeroBlend = 0) {
      const nw = img.naturalWidth || 1920
      const nh = img.naturalHeight || 1080
      const fullScale = Math.max(w / nw, h / nh)
      // On narrow mobile Hero cutout (mobileHeroBlend: 1 -> 0 on scroll), frame at ~78% height
      // docked to bottom so behind-head monumental name reads clearly without cropping!
      const mobileFitScale = (h * 0.78) / nh
      const responsiveScale = w < 768 && mobileHeroBlend > 0
        ? fullScale + (mobileFitScale - fullScale) * mobileHeroBlend
        : fullScale
      const sw = nw * responsiveScale * scaleBoost
      const sh = nh * responsiveScale * scaleBoost
      const rawOx = (w - sw) * 0.5 + px
      const ox = sw >= w ? clamp(rawOx, w - sw, 0) : rawOx
      const offsetY = w < 768 ? 0.42 : 0.52
      const baseOy = w < 768 && mobileHeroBlend > 0
        ? (Math.min(0, (h - nh * fullScale * scaleBoost) * offsetY) * (1 - mobileHeroBlend)) +
          ((h - sh) * mobileHeroBlend)
        : Math.min(0, (h - sh) * offsetY)
      const oy = sh >= h ? clamp(baseOy + py, h - sh, 0) : baseOy + py

      if (alpha < 0.999) ctx.globalAlpha = alpha
      ctx.drawImage(img, 0, 0, nw, nh, ox, oy, sw, sh)
      if (alpha < 0.999) ctx.globalAlpha = 1
    }

    function updateHeroBackdropCSS(f) {
      const back = document.getElementById('hero-name-back')
      const front = document.getElementById('hero-name-front')
      if (!back && !front) return

      // Scroll exit progress: holds crisp across 0..5, animates cleanly away across 5..44
      const exitT = smoothstep(4, 44, f)
      const alpha = 1 - smoothstep(10, 44, f)
      const parallaxStrength = 1 - smoothstep(8, 44, f)

      const isMobile = window.innerWidth <= 768
      const mulX = isMobile ? 10 : 26
      const mulY = isMobile ? 6 : 15

      // True 3-plane parallax:
      // Back ("Jaishankar", z:1) moves opposite to pointer; Middle (Avatar, z:2) shifts slightly with pointer;
      // Front ("Reddy", z:3) moves more strongly in front plane.
      const tx1 = (-smoothMx * mulX * parallaxStrength) - exitT * (isMobile ? 48 : 110)
      const ty1 = (-smoothMy * mulY * parallaxStrength) - exitT * (isMobile ? 28 : 54)
      const tx2 = (smoothMx * (mulX * 1.25) * parallaxStrength) + exitT * (isMobile ? 48 : 110)
      const ty2 = (smoothMy * (mulY * 1.15) * parallaxStrength) + exitT * (isMobile ? 22 : 42)
      const scale = 1 + exitT * 0.06
      const vis = alpha <= 0.005 ? 'hidden' : 'visible'

      if (back) {
        back.style.setProperty('--htop-x', `${tx1.toFixed(2)}px`)
        back.style.setProperty('--htop-y', `${ty1.toFixed(2)}px`)
        back.style.setProperty('--h-scale', scale.toFixed(4))
        back.style.setProperty('--h-alpha', alpha.toFixed(4))
        back.style.visibility = vis
      }
      if (front) {
        front.style.setProperty('--hbot-x', `${tx2.toFixed(2)}px`)
        front.style.setProperty('--hbot-y', `${ty2.toFixed(2)}px`)
        front.style.setProperty('--h-scale', scale.toFixed(4))
        front.style.setProperty('--h-alpha', alpha.toFixed(4))
        front.style.visibility = vis
      }
    }

    function renderFrame(idx, exactF = idx) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = canvas.width / dpr
      const h = canvas.height / dpr

      // Hero cutout phase: frames 0..49
      const inCutoutZone = idx < CUTOUT_FRAMES

      if (inCutoutZone) {
        const cutExact = Boolean(cutouts[idx]?.complete && cutouts[idx]?.naturalWidth > 0)
        const cutImg = cutExact ? cutouts[idx] : getBestFrom(cutouts, idx, CUTOUT_FRAMES)

        if (cutImg) {
          const parallaxStrength = 1 - smoothstep(8, 44, exactF)
          const bgBlend = smoothstep(28, 48, exactF)
          const px = smoothMx * (w < 768 ? 8 : 19) * parallaxStrength
          const py = smoothMy * (w < 768 ? 5 : 11) * parallaxStrength
          // Micro overscan during parallax keeps shirt bottom glued cleanly to bottom edge
          const scaleBoost = 1 + 0.025 * parallaxStrength

          ctx.clearRect(0, 0, w, h)

          if (bgBlend > 0.01) {
            const fullImg = images[idx]?.complete && images[idx]?.naturalWidth > 0
              ? images[idx]
              : getBestFrom(images, idx, TOTAL_FRAMES)
            if (fullImg) {
              drawScaledImage(fullImg, dpr, w, h, px, py, scaleBoost, bgBlend, parallaxStrength)
            }
          }

          drawScaledImage(cutImg, dpr, w, h, px, py, scaleBoost, 1, parallaxStrength)
          return { drawn: true, exact: cutExact }
        }
      }

      const exactLoaded = Boolean(images[idx] && images[idx].complete && images[idx].naturalWidth > 0)
      const img = exactLoaded ? images[idx] : getBestFrom(images, idx, TOTAL_FRAMES)
      if (!img) return { drawn: false, exact: false }

      ctx.clearRect(0, 0, w, h)
      drawScaledImage(img, dpr, w, h, 0, 0, 1, 1)
      return { drawn: true, exact: exactLoaded }
    }

    function loadCutout(idx) {
      if (idx < 0 || idx >= CUTOUT_FRAMES || cutouts[idx]) return
      const pad = String(idx + 1).padStart(4, '0')
      const img = new Image()
      img.src = `/frames_cutout/frame_${pad}.webp`
      img.onload = () => {
        needsRender = true
        if (lastDrawnFrame === -1) {
          const target = Math.min(TOTAL_FRAMES - 1, Math.max(0, Math.round(currentFrame)))
          const res = renderFrame(target, currentFrame)
          if (res.drawn && res.exact) {
            lastDrawnFrame = target
            needsRender = false
          }
        }
      }
      cutouts[idx] = img
    }

    function loadFrame(idx) {
      if (images[idx]) return images[idx]
      const pad = String(idx + 1).padStart(4, '0')
      const img = new Image()
      img.src = `/frames/frame_${pad}.webp`
      img.onload = () => {
        needsRender = true
        if (lastDrawnFrame === -1) {
          const target = Math.min(TOTAL_FRAMES - 1, Math.max(0, Math.round(currentFrame)))
          const res = renderFrame(target, currentFrame)
          if (res.drawn && res.exact) {
            lastDrawnFrame = target
            needsRender = false
          }
        }
      }
      images[idx] = img
      return img
    }

    // Prioritize first 20 Hero cutout frames immediately, then remaining 30
    for (let i = 0; i < 20; i++) loadCutout(i)
    setTimeout(() => {
      for (let i = 20; i < CUTOUT_FRAMES; i++) loadCutout(i)
    }, 30)

    // Preload initial 40 full frames + section anchors
    for (let i = 0; i < Math.min(40, TOTAL_FRAMES); i++) {
      loadFrame(i)
    }
    ;[74, 175, 237, 367, 475].forEach(loadFrame)

    let nextBatch = 40
    const batchSize = 35
    const loadNextBatch = () => {
      const end = Math.min(nextBatch + batchSize, TOTAL_FRAMES)
      for (let i = nextBatch; i < end; i++) {
        loadFrame(i)
      }
      nextBatch = end
      if (nextBatch < TOTAL_FRAMES) {
        setTimeout(loadNextBatch, 16)
      }
    }
    setTimeout(loadNextBatch, 40)

    function updateSize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = window.innerWidth
      const h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      needsRender = true
      const target = Math.min(TOTAL_FRAMES - 1, Math.max(0, Math.round(currentFrame)))
      const initRes = renderFrame(target, currentFrame)
      if (initRes.drawn && initRes.exact) {
        lastDrawnFrame = target
      }
    }
    updateSize()
    window.addEventListener('resize', updateSize)

    const getScrollY = () =>
      (typeof store.scrollY === 'number' && store.scrollY > 0
        ? store.scrollY
        : window.pageYOffset ||
          window.scrollY ||
          document.documentElement.scrollTop ||
          document.body.scrollTop ||
          0)

    const getTargetFrame = () => {
      const y = getScrollY()
      const vh = window.innerHeight || 1
      const el = (id) => document.getElementById(id)

      const aboutEl = el('about')
      const skillsEl = el('skills')
      const expEl = el('experience')
      const projEl = el('project')
      const techEl = el('tech')
      const contactEl = el('contact')

      const projStart = projEl ? projEl.offsetTop : 0
      const projEnd = projEl
        ? projStart + Math.max(vh * 0.5, projEl.offsetHeight - vh * 0.65)
        : projStart

      const stops = [
        { y: aboutEl ? aboutEl.offsetTop : 0, frame: 0 },
        { y: skillsEl ? skillsEl.offsetTop : 0, frame: 74 },
        { y: expEl ? expEl.offsetTop : 0, frame: 175 },
        { y: projStart, frame: 237 },
        { y: projEnd, frame: 237 },
        { y: techEl ? techEl.offsetTop : projEnd + vh, frame: 367 },
        { y: contactEl ? contactEl.offsetTop : projEnd + vh * 2, frame: 475 }
      ]

      if (y <= stops[0].y) return stops[0].frame
      for (let i = 0; i < stops.length - 1; i++) {
        const a = stops[i]
        const b = stops[i + 1]
        if (y <= b.y) {
          if (a.frame === b.frame) return a.frame
          const span = Math.max(1, b.y - a.y)
          const t = Math.min(1, Math.max(0, (y - a.y) / span))
          return a.frame + (b.frame - a.frame) * t
        }
      }
      return stops[stops.length - 1].frame
    }

    currentFrame = getTargetFrame()
    updateHeroBackdropCSS(currentFrame)

    const loop = () => {
      const targetFrame = getTargetFrame()

      const diff = targetFrame - currentFrame
      if (Math.abs(diff) > 0.001) {
        currentFrame += diff * 0.55
        needsRender = true
      } else {
        currentFrame = targetFrame
      }

      // Smooth 60fps pointer lerp for parallax in Hero zone
      smoothMx += (store.mouse.x - smoothMx) * 0.09
      smoothMy += (store.mouse.y - smoothMy) * 0.09

      const frameToDraw = Math.min(TOTAL_FRAMES - 1, Math.max(0, Math.round(currentFrame)))

      if (frameToDraw < CUTOUT_FRAMES) {
        updateHeroBackdropCSS(currentFrame)
        if (Math.abs(smoothMx - lastDrawnMx) > 0.0015 || Math.abs(smoothMy - lastDrawnMy) > 0.0015) {
          needsRender = true
        }
      } else {
        updateHeroBackdropCSS(currentFrame)
      }

      if (frameToDraw !== lastDrawnFrame || needsRender) {
        const res = renderFrame(frameToDraw, currentFrame)
        if (res.drawn) {
          lastDrawnFrame = res.exact ? frameToDraw : -1
          lastDrawnMx = smoothMx
          lastDrawnMy = smoothMy
          needsRender = !res.exact
        }
      }

      animId = requestAnimationFrame(loop)
    }

    animId = requestAnimationFrame(loop)

    const onScrollActivity = () => {
      needsRender = true
    }

    window.addEventListener('scroll', onScrollActivity, { passive: true })
    window.addEventListener('wheel', onScrollActivity, { passive: true })
    window.addEventListener('touchmove', onScrollActivity, { passive: true })

    return () => {
      window.removeEventListener('resize', updateSize)
      window.removeEventListener('scroll', onScrollActivity)
      window.removeEventListener('wheel', onScrollActivity)
      window.removeEventListener('touchmove', onScrollActivity)
      if (animId) {
        cancelAnimationFrame(animId)
      }
    }
  }, [])

  return <canvas ref={canvasRef} className="scene-canvas" aria-hidden="true" />
}
