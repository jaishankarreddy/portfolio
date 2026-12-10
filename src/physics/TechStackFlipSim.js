/**
 * Lusion-inspired FlipSim 2D fluid-particle physics engine rendering
 * interactive tech-stack icon tokens.
 *
 * Supports:
 * - Initial cascade emitter filling a dense bottom pile
 * - Spatial-hash circle separation + velocity-driven spin & restitution
 * - Pointer wake scattering (repulsion + angular torque from mouse velocity)
 * - Hold-to-flush cursor fountain (pressing pointer drains floor & emits from cursor)
 */

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v
}

function normalizeAngle(a) {
  let res = a
  while (res > Math.PI) res -= Math.PI * 2
  while (res < -Math.PI) res += Math.PI * 2
  return res
}

const TECH_SPECS = [
  {
    id: 'react',
    label: 'React',
    brandBg: '#0f172a',
    brandFg: '#61DAFB',
    svg: `<g fill="none" stroke="CURRENT" stroke-width="4.2">
      <circle cx="50" cy="50" r="6.5" fill="CURRENT" stroke="none"/>
      <ellipse cx="50" cy="50" rx="28" ry="10.5"/>
      <ellipse cx="50" cy="50" rx="28" ry="10.5" transform="rotate(60 50 50)"/>
      <ellipse cx="50" cy="50" rx="28" ry="10.5" transform="rotate(120 50 50)"/>
    </g>`
  },
  {
    id: 'js',
    label: 'JavaScript',
    brandBg: '#F7DF1E',
    brandFg: '#111216',
    svg: `<text x="54" y="69" text-anchor="middle" font-family="system-ui,Arial,sans-serif" font-weight="900" font-size="40" letter-spacing="-2" fill="CURRENT">JS</text>`
  },
  {
    id: 'ts',
    label: 'TypeScript',
    brandBg: '#3178C6',
    brandFg: '#ffffff',
    svg: `<text x="52" y="68" text-anchor="middle" font-family="system-ui,Arial,sans-serif" font-weight="900" font-size="38" letter-spacing="-2" fill="CURRENT">TS</text>`
  },
  {
    id: 'nextjs',
    label: 'Next.js',
    brandBg: '#111216',
    brandFg: '#ffffff',
    svg: `<g fill="none" stroke="CURRENT" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="50" cy="50" r="26"/>
      <path d="M39 63V37l24 29M61 37v16"/>
    </g>`
  },
  {
    id: 'angular',
    label: 'Angular',
    brandBg: '#DD0031',
    brandFg: '#ffffff',
    svg: `<path fill="CURRENT" d="M50 22 25 31l4 33 21 12 21-12 4-33-25-9zm0 11 14 31h-5.2l-2.9-7.2H44.1L41.2 64H36L50 33zm0 11.4-4 9.6h8l-4-9.6z"/>`
  },
  {
    id: 'nodejs',
    label: 'Node.js',
    brandBg: '#1b3b22',
    brandFg: '#53C447',
    svg: `<g fill="none" stroke="CURRENT" stroke-width="5" stroke-linejoin="round">
      <polygon points="50,23 73,36.5 73,63.5 50,77 27,63.5 27,36.5"/>
      <path d="M50 37v26M39 43l11-6 11 6" stroke-width="4.5" stroke-linecap="round"/>
    </g>`
  },
  {
    id: 'express',
    label: 'Express',
    brandBg: '#23262f',
    brandFg: '#ffffff',
    svg: `<text x="50" y="61" text-anchor="middle" font-family="system-ui,Arial,sans-serif" font-weight="700" font-size="33" letter-spacing="-1.5" fill="CURRENT">ex</text>`
  },
  {
    id: 'mongodb',
    label: 'MongoDB',
    brandBg: '#123822',
    brandFg: '#47A248',
    svg: `<path fill="CURRENT" d="M50 22c-10 11-15 22-15 33 0 10 6 17 13 21v4h4v-4c7-4 13-11 13-21 0-11-5-22-15-33zm0 9c1 10 1 25 0 38-1-13-1-28 0-38z"/>`
  },
  {
    id: 'postgres',
    label: 'PostgreSQL',
    brandBg: '#336791',
    brandFg: '#ffffff',
    svg: `<g fill="none" stroke="CURRENT" stroke-width="4.4" stroke-linecap="round">
      <ellipse cx="50" cy="36" rx="20" ry="8"/>
      <path d="M30 36v26c0 4.5 9 8 20 8s20-3.5 20-8V36"/>
      <path d="M30 49c0 4.5 9 8 20 8s20-3.5 20-8"/>
    </g>`
  },
  {
    id: 'tailwind',
    label: 'Tailwind CSS',
    brandBg: '#0b2239',
    brandFg: '#38BDF8',
    svg: `<path fill="CURRENT" d="M50 32c-8 0-13 4-15 12 3-4 6.5-5.5 10.5-4.5 2.3.6 3.9 2.2 5.7 4 3 3 6.5 6.5 13.8 6.5 8 0 13-4 15-12-3 4-6.5 5.5-10.5 4.5-2.3-.6-3.9-2.2-5.7-4C60.8 35.5 57.3 32 50 32zm-15 18c-8 0-13 4-15 12 3-4 6.5-5.5 10.5-4.5 2.3.6 3.9 2.2 5.7 4 3 3 6.5 6.5 13.8 6.5 8 0 13-4 15-12-3 4-6.5 5.5-10.5 4.5-2.3-.6-3.9-2.2-5.7-4-3-3-6.5-6.5-13.8-6.5z"/>`
  },
  {
    id: 'threejs',
    label: 'Three.js',
    brandBg: '#161618',
    brandFg: '#E6DACE',
    svg: `<g fill="none" stroke="CURRENT" stroke-width="4.2" stroke-linejoin="round">
      <polygon points="50,24 75,68 25,68"/>
      <polygon points="50,39 62.5,61 37.5,61"/>
    </g>`
  },
  {
    id: 'html5',
    label: 'HTML5',
    brandBg: '#E34F26',
    brandFg: '#ffffff',
    svg: `<path fill="CURRENT" d="M29 26h42l-4 42-17 5-17-5-4-42zm9 10 1 9h17l-.6 7-5.4 1.6-5.4-1.6-.3-3.5h-6l.6 8.3 11.1 3.2 11.1-3.2 1.5-16.8H44.4l-.4-4h18.6l.5-6H38z"/>`
  },
  {
    id: 'css3',
    label: 'CSS3',
    brandBg: '#1572B6',
    brandFg: '#ffffff',
    svg: `<path fill="CURRENT" d="M29 26h42l-4 42-17 5-17-5-4-42zm8.5 10 .5 6h17.8l-.5 5H42l.5 6h12.2l-.7 6.8-4 1.2-4-1.2-.3-3.3h-6l.6 8 9.7 2.8 9.7-2.8 1.9-21.5H37.5z"/>`
  },
  {
    id: 'git',
    label: 'Git',
    brandBg: '#F05032',
    brandFg: '#ffffff',
    svg: `<g fill="none" stroke="CURRENT" stroke-width="4.5" stroke-linecap="round">
      <line x1="39" y1="31" x2="62" y2="54"/>
      <line x1="46" y1="38" x2="46" y2="63"/>
      <circle cx="46" cy="38" r="4.5" fill="CURRENT" stroke="none"/>
      <circle cx="46" cy="63" r="4.5" fill="CURRENT" stroke="none"/>
      <circle cx="62" cy="54" r="4.5" fill="CURRENT" stroke="none"/>
    </g>`
  },
  {
    id: 'graphql',
    label: 'GraphQL',
    brandBg: '#E10098',
    brandFg: '#ffffff',
    svg: `<g fill="none" stroke="CURRENT" stroke-width="3.6" stroke-linejoin="round">
      <polygon points="50,25 71.5,37.5 71.5,62.5 50,75 28.5,62.5 28.5,37.5"/>
      <polygon points="50,25 71.5,62.5 28.5,62.5"/>
      <circle cx="50" cy="25" r="3.6" fill="CURRENT" stroke="none"/>
      <circle cx="71.5" cy="37.5" r="3.6" fill="CURRENT" stroke="none"/>
      <circle cx="71.5" cy="62.5" r="3.6" fill="CURRENT" stroke="none"/>
      <circle cx="50" cy="75" r="3.6" fill="CURRENT" stroke="none"/>
      <circle cx="28.5" cy="62.5" r="3.6" fill="CURRENT" stroke="none"/>
      <circle cx="28.5" cy="37.5" r="3.6" fill="CURRENT" stroke="none"/>
    </g>`
  },
  {
    id: 'gsap',
    label: 'GSAP',
    brandBg: '#88CE02',
    brandFg: '#111216',
    svg: `<path fill="CURRENT" d="M62 27c-15 2-26 13-29 28-2 10 3 18 11 18 10 0 21-12 24-28 1-7-1-14-6-18zm-15 33c-3 0-5-3-4-7 2-8 7-15 14-18 1 4 1 9 0 14-2 6-6 11-10 11z"/>`
  }
]

// Harmonized flat black, warm sand (#E6DACE), alabaster + vivid brand token palette
const SHELL_VARIANTS = [
  { mode: 'brand', weight: 0.5 },
  { mode: 'warm-cream', bg: '#E6DACE', fg: '#0a0a0a', border: 'rgba(255, 255, 255, 0.22)' },
  { mode: 'matte-charcoal', bg: '#18181a', fg: '#E6DACE', border: 'rgba(230, 218, 206, 0.2)' },
  { mode: 'alabaster', bg: '#ffffff', fg: '#0a0a0a', border: 'rgba(0, 0, 0, 0.1)' },
  { mode: 'warm-stone', bg: '#c9bfb3', fg: '#111113', border: 'rgba(0, 0, 0, 0.1)' }
]

const SHAPES = ['circle', 'squircle', 'hex']

async function renderSpriteToCanvas(spec, variant, shape) {
  const size = 128
  const bg = variant.mode === 'brand' ? spec.brandBg : variant.bg
  const fg = variant.mode === 'brand' ? spec.brandFg : variant.fg
  const stroke = variant.mode === 'brand' ? 'rgba(255,255,255,0.16)' : variant.border

  let shapeSvg = ''
  if (shape === 'circle') {
    shapeSvg = `<circle cx="50" cy="50" r="46" fill="${bg}" stroke="${stroke}" stroke-width="2"/>`
  } else if (shape === 'squircle') {
    shapeSvg = `<rect x="7" y="7" width="86" height="86" rx="24" fill="${bg}" stroke="${stroke}" stroke-width="2"/>`
  } else {
    shapeSvg = `<polygon points="50,4 90,27 90,73 50,96 10,73 10,27" fill="${bg}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>`
  }

  const innerSvg = spec.svg.replaceAll('CURRENT', fg)
  const fullSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">${shapeSvg}${innerSvg}</svg>`

  const img = new Image()
  const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(fullSvg)}`
  await new Promise((resolve) => {
    img.onload = resolve
    img.onerror = resolve
    img.src = encoded
  })

  const off = document.createElement('canvas')
  off.width = size
  off.height = size
  const ctx = off.getContext('2d')
  if (ctx) ctx.drawImage(img, 0, 0, size, size)
  return off
}

export class TechStackFlipSim {
  constructor(canvas, options = {}) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    this.isActive = false
    this.isFlushing = false
    this.hasDown = false
    this.rafId = null
    this.lastTime = 0
    this.sprites = []
    this.spritesReady = false
    this.onHoverTech = options.onHoverTech || null

    // World & Particle state
    this.width = 0
    this.height = 0
    this.dpr = 1
    this.radius = 28
    this.numParticles = 0
    this.pos = new Float32Array(0)
    this.prevPos = new Float32Array(0)
    this.vel = new Float32Array(0)
    this.angle = new Float32Array(0)
    this.angVel = new Float32Array(0)
    this.dir = new Float32Array(0)
    this.status = new Uint8Array(0)
    this.spriteIdx = new Uint16Array(0)

    // Spatial hash for fast separation
    this.cellSize = 60
    this.gridCols = 1
    this.gridRows = 1
    this.head = new Int32Array(0)
    this.next = new Int32Array(0)

    // Pointer interaction
    this.mouseX = -9999
    this.mouseY = -9999
    this.prevMouseX = -9999
    this.prevMouseY = -9999
    this.mouseInside = false
    this.emitterAX = 0
    this.emitterAY = 0
    this.emitterBX = 0
    this.emitterBY = 0

    this._onPointerMove = this._handlePointerMove.bind(this)
    this._onPointerDown = this._handlePointerDown.bind(this)
    this._onPointerUp = this._handlePointerUp.bind(this)
    this._onPointerLeave = this._handlePointerLeave.bind(this)
    this._onResize = this.resize.bind(this)

    this._initSprites()
    this.resize()
    this._bindEvents()
  }

  async _initSprites() {
    const tasks = []
    TECH_SPECS.forEach((spec, sIdx) => {
      const variant = sIdx % 5 < 2 ? SHELL_VARIANTS[0] : SHELL_VARIANTS[(sIdx % 4) + 1]
      const shape = SHAPES[sIdx % SHAPES.length]
      tasks.push(
        renderSpriteToCanvas(spec, variant, shape).then((canv) => ({
          canvas: canv,
          label: spec.label,
          id: spec.id
        }))
      )
      // Second tonal variant (either crisp slate or brand accent) for richer visual pile
      const altVariant = variant.mode === 'brand'
        ? SHELL_VARIANTS[(sIdx % 3) + 1]
        : SHELL_VARIANTS[0]
      const altShape = SHAPES[(sIdx + 1) % SHAPES.length]
      tasks.push(
        renderSpriteToCanvas(spec, altVariant, altShape).then((canv) => ({
          canvas: canv,
          label: spec.label,
          id: spec.id
        }))
      )
    })
    this.sprites = await Promise.all(tasks)
    this.spritesReady = true
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect()
    this.width = Math.max(320, Math.round(rect.width || window.innerWidth))
    this.height = Math.max(420, Math.round(rect.height || window.innerHeight))
    this.dpr = Math.min(window.devicePixelRatio || 1, 2)

    this.canvas.width = Math.round(this.width * this.dpr)
    this.canvas.height = Math.round(this.height * this.dpr)
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)

    // Radius & count tuned cleanly for both desktop pile & narrow mobile screens
    this.radius = this.width <= 600
      ? clamp(Math.round(this.width * 0.045), 16, 22)
      : clamp(Math.round(this.width * 0.0245), 20, 34)
    const coverageRatio = this.width <= 600 ? 0.34 : 0.42
    const targetAreaCoverage = this.width * (this.height * coverageRatio)
    const particleArea = Math.PI * this.radius * this.radius
    const count = clamp(Math.round((targetAreaCoverage * 0.78) / particleArea), 38, 145)

    this._allocParticles(count)
    this.emitterAX = this.width * 0.14
    this.emitterAY = -this.radius * 2
    this.emitterBX = this.width * 0.86
    this.emitterBY = -this.radius * 2

    if (this.isActive) {
      this._preWarmSeed()
    }
  }

  _allocParticles(count) {
    this.numParticles = count
    this.pos = new Float32Array(count * 2)
    this.prevPos = new Float32Array(count * 2)
    this.vel = new Float32Array(count * 2)
    this.angle = new Float32Array(count)
    this.angVel = new Float32Array(count)
    this.dir = new Float32Array(count * 2)
    this.status = new Uint8Array(count)
    this.spriteIdx = new Uint16Array(count)

    const numTechSprites = TECH_SPECS.length * 2
    for (let i = 0; i < count; i++) {
      this.spriteIdx[i] = i % numTechSprites
      this.angle[i] = Math.random() * Math.PI * 2
      this.dir[i * 2] = 0
      this.dir[i * 2 + 1] = 1
    }

    this.cellSize = this.radius * 2.15
    this.gridCols = Math.max(1, Math.ceil(this.width / this.cellSize))
    this.gridRows = Math.max(1, Math.ceil(this.height / this.cellSize))
    this.head = new Int32Array(this.gridCols * this.gridRows)
    this.next = new Int32Array(count)
  }

  /**
   * Drop tokens immediately in a staggered cascade when scrolled into view,
   * matching Lusion's dynamic entrance + lush resting pile.
   */
  activate() {
    if (this.isActive) return
    this.isActive = true
    this.status.fill(0)
    this._preWarmSeed()
    this.lastTime = performance.now()
    if (!this.rafId) {
      this._loop(this.lastTime)
    }
  }

  _preWarmSeed() {
    // Emit ~72% immediately across upper-mid canvas so viewer sees immediate lively cascade settling into the pile
    const initialCount = Math.floor(this.numParticles * 0.72)
    for (let i = 0; i < initialCount; i++) {
      const x = this.radius + 16 + Math.random() * Math.max(40, this.width - (this.radius + 16) * 2)
      const y = this.height * 0.28 + Math.random() * (this.height * 0.52)
      this.pos[i * 2] = this.prevPos[i * 2] = x
      this.pos[i * 2 + 1] = this.prevPos[i * 2 + 1] = y
      this.vel[i * 2] = (Math.random() - 0.5) * 90
      this.vel[i * 2 + 1] = 120 + Math.random() * 260
      this.angle[i] = (Math.random() - 0.5) * 0.8
      this.angVel[i] = (Math.random() - 0.5) * 2.2
      this.status[i] = 1
    }
  }

  /** Stop simulating while off-screen; the pile stays as it was. */
  pause() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId)
      this.rafId = null
    }
  }

  /** First call drops the pile in; later calls continue where it paused. */
  resume() {
    if (!this.isActive) return this.activate()
    if (!this.rafId) {
      this.lastTime = performance.now()
      this._loop(this.lastTime)
    }
  }

  deactivate() {
    this.isActive = false
    if (this.rafId) {
      cancelAnimationFrame(this.rafId)
      this.rafId = null
    }
  }

  /**
   * Launches an upward playful kinetic impulse across all resting tokens.
   */
  burst() {
    for (let i = 0; i < this.numParticles; i++) {
      if (!this.status[i]) continue
      this.vel[i * 2] += (Math.random() - 0.5) * 680
      this.vel[i * 2 + 1] -= 540 + Math.random() * 520
      this.angVel[i] += (Math.random() - 0.5) * 9
    }
  }

  _bindEvents() {
    window.addEventListener('resize', this._onResize)
    window.addEventListener('pointermove', this._onPointerMove, { passive: true })
    this.canvas.addEventListener('pointerdown', this._onPointerDown)
    window.addEventListener('pointerup', this._onPointerUp)
    document.addEventListener('mouseleave', this._onPointerLeave)
  }

  _updatePointer(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect()
    const inside =
      clientX >= rect.left &&
      clientX <= rect.right &&
      clientY >= rect.top &&
      clientY <= rect.bottom

    this.mouseInside = inside
    if (inside) {
      this.prevMouseX = this.mouseX > -9000 ? this.mouseX : clientX - rect.left
      this.prevMouseY = this.mouseY > -9000 ? this.mouseY : clientY - rect.top
      this.mouseX = clientX - rect.left
      this.mouseY = clientY - rect.top
    }
  }

  _handlePointerMove(e) {
    this._updatePointer(e.clientX, e.clientY)
  }

  _handlePointerDown(e) {
    this._updatePointer(e.clientX, e.clientY)
    if (this.mouseInside) {
      this.isFlushing = true
      this.hasDown = true
    }
  }

  _handlePointerUp() {
    this.isFlushing = false
  }

  _handlePointerLeave() {
    this.isFlushing = false
    this.mouseInside = false
    this.mouseX = -9999
    this.mouseY = -9999
  }

  _emitBatch(maxEmit) {
    let emitted = 0
    for (let i = 0; i < this.numParticles && emitted < maxEmit; i++) {
      if (this.status[i] === 0) {
        const t = Math.random()
        const x = this.emitterAX + (this.emitterBX - this.emitterAX) * t + (Math.random() - 0.5) * 14
        const y = this.emitterAY + (this.emitterBY - this.emitterAY) * t + (Math.random() - 0.5) * 14
        this.pos[i * 2] = this.prevPos[i * 2] = x
        this.pos[i * 2 + 1] = this.prevPos[i * 2 + 1] = y
        this.vel[i * 2] = (Math.random() - 0.5) * 140
        this.vel[i * 2 + 1] = 240 + Math.random() * 260
        this.angle[i] = Math.random() * Math.PI * 2
        this.angVel[i] = (Math.random() - 0.5) * 3.0
        this.dir[i * 2] = 0
        this.dir[i * 2 + 1] = 1
        this.status[i] = 1
        emitted++
      }
    }
  }

  _step(dt) {
    const gravity = 1520
    const damping = Math.exp(-1.15 * dt)

    // Hold pointer = cursor spray fountain (matches FlipAnimation flush behavior)
    if (this.isFlushing && this.mouseInside) {
      this.emitterAX = this.prevMouseX
      this.emitterAY = this.prevMouseY
      this.emitterBX = this.mouseX
      this.emitterBY = this.mouseY
      this._emitBatch(4)
    } else {
      if (!this.hasDown) {
        this.emitterAX = this.width * 0.14
        this.emitterAY = -this.radius * 1.5
        this.emitterBX = this.width * 0.86
        this.emitterBY = -this.radius * 1.5
      }
      this._emitBatch(2)
    }

    // 1. Integrate gravity & drag
    for (let i = 0; i < this.numParticles; i++) {
      if (!this.status[i]) continue
      this.vel[i * 2] *= damping
      this.vel[i * 2 + 1] = (this.vel[i * 2 + 1] + gravity * dt) * damping
      this.pos[i * 2] += this.vel[i * 2] * dt
      this.pos[i * 2 + 1] += this.vel[i * 2 + 1] * dt
    }

    // 2. Spatial-hash pushParticlesApart (4 solver iterations, Lusion NUM_PARTICLES_ITERS = 4)
    const minDist = this.radius * 2.02
    const minDistSq = minDist * minDist
    for (let iter = 0; iter < 4; iter++) {
      this.head.fill(-1)
      for (let i = 0; i < this.numParticles; i++) {
        if (!this.status[i]) continue
        const cx = clamp(Math.floor(this.pos[i * 2] / this.cellSize), 0, this.gridCols - 1)
        const cy = clamp(Math.floor(this.pos[i * 2 + 1] / this.cellSize), 0, this.gridRows - 1)
        const cell = cy * this.gridCols + cx
        this.next[i] = this.head[cell]
        this.head[cell] = i
      }

      for (let i = 0; i < this.numParticles; i++) {
        if (!this.status[i]) continue
        const px = this.pos[i * 2]
        const py = this.pos[i * 2 + 1]
        const cx = clamp(Math.floor(px / this.cellSize), 0, this.gridCols - 1)
        const cy = clamp(Math.floor(py / this.cellSize), 0, this.gridRows - 1)

        const x0 = Math.max(0, cx - 1)
        const x1 = Math.min(this.gridCols - 1, cx + 1)
        const y0 = Math.max(0, cy - 1)
        const y1 = Math.min(this.gridRows - 1, cy + 1)

        for (let ny = y0; ny <= y1; ny++) {
          for (let nx = x0; nx <= x1; nx++) {
            let j = this.head[ny * this.gridCols + nx]
            while (j !== -1) {
              if (j > i) {
                const qx = this.pos[j * 2]
                const qy = this.pos[j * 2 + 1]
                const dx = qx - px
                const dy = qy - py
                const dSq = dx * dx + dy * dy
                if (dSq > 1e-6 && dSq < minDistSq) {
                  const d = Math.sqrt(dSq)
                  const push = 0.5 * (minDist - d) / d
                  const mx = dx * push
                  const my = dy * push
                  this.pos[i * 2] -= mx
                  this.pos[i * 2 + 1] -= my
                  this.pos[j * 2] += mx
                  this.pos[j * 2 + 1] += my
                }
              }
              j = this.next[j]
            }
          }
        }
      }
    }

    // 3. Mouse repulsion, wall/floor boundaries, & angular spin from velocity delta
    const mouseMvX = (this.mouseX - this.prevMouseX) / Math.max(dt, 1 / 120)
    const mouseMvY = (this.mouseY - this.prevMouseY) / Math.max(dt, 1 / 120)
    const mouseSpeed = Math.hypot(mouseMvX, mouseMvY)
    const mouseInfluenceR = clamp(72 + mouseSpeed * 0.022, 68, 125)
    const minX = this.radius + 6
    const maxX = this.width - this.radius - 6
    const minY = -this.radius * 3
    const maxY = this.height - this.radius - 6

    let hoveredIdx = -1
    let hoveredDistSq = Infinity

    for (let i = 0; i < this.numParticles; i++) {
      if (!this.status[i]) continue
      let px = this.pos[i * 2]
      let py = this.pos[i * 2 + 1]

      // Mouse pointer scattering wake (matches Lusion mousePushForce)
      if (this.mouseInside && !this.isFlushing) {
        const dx = px - this.mouseX
        const dy = py - this.mouseY
        const distSq = dx * dx + dy * dy
        if (distSq < hoveredDistSq && distSq < this.radius * this.radius) {
          hoveredDistSq = distSq
          hoveredIdx = i
        }
        const combR = mouseInfluenceR + this.radius
        if (distSq < combR * combR && distSq > 1e-4) {
          const dist = Math.sqrt(distSq)
          const factor = (combR - dist) / dist
          px += dx * factor * 0.42
          py += dy * factor * 0.42
          this.vel[i * 2] += (dx / dist) * 260 + clamp(mouseMvX * 0.35, -700, 700)
          this.vel[i * 2 + 1] += (dy / dist) * 260 - 140 + clamp(mouseMvY * 0.35, -700, 700)
        }
      }

      // Container bounds
      if (px < minX) {
        px = minX
        this.vel[i * 2] = Math.abs(this.vel[i * 2]) * 0.35
      } else if (px > maxX) {
        px = maxX
        this.vel[i * 2] = -Math.abs(this.vel[i * 2]) * 0.35
      }

      if (py < minY) {
        py = minY
      } else if (py > maxY) {
        if (this.isFlushing) {
          this.status[i] = 0
          continue
        } else {
          py = maxY
          this.vel[i * 2 + 1] = -Math.abs(this.vel[i * 2 + 1]) * 0.25
        }
      }

      // Recover soft velocity from position correction (XPBD-like stability)
      const corrVx = (px - this.prevPos[i * 2]) / dt
      const corrVy = (py - this.prevPos[i * 2 + 1]) / dt
      this.vel[i * 2] = this.vel[i * 2] * 0.55 + corrVx * 0.45
      this.vel[i * 2 + 1] = this.vel[i * 2 + 1] * 0.55 + corrVy * 0.45

      this.pos[i * 2] = px
      this.pos[i * 2 + 1] = py
      this.prevPos[i * 2] = px
      this.prevPos[i * 2 + 1] = py

      // Rotational spin driven by velocity direction changes (matches Lusion)
      const vx = this.vel[i * 2]
      const vy = this.vel[i * 2 + 1]
      const spd = Math.hypot(vx, vy)
      if (spd > 12) {
        this.angVel[i] *= Math.exp(-4.0 * dt)
        const dirAngle = Math.atan2(vy, vx)
        const prevDirAngle = Math.atan2(this.dir[i * 2 + 1], this.dir[i * 2])
        const deltaA = normalizeAngle(dirAngle - prevDirAngle)
        this.angVel[i] += clamp(spd * 0.008 * deltaA, -4.5, 4.5)
        this.angle[i] += this.angVel[i] * dt
        this.dir[i * 2] = vx / spd
        this.dir[i * 2 + 1] = vy / spd
      } else {
        this.angVel[i] *= Math.exp(-6.0 * dt)
        this.angle[i] += this.angVel[i] * dt
      }
    }

    if (this.onHoverTech && this.spritesReady) {
      const label = hoveredIdx >= 0 ? this.sprites[this.spriteIdx[hoveredIdx]]?.label : null
      this.onHoverTech(label || null)
    }

    this.prevMouseX = this.mouseX
    this.prevMouseY = this.mouseY
  }

  _draw() {
    const ctx = this.ctx
    ctx.clearRect(0, 0, this.width, this.height)
    if (!this.spritesReady) return

    const drawSize = this.radius * 2.15
    const half = drawSize * 0.5
    const dpr = this.dpr

    for (let i = 0; i < this.numParticles; i++) {
      if (!this.status[i]) continue
      const sp = this.sprites[this.spriteIdx[i]]
      if (!sp) continue

      const x = this.pos[i * 2]
      const y = this.pos[i * 2 + 1]
      if (y + half < 0 || y - half > this.height) continue

      // One setTransform per token instead of save/translate/rotate/restore
      const c = Math.cos(this.angle[i]) * dpr
      const sn = Math.sin(this.angle[i]) * dpr
      ctx.setTransform(c, sn, -sn, c, x * dpr, y * dpr)
      ctx.drawImage(sp.canvas, -half, -half, drawSize, drawSize)
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  _loop(now) {
    if (!this.isActive) return
    const dt = clamp((now - this.lastTime) / 1000, 1 / 120, 1 / 30)
    this.lastTime = now

    this._step(dt)
    this._draw()
    this.rafId = requestAnimationFrame((t) => this._loop(t))
  }

  destroy() {
    this.deactivate()
    window.removeEventListener('resize', this._onResize)
    window.removeEventListener('pointermove', this._onPointerMove)
    this.canvas.removeEventListener('pointerdown', this._onPointerDown)
    window.removeEventListener('pointerup', this._onPointerUp)
    document.removeEventListener('mouseleave', this._onPointerLeave)
  }
}
