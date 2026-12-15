import {
  FULLSCREEN_VERT,
  bindSampler,
  createFullscreenTriangle,
  createProgram,
  createTarget,
  createTexture,
  deleteTarget,
  resizeTarget,
} from './gl'

// Screen-paint fluid cursor: curl-noise advection in a low-res paint buffer,
// composited as a pastel refraction of the frame canvas underneath.
// Raw WebGL (no three.js). The loop sleeps once the trail has fully faded and
// wakes on the next pointer move, so an idle page costs nothing.

const BLUR9_FRAG = `
precision highp float;
uniform sampler2D u_texture;
uniform vec2 u_delta;
varying vec2 v_uv;

void main() {
  vec4 color = texture2D(u_texture, v_uv) * 0.1633;
  vec2 delta = u_delta;
  color += texture2D(u_texture, v_uv - delta) * 0.1531;
  color += texture2D(u_texture, v_uv + delta) * 0.1531;
  delta += u_delta;
  color += texture2D(u_texture, v_uv - delta) * 0.12245;
  color += texture2D(u_texture, v_uv + delta) * 0.12245;
  delta += u_delta;
  color += texture2D(u_texture, v_uv - delta) * 0.0918;
  color += texture2D(u_texture, v_uv + delta) * 0.0918;
  delta += u_delta;
  color += texture2D(u_texture, v_uv - delta) * 0.051;
  color += texture2D(u_texture, v_uv + delta) * 0.051;
  gl_FragColor = color;
}
`

const SCREEN_PAINT_FRAG = `
precision highp float;
uniform sampler2D u_lowPaintTexture;
uniform sampler2D u_prevPaintTexture;
uniform vec2 u_paintTexelSize;
uniform vec2 u_scrollOffset;
uniform vec4 u_drawFrom;
uniform vec4 u_drawTo;
uniform float u_pushStrength;
uniform vec3 u_dissipations;
uniform vec2 u_vel;
uniform float u_curlScale;
uniform float u_curlStrength;
varying vec2 v_uv;

vec2 sdSegment(in vec2 p, in vec2 a, in vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float denom = max(dot(ba, ba), 0.00001);
  float h = clamp(dot(pa, ba) / denom, 0.0, 1.0);
  return vec2(length(pa - ba * h), h);
}

vec2 hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy) * 2.0 - 1.0;
}

vec3 noised(in vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  vec2 ga = hash(i + vec2(0.0, 0.0));
  vec2 gb = hash(i + vec2(1.0, 0.0));
  vec2 gc = hash(i + vec2(0.0, 1.0));
  vec2 gd = hash(i + vec2(1.0, 1.0));
  float va = dot(ga, f - vec2(0.0, 0.0));
  float vb = dot(gb, f - vec2(1.0, 0.0));
  float vc = dot(gc, f - vec2(0.0, 1.0));
  float vd = dot(gd, f - vec2(1.0, 1.0));
  return vec3(
    va + u.x * (vb - va) + u.y * (vc - va) + u.x * u.y * (va - vb - vc + vd),
    ga + u.x * (gb - ga) + u.y * (gc - ga) + u.x * u.y * (ga - gb - gc + gd) +
      du * (u.yx * (va - vb - vc + vd) + vec2(vb, vc) - va)
  );
}

void main() {
  vec2 res = sdSegment(gl_FragCoord.xy, u_drawFrom.xy, u_drawTo.xy);
  vec2 radiusWeight = mix(u_drawFrom.zw, u_drawTo.zw, res.y);
  float d = 1.0 - smoothstep(-0.01, max(radiusWeight.x, 0.001), res.x);

  vec4 lowData = texture2D(u_lowPaintTexture, v_uv - u_scrollOffset);
  vec2 velInv = (0.5 - lowData.xy) * u_pushStrength;

  vec3 noise3 = noised(gl_FragCoord.xy * u_curlScale * (1.0 - lowData.xy));
  vec2 noise = noised(gl_FragCoord.xy * u_curlScale * (2.0 - lowData.xy * (0.5 + noise3.x) + noise3.yz * 0.1)).yz;
  velInv += noise * (lowData.z + lowData.w) * u_curlStrength;

  vec4 data = texture2D(u_prevPaintTexture, v_uv - u_scrollOffset + velInv * u_paintTexelSize);
  data.xy -= 0.5;
  vec4 delta = (u_dissipations.xxyz - 1.0) * data;
  vec2 newVel = u_vel * d;
  delta += vec4(newVel, radiusWeight.yy * d);
  delta.zw = sign(delta.zw) * max(vec2(0.004), abs(delta.zw));
  data += delta;
  data.xy += 0.5;
  gl_FragColor = clamp(data, vec4(0.0), vec4(1.0));
}
`

const COMPOSITE_FRAG = `
precision highp float;
uniform sampler2D u_screenPaintTexture;
uniform sampler2D u_lowPaintTexture;
uniform sampler2D u_sceneTexture;
uniform float u_hasSceneTexture;
uniform vec2 u_screenPaintTexelSize;
uniform float u_amount;
uniform float u_rgbShift;
uniform float u_multiplier;
uniform float u_colorMultiplier;
uniform float u_shade;
uniform float u_alphaScale;
varying vec2 v_uv;

void main() {
  vec4 data = texture2D(u_screenPaintTexture, v_uv);
  vec4 lowData = texture2D(u_lowPaintTexture, v_uv);
  float weight = mix((data.z + data.w) * 0.5, (lowData.z + lowData.w) * 0.5, 0.55);
  vec2 vel = (0.5 - mix(data.xy, lowData.xy, 0.4) - 0.001) * 2.0 * weight;

  // Spatial gradient across the smoothed fluid potential for liquid rim refraction
  vec4 dataR = texture2D(u_lowPaintTexture, v_uv + vec2(u_screenPaintTexelSize.x * 4.0, 0.0));
  vec4 dataU = texture2D(u_lowPaintTexture, v_uv + vec2(0.0, u_screenPaintTexelSize.y * 4.0));
  float gradX = ((dataR.z + dataR.w) * 0.5) - weight;
  float gradY = ((dataU.z + dataU.w) * 0.5) - weight;
  vec2 refractionVec = vel * u_amount * u_screenPaintTexelSize * u_multiplier + vec2(gradX, gradY) * 0.045;

  float energy = clamp(weight * 1.35 + length(vec2(gradX, gradY)) * 6.0 + max(abs(vel.x), abs(vel.y)) * 8.0, 0.0, 1.0);
  float alpha = smoothstep(0.02, 0.35, energy);

  if (alpha < 0.002) {
    gl_FragColor = vec4(0.0);
    return;
  }

  vec3 baseColor = vec3(0.953, 0.949, 0.937);
  if (u_hasSceneTexture > 0.5) {
    // Refract and blur underlying scene canvas pixels; composite transparent Hero cutout backdrop
    // against warm studio cream instead of sampling (0,0,0,0) black pixels.
    vec3 fallbackBg = vec3(0.953, 0.949, 0.937);
    vec3 refracted = vec3(0.0);
    vec2 stepUv = refractionVec / 6.0;
    vec2 uvR = v_uv + refractionVec * 1.15;
    vec2 uvG = v_uv + refractionVec;
    vec2 uvB = v_uv + refractionVec * 0.85;
    for (int i = 0; i < 6; i++) {
      float fi = float(i);
      vec4 sR = texture2D(u_sceneTexture, clamp(uvR + stepUv * fi, 0.0, 1.0));
      vec4 sG = texture2D(u_sceneTexture, clamp(uvG + stepUv * fi, 0.0, 1.0));
      vec4 sB = texture2D(u_sceneTexture, clamp(uvB + stepUv * fi, 0.0, 1.0));
      refracted.r += mix(fallbackBg.r, sR.r, sR.a);
      refracted.g += mix(fallbackBg.g, sG.g, sG.a);
      refracted.b += mix(fallbackBg.b, sB.b, sB.a);
    }
    baseColor = refracted / 6.0;
  }

  // Exact Lusion pastel iridescent rim shimmer (warm peach <-> lavender <-> ice cyan)
  float phase = (vel.x + vel.y) * 24.0 + (gradX - gradY) * 16.0;
  vec3 prism = sin(vec3(phase) + vec3(0.0, 2.0, 4.0) * u_rgbShift);
  float rimFactor = clamp(length(vec2(gradX, gradY)) * 8.5 + max(abs(vel.x), abs(vel.y)) * 7.5, 0.0, 1.0);

  // Clean pastel pearl glow matching the warm editorial backdrop (no dark muddy blotches)
  vec3 softPearl = mix(baseColor, vec3(0.985, 0.984, 0.98), smoothstep(0.02, 0.48, weight) * 0.45);
  vec3 pastelTint = softPearl + prism * (0.065 * u_shade * rimFactor);
  vec3 finalRgb = clamp(pastelTint, vec3(0.0), vec3(1.0));

  float outAlpha = clamp(alpha * 0.72, 0.0, 0.46) * u_alphaScale;
  gl_FragColor = vec4(finalRgb, outAlpha);
}
`

// Frames with no pointer movement before the loop sleeps. The trail's weight
// decays to exactly zero well before this (about 90 frames from full strength).
const IDLE_FRAMES = 150

export class FluidCursor {
  constructor(targetEl, { isActive, isDark } = {}) {
    this.isActive = isActive || (() => true)
    // on dark sections the pearl trail reads as heavy smoke: fade it to a whisper there
    this.isDark = isDark || (() => false)
    this.alphaScale = 1
    this.isDestroyed = false
    this.canvas = document.createElement('canvas')
    this.canvas.className = 'fluid-cursor-canvas'
    targetEl.replaceChildren(this.canvas)

    this.minRadius = 0
    this.maxRadius = 145
    this.radiusDistanceRange = 95
    this.pushStrength = 25
    this.accelerationDissipation = 0.8
    this.velocityDissipation = 0.98
    this.weight1Dissipation = 0.964
    this.weight2Dissipation = 0.86
    this.curlScale = 0.02
    this.curlStrength = 3.6
    this.amount = 3.5
    this.rgbShift = 0.5
    this.colorMultiplier = 10.0
    this.multiplier = 5.0
    this.shade = 1.25

    this.mouseX = -2 // normalised -1..1
    this.mouseY = -2
    this.mousePx = { x: -500, y: -500 }
    this.prevMousePx = { x: -500, y: -500 }
    this.hasMoved = false
    this.hasEverMoved = false
    this.from = [0, 0, 0, 1]
    this.to = [0, 0, 0, 1]
    this.vel = [0, 0]
    this.lastScrollY = window.scrollY || 0
    this.lastTime = performance.now()
    this.idleFrames = 0
    this.rafId = 0
    this.sceneCanvas = null

    const gl = this.canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
    })
    // without a working context the canvas must not stay on the page: a dead
    // WebGL canvas can paint as a white sheet over the whole site
    if (!gl) { this.canvas.remove(); return }
    this.gl = gl

    try {
      this.blurProg = createProgram(gl, FULLSCREEN_VERT, BLUR9_FRAG)
      this.paintProg = createProgram(gl, FULLSCREEN_VERT, SCREEN_PAINT_FRAG)
      this.compositeProg = createProgram(gl, FULLSCREEN_VERT, COMPOSITE_FRAG)
    } catch (err) {
      console.warn('[FluidCursor] disabled:', err)
      this.gl = null
      this.canvas.remove()
      return
    }
    this.canvas.addEventListener('webglcontextlost', () => { this.canvas.style.display = 'none' })
    this.triangle = createFullscreenTriangle(gl)
    gl.disable(gl.DEPTH_TEST)

    this.lowRT = createTarget(gl, 1, 1)
    this.lowBlurRT = createTarget(gl, 1, 1)
    this.prevPaintRT = createTarget(gl, 1, 1)
    this.currPaintRT = createTarget(gl, 1, 1)
    this.sceneTex = createTexture(gl)
    this.hasScene = false

    this.resize = this.resize.bind(this)
    this.onPointerMove = this.onPointerMove.bind(this)
    this.animate = this.animate.bind(this)

    this.resize()
    window.addEventListener('resize', this.resize)
    window.addEventListener('pointermove', this.onPointerMove, { passive: true })
  }

  /** Draws the full-screen triangle into `target` (null = the canvas). */
  pass(target) {
    const gl = this.gl
    if (target) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo)
      gl.viewport(0, 0, target.width, target.height)
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  clearAll() {
    const gl = this.gl
    gl.clearColor(0.5, 0.5, 0, 0)
    for (const t of [this.lowRT, this.lowBlurRT, this.prevPaintRT, this.currPaintRT]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo)
      gl.viewport(0, 0, t.width, t.height)
      gl.clear(gl.COLOR_BUFFER_BIT)
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    this.vel[0] = this.vel[1] = 0
  }

  resize() {
    const gl = this.gl
    if (!gl) return
    const w = Math.max(1, window.innerWidth)
    const h = Math.max(1, window.innerHeight)
    const dpr = Math.min(window.devicePixelRatio || 1, 2)

    // The effect is a soft blur: output at 1x looks the same and costs a
    // quarter of the fill on retina screens.
    const outScale = Math.min(dpr, 1)
    this.canvas.width = Math.round(w * outScale)
    this.canvas.height = Math.round(h * outScale)

    const bufW = Math.max(16, Math.round(w * dpr) >> 2)
    const bufH = Math.max(16, Math.round(h * dpr) >> 2)
    if (bufW !== this.currPaintRT.width || bufH !== this.currPaintRT.height) {
      const lowW = Math.max(8, bufW >> 1)
      const lowH = Math.max(8, bufH >> 1)
      resizeTarget(gl, this.currPaintRT, bufW, bufH)
      resizeTarget(gl, this.prevPaintRT, bufW, bufH)
      resizeTarget(gl, this.lowRT, lowW, lowH)
      resizeTarget(gl, this.lowBlurRT, lowW, lowH)
    }
    this.clearAll()
  }

  wake() {
    this.idleFrames = 0
    if (!this.rafId && !this.isDestroyed) {
      this.lastTime = performance.now()
      this.lastScrollY = window.scrollY || 0
      this.rafId = requestAnimationFrame(this.animate)
    }
  }

  onPointerMove(e) {
    if (!this.gl || !this.isActive()) return
    const w = window.innerWidth || 1
    const h = window.innerHeight || 1
    this.mousePx.x = e.clientX
    this.mousePx.y = e.clientY
    this.mouseX = (e.clientX / w) * 2 - 1
    this.mouseY = -(e.clientY / h) * 2 + 1

    if (!this.hasEverMoved) {
      this.hasEverMoved = true
      this.prevMousePx.x = e.clientX
      this.prevMousePx.y = e.clientY
      const px = ((this.mouseX + 1) * this.currPaintRT.width) / 2
      const py = ((this.mouseY + 1) * this.currPaintRT.height) / 2
      this.from = [px, py, 0, 1]
      this.to = [px, py, 0, 1]
    } else {
      this.hasMoved = true
    }
    this.wake()
  }

  uploadScene() {
    const gl = this.gl
    if (!this.sceneCanvas) this.sceneCanvas = document.querySelector('.scene-canvas')
    const sc = this.sceneCanvas
    if (!sc || !sc.width || !sc.height) return
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.sceneTex)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sc)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    this.hasScene = true
  }

  blur(src, dst, dx, dy) {
    const gl = this.gl
    const { u } = this.blurProg
    bindSampler(gl, u('u_texture'), src.texture, 0)
    gl.uniform2f(u('u_delta'), dx, dy)
    this.pass(dst)
  }

  animate(now) {
    this.rafId = 0
    const gl = this.gl
    if (this.isDestroyed || !gl) return

    if (this.idleFrames > IDLE_FRAMES) {
      // The trail has faded completely: clear once and sleep until the next move.
      this.clearAll()
      return
    }

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000))
    this.lastTime = now

    const paintW = this.currPaintRT.width
    const paintH = this.currPaintRT.height
    const vh = window.innerHeight || 1

    const tmp = this.prevPaintRT
    this.prevPaintRT = this.currPaintRT
    this.currPaintRT = tmp

    const scrollY = window.scrollY || 0
    const scrollOffsetY = (-(scrollY - this.lastScrollY) / vh) * 0.28
    this.lastScrollY = scrollY

    const dist = Math.hypot(this.mousePx.x - this.prevMousePx.x, this.mousePx.y - this.prevMousePx.y)
    let radius = Math.min(this.maxRadius, Math.max(this.minRadius, (dist / this.radiusDistanceRange) * this.maxRadius))
    if (!this.hasMoved) radius = 0
    radius = (radius / vh) * paintH

    this.from = this.to
    this.to = [((this.mouseX + 1) * paintW) / 2, ((this.mouseY + scrollOffsetY + 1) * paintH) / 2, radius, 1]

    this.vel[0] *= this.accelerationDissipation
    this.vel[1] *= this.accelerationDissipation
    if (this.hasMoved) {
      this.vel[0] += (this.to[0] - this.from[0]) * dt * 0.8
      this.vel[1] += (this.to[1] - this.from[1]) * dt * 0.8
    }

    gl.disable(gl.BLEND)

    // 1. Advect & draw the curl stroke into currPaintRT
    const p = this.paintProg
    gl.useProgram(p.program)
    bindSampler(gl, p.u('u_lowPaintTexture'), this.lowRT.texture, 0)
    bindSampler(gl, p.u('u_prevPaintTexture'), this.prevPaintRT.texture, 1)
    gl.uniform2f(p.u('u_paintTexelSize'), 1 / paintW, 1 / paintH)
    gl.uniform2f(p.u('u_scrollOffset'), 0, scrollOffsetY)
    gl.uniform4fv(p.u('u_drawFrom'), this.from)
    gl.uniform4fv(p.u('u_drawTo'), this.to)
    gl.uniform1f(p.u('u_pushStrength'), this.pushStrength)
    gl.uniform1f(p.u('u_curlScale'), this.curlScale)
    gl.uniform1f(p.u('u_curlStrength'), this.curlStrength)
    gl.uniform3f(p.u('u_dissipations'), this.velocityDissipation, this.weight1Dissipation, this.weight2Dissipation)
    gl.uniform2fv(p.u('u_vel'), this.vel)
    this.pass(this.currPaintRT)

    // 2. Downsample + separable Blur9 into lowRT
    gl.useProgram(this.blurProg.program)
    this.blur(this.currPaintRT, this.lowRT, 0, 0)
    const c = 0.25 * 8
    this.blur(this.lowRT, this.lowBlurRT, c / this.lowBlurRT.width, 0)
    this.blur(this.lowBlurRT, this.lowRT, 0, c / this.lowBlurRT.height)

    // 3. Refract the frame canvas & composite the pastel edges
    this.uploadScene()
    const cp = this.compositeProg
    gl.useProgram(cp.program)
    bindSampler(gl, cp.u('u_sceneTexture'), this.sceneTex, 0)
    bindSampler(gl, cp.u('u_screenPaintTexture'), this.currPaintRT.texture, 1)
    bindSampler(gl, cp.u('u_lowPaintTexture'), this.lowRT.texture, 2)
    gl.uniform1f(cp.u('u_hasSceneTexture'), this.hasScene ? 1 : 0)
    gl.uniform2f(cp.u('u_screenPaintTexelSize'), 1 / paintW, 1 / paintH)
    gl.uniform1f(cp.u('u_amount'), this.amount)
    gl.uniform1f(cp.u('u_rgbShift'), this.rgbShift)
    gl.uniform1f(cp.u('u_multiplier'), this.multiplier)
    gl.uniform1f(cp.u('u_colorMultiplier'), this.colorMultiplier)
    gl.uniform1f(cp.u('u_shade'), this.shade)
    this.alphaScale += ((this.isDark() ? 0.3 : 1) - this.alphaScale) * 0.15
    gl.uniform1f(cp.u('u_alphaScale'), this.alphaScale)

    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.enable(gl.BLEND)
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    this.pass(null)
    gl.disable(gl.BLEND)

    this.prevMousePx.x = this.mousePx.x
    this.prevMousePx.y = this.mousePx.y
    this.idleFrames = this.hasMoved ? 0 : this.idleFrames + 1
    this.hasMoved = false

    this.rafId = requestAnimationFrame(this.animate)
  }

  destroy() {
    this.isDestroyed = true
    if (this.rafId) cancelAnimationFrame(this.rafId)
    window.removeEventListener('resize', this.resize)
    window.removeEventListener('pointermove', this.onPointerMove)
    const gl = this.gl
    if (gl) {
      for (const t of [this.lowRT, this.lowBlurRT, this.prevPaintRT, this.currPaintRT]) deleteTarget(gl, t)
      gl.deleteTexture(this.sceneTex)
      gl.deleteBuffer(this.triangle)
      for (const p of [this.blurProg, this.paintProg, this.compositeProg]) gl.deleteProgram(p.program)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
    this.canvas.remove()
  }
}
