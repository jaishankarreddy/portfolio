import { useEffect, useRef } from 'react'
import { store } from '../scrollStore'
import { FOCUS_X, TOTAL_FRAMES, interp } from '../chapters'

const CUTOUT_FRAMES = 50
// How strongly "Jaishankar" shows through the avatar inside the hover spotlight (0..1)
const GHOST_ALPHA = 0.8
const GHOST_COLOR = '#1f1009' // warm shadow tone so it sits naturally on skin
// Frames the preloader waits for: the whole hero cutout plus the first
// full frames, so the first scroll never shows a gap.
const CRITICAL_FULL = 60

const clamp = (v, min, max) => (v < min ? min : v > max ? max : v)
function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0), 0, 1)
  return t * t * (3 - 2 * t)
}
const ready = (img) => Boolean(img && img.complete && img.naturalWidth > 0)

export default function ScrollCanvas() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d', { alpha: true })
    if (!ctx) return

    const images = new Array(TOTAL_FRAMES)
    const cutouts = new Array(CUTOUT_FRAMES)
    let loadedCritical = 0
    const criticalTotal = CUTOUT_FRAMES + CRITICAL_FULL

    let animId = 0
    let needsRender = true
    let current = store.frameTarget
    let lastDrawn = -1
    let mx = 0
    let my = 0
    let lastMx = 0
    let lastMy = 0
    let w = window.innerWidth
    let h = window.innerHeight

    const heroBack = document.getElementById('hero-name-back')
    const heroFront = document.getElementById('hero-name-front')
    let heroAlpha = 1
    let lastHeroKey = ''

    function nearest(arr, idx, len) {
      if (ready(arr[idx])) return arr[idx]
      for (let o = 1; o < len; o++) {
        if (idx - o >= 0 && ready(arr[idx - o])) return arr[idx - o]
        if (idx + o < len && ready(arr[idx + o])) return arr[idx + o]
      }
      return null
    }

    function draw(img, frameF, px, py, boost, alpha = 1, mobileHero = 0, record = false) {
      const nw = img.naturalWidth || 1920
      const nh = img.naturalHeight || 1080
      // Phones and portrait tablets share the "avatar docked low, name above" framing
      const narrow = w < 768 || h > w * 1.1
      const cover = Math.max(w / nw, h / nh)
      // On phones the hero cutout is framed at ~78% height, docked to the bottom,
      // so the name behind his head reads without cropping.
      const fit = (h * 0.78) / nh
      const scale = (narrow && mobileHero > 0 ? cover + (fit - cover) * mobileHero : cover) * boost
      const sw = nw * scale
      const sh = nh * scale

      // Pan so the subject stays in view when the image is cropped sideways.
      const focus = interp(FOCUS_X, frameF)
      const rawOx = w * 0.5 - focus * sw + px
      const ox = sw >= w ? clamp(rawOx, w - sw, 0) : (w - sw) * 0.5 + px

      const offY = narrow ? 0.42 : 0.52
      const baseOy = narrow && mobileHero > 0
        ? Math.min(0, (h - nh * cover * boost) * offY) * (1 - mobileHero) + (h - sh) * mobileHero
        : Math.min(0, (h - sh) * offY)
      const oy = sh >= h ? clamp(baseOy + py, h - sh, 0) : baseOy + py

      if (alpha < 0.999) ctx.globalAlpha = alpha
      ctx.drawImage(img, 0, 0, nw, nh, ox, oy, sw, sh)
      if (alpha < 0.999) ctx.globalAlpha = 1
      if (record) store.imageRect = { ox, oy, sw, sh }
    }

    function updateHeroName(f) {
      if (!heroBack && !heroFront) return
      const exitT = smoothstep(4, 44, f)
      // Letters burst toward the camera first, then the layer fades
      const fly = smoothstep(1, 40, f)
      const alpha = 1 - smoothstep(22, 46, f)
      const par = 1 - smoothstep(8, 44, f)
      const narrow = w <= 768
      const mulX = narrow ? 10 : 26
      const mulY = narrow ? 6 : 15
      // 3-plane parallax: back word drifts against the pointer, front word with it.
      const tx1 = -mx * mulX * par - exitT * (narrow ? 48 : 110)
      const ty1 = -my * mulY * par - exitT * (narrow ? 28 : 54)
      const tx2 = mx * mulX * 1.25 * par + exitT * (narrow ? 48 : 110)
      const ty2 = my * mulY * 1.15 * par + exitT * (narrow ? 22 : 42)
      const scale = (1 + exitT * 0.06).toFixed(4)
      const a = alpha.toFixed(4)
      const vis = alpha <= 0.005 ? 'hidden' : 'visible'
      heroAlpha = alpha * (1 - Math.min(1, fly * 4))
      document.documentElement.classList.toggle('hero-flying', fly > 0.0005)
      const hf = fly.toFixed(4)
      // Only touch the DOM when something actually changed: past the hero these
      // values are constant, and rewriting them every frame forces style recalcs.
      const key = `${tx1.toFixed(2)}|${ty1.toFixed(2)}|${tx2.toFixed(2)}|${ty2.toFixed(2)}|${scale}|${a}|${hf}`
      if (key === lastHeroKey) return
      lastHeroKey = key
      if (heroBack) {
        const s = heroBack.style
        s.setProperty('--hx', `${tx1.toFixed(2)}px`)
        s.setProperty('--hy', `${ty1.toFixed(2)}px`)
        s.setProperty('--hs', scale)
        s.setProperty('--ha', a)
        s.setProperty('--hf', hf)
        s.visibility = vis
        heroBack.classList.toggle('is-off', vis === 'hidden')
      }
      if (heroFront) {
        const s = heroFront.style
        s.setProperty('--hx', `${tx2.toFixed(2)}px`)
        s.setProperty('--hy', `${ty2.toFixed(2)}px`)
        s.setProperty('--hs', scale)
        s.setProperty('--ha', a)
        s.setProperty('--hf', hf)
        s.visibility = vis
        heroFront.classList.toggle('is-off', vis === 'hidden')
      }
    }

    // "Jaishankar" sits behind the avatar in the DOM. On hover, a soft spotlight
    // around the cursor reveals it *through* him: the word is drawn on an
    // offscreen layer aligned to the DOM text, masked to a radial falloff at the
    // pointer, then composited 'source-atop' so it only lands on the avatar.
    const backWord = heroBack?.querySelector('.hero-name-word')
    const probe = backWord?.querySelector('.baseline-probe')
    const layer = document.createElement('canvas')
    const lctx = layer.getContext('2d')
    // Spotlight state (CSS px). Follows the real pointer, not the slow parallax.
    let spotX = -9999
    let spotY = -9999
    let spotOn = 0 // 0..1, eases in while hovering, out when the pointer leaves
    let hovering = false
    let lastSpot = ''
    const onPointerMove = (e) => {
      if (e.pointerType === 'touch') return
      hovering = true
      if (spotX < -999) {
        spotX = e.clientX
        spotY = e.clientY
      }
    }
    const onPointerLeave = () => {
      hovering = false
    }
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onPointerLeave)

    // Computed font of the back word, read once (and again on resize / font
    // load) instead of calling getComputedStyle every frame.
    let font = null
    const readFont = () => {
      if (!backWord) return
      const cs = getComputedStyle(backWord)
      font = {
        weight: cs.fontWeight,
        family: cs.fontFamily,
        size: parseFloat(cs.fontSize),
        spacing: parseFloat(cs.letterSpacing) || 0,
        text: backWord.textContent.trim(),
      }
      sprite = null
    }

    // The blurred word is rendered once into a sprite and reused; the canvas
    // blur filter is far too expensive to run on every frame.
    let sprite = null
    function getSprite(fs, scale, dpr) {
      const key = `${fs.toFixed(1)}|${dpr}`
      if (sprite && sprite.key === key) return sprite
      const c = sprite?.canvas || document.createElement('canvas')
      const sc = c.getContext('2d')
      const setFont = () => {
        sc.font = `${font.weight} ${fs}px ${font.family}`
        sc.letterSpacing = `${font.spacing * scale}px`
        sc.textBaseline = 'alphabetic'
        sc.fontKerning = 'none' // the DOM word is split into per-letter spans, which drops kerning too
      }
      setFont()
      const m = sc.measureText(font.text)
      const blur = Math.max(0.8, fs * 0.005)
      const pad = Math.ceil(blur * 3) + 2
      const ascent = Math.ceil(m.actualBoundingBoxAscent)
      const descent = Math.ceil(m.actualBoundingBoxDescent)
      const sw = m.width + pad * 2
      const sh = ascent + descent + pad * 2
      c.width = Math.ceil(sw * dpr) // resets the context state
      c.height = Math.ceil(sh * dpr)
      setFont()
      sc.setTransform(dpr, 0, 0, dpr, 0, 0)
      sc.filter = `blur(${blur.toFixed(2)}px)`
      sc.fillStyle = GHOST_COLOR
      sc.fillText(font.text, pad, pad + ascent)
      sprite = { key, canvas: c, pad, ascent, sw, sh, textW: m.width }
      return sprite
    }

    function drawNameGhost() {
      if (!backWord || !lctx || spotOn < 0.005 || !(heroAlpha > 0.01)) return
      if (!font) readFont()
      const r = backWord.getBoundingClientRect()
      if (!r.width) return
      const scale = r.width / (backWord.offsetWidth || r.width)
      const fs = font.size * scale
      const dpr = layer.width / w
      const sp = getSprite(fs, scale, dpr)
      const sx = r.width / (sp.textW || r.width)
      const baseline = probe ? probe.getBoundingClientRect().top : r.top + r.height * 0.82

      // Work only inside the spotlight's bounding box
      const radius = Math.max(120, Math.min(w, h) * 0.22)
      const x0 = Math.max(0, Math.floor(spotX - radius))
      const y0 = Math.max(0, Math.floor(spotY - radius))
      const bw = Math.min(w, Math.ceil(spotX + radius)) - x0
      const bh = Math.min(h, Math.ceil(spotY + radius)) - y0
      if (bw <= 0 || bh <= 0) return

      lctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      lctx.clearRect(x0, y0, bw, bh)
      lctx.save()
      lctx.beginPath()
      lctx.rect(x0, y0, bw, bh)
      lctx.clip()

      // 1) the word, aligned to the DOM text
      lctx.drawImage(sp.canvas, r.left - sp.pad * sx, baseline - sp.ascent - sp.pad, sp.sw * sx, sp.sh)

      // 2) keep only a soft circle around the pointer
      const g = lctx.createRadialGradient(spotX, spotY, 0, spotX, spotY, radius)
      g.addColorStop(0, 'rgba(0,0,0,1)')
      g.addColorStop(0.6, 'rgba(0,0,0,0.9)')
      g.addColorStop(1, 'rgba(0,0,0,0)')
      lctx.globalCompositeOperation = 'destination-in'
      lctx.fillStyle = g
      lctx.fillRect(x0, y0, bw, bh)
      lctx.restore()

      // 3) paint onto the avatar only
      ctx.save()
      ctx.globalCompositeOperation = 'source-atop'
      ctx.globalAlpha = heroAlpha * GHOST_ALPHA * spotOn
      ctx.drawImage(layer, x0 * dpr, y0 * dpr, bw * dpr, bh * dpr, x0, y0, bw, bh)
      ctx.restore()
    }

    function render(idx, exactF) {
      if (idx < CUTOUT_FRAMES) {
        const cutExact = ready(cutouts[idx])
        const cut = cutExact ? cutouts[idx] : nearest(cutouts, idx, CUTOUT_FRAMES)
        if (cut) {
          const par = 1 - smoothstep(8, 44, exactF)
          const bgBlend = smoothstep(28, 48, exactF)
          const px = mx * (w < 768 ? 8 : 19) * par
          const py = my * (w < 768 ? 5 : 11) * par
          const boost = 1 + 0.025 * par
          ctx.clearRect(0, 0, w, h)
          draw(cut, exactF, px, py, boost, 1, par, true)
          // Ghost of the back word, painted only onto the avatar's pixels
          drawNameGhost()
          // Full frame fades in *behind* the cutout (keeps the ghost avatar-only)
          if (bgBlend > 0.01) {
            const full = nearest(images, idx, TOTAL_FRAMES)
            if (full) {
              ctx.globalCompositeOperation = 'destination-over'
              draw(full, exactF, px, py, boost, bgBlend, par)
              ctx.globalCompositeOperation = 'source-over'
            }
          }
          return { drawn: true, exact: cutExact }
        }
      }
      const exact = ready(images[idx])
      const img = exact ? images[idx] : nearest(images, idx, TOTAL_FRAMES)
      if (!img) return { drawn: false, exact: false }
      ctx.clearRect(0, 0, w, h)
      draw(img, exactF, 0, 0, 1, 1, 0, true)
      return { drawn: true, exact }
    }

    function onLoad(critical) {
      if (critical) {
        loadedCritical++
        store.loadProgress = loadedCritical / criticalTotal
      }
      // Only redraw if the frame on screen is a stand-in; otherwise the 400+
      // background loads would each trigger a pointless full repaint.
      if (lastDrawn === -1) needsRender = true
    }

    function load(arr, dir, idx, critical) {
      if (arr[idx]) return
      const img = new Image()
      img.decoding = 'async'
      img.onload = () => onLoad(critical)
      img.onerror = () => onLoad(critical)
      img.src = `/${dir}/frame_${String(idx + 1).padStart(4, '0')}.webp`
      arr[idx] = img
    }

    // 1) hero cutouts + first full frames (gate the preloader)
    for (let i = 0; i < CUTOUT_FRAMES; i++) load(cutouts, 'frames_cutout', i, true)
    for (let i = 0; i < CRITICAL_FULL; i++) load(images, 'frames', i, true)
    // 2) every chapter's hold frame, so jumping via the menu lands on a real frame
    ;[88, 180, 240, 326, 428, 475].forEach((i) => load(images, 'frames', i, false))
    // 3) the rest, in order, in small batches
    let next = CRITICAL_FULL
    const batch = () => {
      const end = Math.min(next + 24, TOTAL_FRAMES)
      for (let i = next; i < end; i++) load(images, 'frames', i, false)
      next = end
      if (next < TOTAL_FRAMES) setTimeout(batch, 60)
    }
    setTimeout(batch, 400)

    // Decode the next few frames in the scroll direction off the main thread,
    // so drawImage never has to decode a 1080p WebP synchronously mid-scroll.
    const decoded = new WeakSet()
    let lastPrefetch = -1
    function prefetch(idx) {
      const dir = idx >= lastPrefetch ? 1 : -1
      lastPrefetch = idx
      for (let o = 1; o <= 8; o++) {
        const img = images[idx + o * dir]
        if (ready(img) && !decoded.has(img)) {
          decoded.add(img)
          img.decode().catch(() => {})
        }
      }
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      layer.width = canvas.width
      layer.height = canvas.height
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      font = null // font-size is viewport-based; re-read on next ghost draw
      lastHeroKey = ''
      needsRender = true
    }
    resize()
    window.addEventListener('resize', resize)
    document.fonts?.ready.then(() => {
      font = null
    })

    const loop = () => {
      const target = store.frameTarget
      const diff = target - current
      current = Math.abs(diff) > 0.01 ? current + diff * (store.reducedMotion ? 1 : 0.32) : target
      store.frame = current

      const k = store.reducedMotion ? 1 : 0.08
      mx += (store.mouse.x - mx) * k
      my += (store.mouse.y - my) * k

      const idx = clamp(Math.round(current), 0, TOTAL_FRAMES - 1)
      if (idx !== lastPrefetch) prefetch(idx)
      updateHeroName(current)
      if (idx < CUTOUT_FRAMES && (Math.abs(mx - lastMx) > 0.0015 || Math.abs(my - lastMy) > 0.0015)) {
        needsRender = true
      }

      // Hover spotlight: trails the pointer slightly, fades in/out smoothly
      if (idx < CUTOUT_FRAMES) {
        const px = ((store.mouse.x + 1) / 2) * w
        const py = ((1 - store.mouse.y) / 2) * h
        const fk = store.reducedMotion ? 1 : 0.22
        spotX += (px - spotX) * fk
        spotY += (py - spotY) * fk
        spotOn += ((hovering ? 1 : 0) - spotOn) * (store.reducedMotion ? 1 : 0.1)
        if (spotOn < 0.002) spotOn = 0
        const key = `${spotX.toFixed(1)},${spotY.toFixed(1)},${spotOn.toFixed(3)}`
        if (key !== lastSpot) {
          lastSpot = key
          needsRender = true
        }
      }

      if (idx !== lastDrawn || needsRender) {
        const res = render(idx, current)
        if (res.drawn) {
          lastDrawn = res.exact ? idx : -1
          lastMx = mx
          lastMy = my
          needsRender = !res.exact
        }
      }
      animId = requestAnimationFrame(loop)
    }
    animId = requestAnimationFrame(loop)

    return () => {
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointerMove)
      document.documentElement.removeEventListener('pointerleave', onPointerLeave)
      cancelAnimationFrame(animId)
    }
  }, [])

  return <canvas ref={canvasRef} className="scene-canvas" aria-hidden="true" />
}
