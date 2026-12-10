import { FULLSCREEN_VERT, bindSampler, createFullscreenTriangle, createProgram, createTexture } from './gl'

// Hover effect for the project cards: the screenshot shifts by its depth map
// with a slight RGB split.
//
// All cards share ONE offscreen WebGL context (created on the first hover).
// Each card renders into it and copies the result to its own 2D canvas, so
// nine cards no longer mean nine WebGL contexts and nine always-on loops.
// A card only animates while its hover is fading in or out.

const FRAG = `
precision highp float;
uniform sampler2D uTexture;
uniform sampler2D uDepth;
uniform vec2 uMouse;
uniform float uHover;
uniform float uHasDepth;
varying vec2 v_uv;

void main() {
  vec2 uv = v_uv;
  float depth = 0.5;
  if (uHasDepth > 0.5) {
    depth = texture2D(uDepth, uv).r;
  } else {
    depth = clamp(1.0 - length(uv - 0.5) * 1.15, 0.0, 1.0);
  }
  vec2 offset = uMouse * (depth - 0.5) * 0.04 * uHover;
  float r = texture2D(uTexture, uv + offset * 1.16).r;
  float g = texture2D(uTexture, uv + offset).g;
  float b = texture2D(uTexture, uv + offset * 0.84).b;
  gl_FragColor = vec4(r, g, b, 1.0);
}
`

let shared = null // { canvas, gl, prog } | false when WebGL is unavailable

function getShared() {
  if (shared !== null) return shared
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false })
  if (!gl) return (shared = false)
  try {
    const prog = createProgram(gl, FULLSCREEN_VERT, FRAG)
    createFullscreenTriangle(gl)
    gl.useProgram(prog.program)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    shared = { canvas, gl, prog }
  } catch (err) {
    console.warn('[DepthCard] disabled:', err)
    shared = false
  }
  return shared
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

export class DepthCard {
  constructor(container, imageSrc, depthSrc) {
    this.container = container
    this.imageSrc = imageSrc
    this.depthSrc = depthSrc
    this.mouse = { x: 0, y: 0 }
    this.targetMouse = { x: 0, y: 0 }
    this.hover = 0
    this.targetHover = 0
    this.rafId = 0
    this.isDestroyed = false
    this.canvas = null
    this.ctx = null
    this.tex = null
    this.depthTex = null
    this.loading = null

    this.render = this.render.bind(this)
    this.onEnter = this.onEnter.bind(this)
    this.onLeave = this.onLeave.bind(this)
    this.onMove = this.onMove.bind(this)
    container.addEventListener('mouseenter', this.onEnter)
    container.addEventListener('mouseleave', this.onLeave)
    container.addEventListener('mousemove', this.onMove)
  }

  /** Lazily creates this card's canvas and textures on first hover. */
  setup() {
    if (this.loading) return this.loading
    const s = getShared()
    if (!s) return (this.loading = Promise.resolve(false))

    const canvas = document.createElement('canvas')
    canvas.className = 'depth-card-canvas'
    Object.assign(canvas.style, {
      position: 'absolute',
      inset: '0',
      width: '100%',
      height: '100%',
      pointerEvents: 'none',
      borderRadius: 'inherit',
      zIndex: '2',
      opacity: '0',
      transition: 'opacity 0.3s ease',
    })
    this.container.appendChild(canvas)
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')

    const upload = (img) => {
      const { gl } = s
      const tex = createTexture(gl)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
      return tex
    }
    this.loading = Promise.all([
      loadImage(this.imageSrc),
      this.depthSrc ? loadImage(this.depthSrc).catch(() => null) : null,
    ])
      .then(([img, depth]) => {
        if (this.isDestroyed) return false
        this.tex = upload(img)
        this.depthTex = depth ? upload(depth) : null
        return true
      })
      .catch(() => false)
    return this.loading
  }

  sizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = Math.round((this.container.offsetWidth || 400) * dpr)
    const h = Math.round((this.container.offsetHeight || 200) * dpr)
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w
      this.canvas.height = h
    }
  }

  onEnter() {
    this.targetHover = 1
    this.setup().then((ok) => {
      if (!ok || this.isDestroyed || this.targetHover === 0) return
      this.sizeCanvas()
      this.canvas.style.opacity = '1'
      this.start()
    })
  }

  onLeave() {
    this.targetHover = 0
    this.targetMouse.x = 0
    this.targetMouse.y = 0
    if (this.canvas) this.canvas.style.opacity = '0'
    if (this.tex) this.start()
  }

  onMove(e) {
    const r = this.container.getBoundingClientRect()
    this.targetMouse.x = ((e.clientX - r.left) / r.width - 0.5) * 2
    this.targetMouse.y = -((e.clientY - r.top) / r.height - 0.5) * 2
  }

  start() {
    if (!this.rafId) this.rafId = requestAnimationFrame(this.render)
  }

  render() {
    this.rafId = 0
    if (this.isDestroyed || !this.tex) return

    this.mouse.x += (this.targetMouse.x - this.mouse.x) * 0.1
    this.mouse.y += (this.targetMouse.y - this.mouse.y) * 0.1
    this.hover += (this.targetHover - this.hover) * 0.1

    // Fully faded out: stop until the next hover.
    if (this.targetHover === 0 && this.hover < 0.005) {
      this.hover = 0
      return
    }

    const { canvas: glCanvas, gl, prog } = shared
    const w = this.canvas.width
    const h = this.canvas.height
    if (glCanvas.width !== w || glCanvas.height !== h) {
      glCanvas.width = w
      glCanvas.height = h
    }
    gl.viewport(0, 0, w, h)
    bindSampler(gl, prog.u('uTexture'), this.tex, 0)
    bindSampler(gl, prog.u('uDepth'), this.depthTex || this.tex, 1)
    gl.uniform2f(prog.u('uMouse'), this.mouse.x, this.mouse.y)
    gl.uniform1f(prog.u('uHover'), this.hover)
    gl.uniform1f(prog.u('uHasDepth'), this.depthTex ? 1 : 0)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    // Copy out in the same task, before the shared buffer is presented/cleared.
    this.ctx.drawImage(glCanvas, 0, 0)

    this.rafId = requestAnimationFrame(this.render)
  }

  destroy() {
    this.isDestroyed = true
    if (this.rafId) cancelAnimationFrame(this.rafId)
    this.container.removeEventListener('mouseenter', this.onEnter)
    this.container.removeEventListener('mouseleave', this.onLeave)
    this.container.removeEventListener('mousemove', this.onMove)
    if (shared) {
      if (this.tex) shared.gl.deleteTexture(this.tex)
      if (this.depthTex) shared.gl.deleteTexture(this.depthTex)
    }
    this.canvas?.remove()
  }
}
