import * as THREE from 'three'

// Authentic Lusion ScreenPaint Curl-Noise Fluid Advection & Chromatic Refraction Shaders
const FULLSCREEN_VERT = `
attribute vec3 position;
varying vec2 v_uv;
void main() {
  v_uv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position, 1.0);
}
`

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

  vec3 baseColor = vec3(0.92, 0.88, 0.83);
  if (u_hasSceneTexture > 0.5) {
    // Refract and blur underlying scene canvas pixels; composite transparent Hero cutout backdrop
    // against warm studio cream instead of sampling (0,0,0,0) black pixels.
    vec3 fallbackBg = vec3(0.92, 0.88, 0.83);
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
  vec3 softPearl = mix(baseColor, vec3(0.96, 0.94, 0.93), smoothstep(0.02, 0.48, weight) * 0.45);
  vec3 pastelTint = softPearl + prism * (0.065 * u_shade * rimFactor);
  vec3 finalRgb = clamp(pastelTint, vec3(0.0), vec3(1.0));

  float outAlpha = clamp(alpha * 0.72, 0.0, 0.46);
  gl_FragColor = vec4(finalRgb, outAlpha);
}
`

const CLEAR_FRAG = `
precision highp float;
uniform vec4 u_clearColor;
void main() {
  gl_FragColor = u_clearColor;
}
`

export class FluidCursor {
  constructor(targetEl) {
    this.isDestroyed = false
    this.ownsCanvas = false

    if (targetEl && targetEl.tagName !== 'CANVAS') {
      targetEl.innerHTML = ''
      this.canvas = document.createElement('canvas')
      this.canvas.id = 'canvas-cursor-gl'
      this.canvas.className = 'fluid-cursor-canvas'
      targetEl.appendChild(this.canvas)
      this.ownsCanvas = true
    } else {
      this.canvas = targetEl
    }

    // Exact Lusion ScreenPaint + ScreenPaintDistortion defaults from localhost:5174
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

    this.mouseXY = new THREE.Vector2(-2, -2)
    this.mousePixelXY = new THREE.Vector2(-500, -500)
    this.prevMousePixelXY = new THREE.Vector2(-500, -500)
    this.hasMoved = false
    this.hasEverMoved = false
    this.fromDrawData = new THREE.Vector4(0, 0, 0, 0)
    this.toDrawData = new THREE.Vector4(0, 0, 0, 0)
    this.vel = new THREE.Vector2(0, 0)
    this.lastScrollY = window.scrollY || 0
    this.lastTime = performance.now()
    this.rafId = null
    this.sceneCanvas = null
    this.sceneTexture = null

    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        alpha: true,
        antialias: false,
        powerPreference: 'high-performance',
        premultipliedAlpha: true,
      })
    } catch {
      this.renderer = null
      return
    }

    this.renderer.setClearColor(0x000000, 0)
    this.renderer.autoClear = false

    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    this.scene = new THREE.Scene()

    const quadGeo = new THREE.BufferGeometry()
    quadGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)
    )
    this.quad = new THREE.Mesh(quadGeo, null)
    this.quad.frustumCulled = false
    this.scene.add(this.quad)

    const rtOpts = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: false,
      stencilBuffer: false,
      wrapS: THREE.ClampToEdgeWrapping,
      wrapT: THREE.ClampToEdgeWrapping,
    }

    this.lowRT = new THREE.WebGLRenderTarget(1, 1, rtOpts)
    this.lowBlurRT = new THREE.WebGLRenderTarget(1, 1, rtOpts)
    this.prevPaintRT = new THREE.WebGLRenderTarget(1, 1, rtOpts)
    this.currPaintRT = new THREE.WebGLRenderTarget(1, 1, rtOpts)

    this.clearMaterial = new THREE.RawShaderMaterial({
      uniforms: { u_clearColor: { value: new THREE.Vector4(0.5, 0.5, 0, 0) } },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: CLEAR_FRAG,
      depthTest: false,
      depthWrite: false,
    })

    this.blurMaterial = new THREE.RawShaderMaterial({
      uniforms: {
        u_texture: { value: null },
        u_delta: { value: new THREE.Vector2(0, 0) },
      },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: BLUR9_FRAG,
      depthTest: false,
      depthWrite: false,
    })

    this.paintMaterial = new THREE.RawShaderMaterial({
      uniforms: {
        u_lowPaintTexture: { value: this.lowRT.texture },
        u_prevPaintTexture: { value: this.prevPaintRT.texture },
        u_paintTexelSize: { value: new THREE.Vector2(1, 1) },
        u_scrollOffset: { value: new THREE.Vector2(0, 0) },
        u_drawFrom: { value: this.fromDrawData },
        u_drawTo: { value: this.toDrawData },
        u_pushStrength: { value: this.pushStrength },
        u_curlScale: { value: this.curlScale },
        u_curlStrength: { value: this.curlStrength },
        u_dissipations: {
          value: new THREE.Vector3(this.velocityDissipation, this.weight1Dissipation, this.weight2Dissipation),
        },
        u_vel: { value: this.vel },
      },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: SCREEN_PAINT_FRAG,
      depthTest: false,
      depthWrite: false,
    })

    this.compositeMaterial = new THREE.RawShaderMaterial({
      uniforms: {
        u_screenPaintTexture: { value: this.currPaintRT.texture },
        u_lowPaintTexture: { value: this.lowRT.texture },
        u_sceneTexture: { value: null },
        u_hasSceneTexture: { value: 0 },
        u_screenPaintTexelSize: { value: new THREE.Vector2(1, 1) },
        u_amount: { value: this.amount },
        u_rgbShift: { value: this.rgbShift },
        u_multiplier: { value: this.multiplier },
        u_colorMultiplier: { value: this.colorMultiplier },
        u_shade: { value: this.shade },
      },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: COMPOSITE_FRAG,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    })

    this.resize = this.resize.bind(this)
    this.onPointerMove = this.onPointerMove.bind(this)
    this.animate = this.animate.bind(this)

    this.resize()
    this.clearTargets()

    window.addEventListener('resize', this.resize)
    window.addEventListener('pointermove', this.onPointerMove, { passive: true })

    this.rafId = requestAnimationFrame(this.animate)
  }

  ensureSceneTexture() {
    if (!this.sceneCanvas) {
      this.sceneCanvas = document.querySelector('.scene-canvas')
    }
    if (this.sceneCanvas && this.sceneCanvas.width > 0 && this.sceneCanvas.height > 0) {
      if (!this.sceneTexture) {
        this.sceneTexture = new THREE.CanvasTexture(this.sceneCanvas)
        this.sceneTexture.minFilter = THREE.LinearFilter
        this.sceneTexture.magFilter = THREE.LinearFilter
        this.sceneTexture.generateMipmaps = false
        this.compositeMaterial.uniforms.u_sceneTexture.value = this.sceneTexture
      }
      this.sceneTexture.needsUpdate = true
      this.compositeMaterial.uniforms.u_hasSceneTexture.value = 1
    }
  }

  renderPass(material, target = null) {
    this.quad.material = material
    this.renderer.setRenderTarget(target)
    this.renderer.render(this.scene, this.camera)
  }

  clearTargets() {
    if (!this.renderer) return
    this.renderPass(this.clearMaterial, this.lowRT)
    this.renderPass(this.clearMaterial, this.lowBlurRT)
    this.renderPass(this.clearMaterial, this.prevPaintRT)
    this.renderPass(this.clearMaterial, this.currPaintRT)
    this.vel.set(0, 0)
  }

  resize() {
    if (!this.renderer) return
    const w = Math.max(1, window.innerWidth)
    const h = Math.max(1, window.innerHeight)
    const dpr = Math.min(window.devicePixelRatio || 1, 2)

    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(w, h, false)

    const bufW = Math.max(16, Math.round(w * dpr) >> 2)
    const bufH = Math.max(16, Math.round(h * dpr) >> 2)
    const lowW = Math.max(8, bufW >> 1)
    const lowH = Math.max(8, bufH >> 1)

    if (bufW !== this.currPaintRT.width || bufH !== this.currPaintRT.height) {
      this.currPaintRT.setSize(bufW, bufH)
      this.prevPaintRT.setSize(bufW, bufH)
      this.lowRT.setSize(lowW, lowH)
      this.lowBlurRT.setSize(lowW, lowH)

      const texelX = 1 / bufW
      const texelY = 1 / bufH
      this.paintMaterial.uniforms.u_paintTexelSize.value.set(texelX, texelY)
      this.compositeMaterial.uniforms.u_screenPaintTexelSize.value.set(texelX, texelY)
      this.clearTargets()
    }
  }

  onPointerMove(e) {
    const w = window.innerWidth || 1
    const h = window.innerHeight || 1
    this.mousePixelXY.set(e.clientX, e.clientY)
    this.mouseXY.set((e.clientX / w) * 2 - 1, -(e.clientY / h) * 2 + 1)

    if (!this.hasEverMoved) {
      this.hasEverMoved = true
      this.prevMousePixelXY.copy(this.mousePixelXY)
      const paintW = this.currPaintRT.width
      const paintH = this.currPaintRT.height
      const px = ((this.mouseXY.x + 1) * paintW) / 2
      const py = ((this.mouseXY.y + 1) * paintH) / 2
      this.fromDrawData.set(px, py, 0, 1)
      this.toDrawData.set(px, py, 0, 1)
    } else {
      this.hasMoved = true
    }
  }

  blurLowTarget(radius = 8) {
    const u = this.lowBlurRT.width || 1
    const v = this.lowBlurRT.height || 1
    const c = 0.25

    this.blurMaterial.uniforms.u_texture.value = this.lowRT.texture
    this.blurMaterial.uniforms.u_delta.value.set((radius / u) * c, 0)
    this.renderPass(this.blurMaterial, this.lowBlurRT)

    this.blurMaterial.uniforms.u_texture.value = this.lowBlurRT.texture
    this.blurMaterial.uniforms.u_delta.value.set(0, (radius / v) * c)
    this.renderPass(this.blurMaterial, this.lowRT)
  }

  animate(now) {
    if (this.isDestroyed || !this.renderer) return

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000))
    this.lastTime = now

    const paintW = this.currPaintRT.width
    const paintH = this.currPaintRT.height
    const vh = window.innerHeight || 1

    const tmp = this.prevPaintRT
    this.prevPaintRT = this.currPaintRT
    this.currPaintRT = tmp

    this.paintMaterial.uniforms.u_prevPaintTexture.value = this.prevPaintRT.texture
    this.compositeMaterial.uniforms.u_screenPaintTexture.value = this.currPaintRT.texture
    this.compositeMaterial.uniforms.u_lowPaintTexture.value = this.lowRT.texture

    const scrollY = window.scrollY || 0
    const scrollDeltaRatio = (scrollY - this.lastScrollY) / vh
    this.lastScrollY = scrollY
    const scrollOffsetY = -scrollDeltaRatio * 0.28

    const dist = this.mousePixelXY.distanceTo(this.prevMousePixelXY)
    let radius = Math.min(this.maxRadius, Math.max(this.minRadius, (dist / this.radiusDistanceRange) * this.maxRadius))

    if (!this.hasMoved) {
      radius = 0
    }
    radius = (radius / vh) * paintH

    this.fromDrawData.copy(this.toDrawData)
    this.toDrawData.set(
      ((this.mouseXY.x + 1) * paintW) / 2,
      ((this.mouseXY.y + scrollOffsetY + 1) * paintH) / 2,
      radius,
      1
    )

    const frameVelX = (this.toDrawData.x - this.fromDrawData.x) * dt * 0.8
    const frameVelY = (this.toDrawData.y - this.fromDrawData.y) * dt * 0.8
    this.vel.multiplyScalar(this.accelerationDissipation)
    if (this.hasMoved) {
      this.vel.x += frameVelX
      this.vel.y += frameVelY
    }

    this.paintMaterial.uniforms.u_scrollOffset.value.set(0, scrollOffsetY)

    // 1. Advect & draw continuous curl stroke into currPaintRT
    this.renderPass(this.paintMaterial, this.currPaintRT)

    // 2. Downsample & Blur9 into lowRT for fluid curl swirl
    this.blurMaterial.uniforms.u_texture.value = this.currPaintRT.texture
    this.blurMaterial.uniforms.u_delta.value.set(0, 0)
    this.renderPass(this.blurMaterial, this.lowRT)
    this.blurLowTarget(8)

    // 3. Refract underlying scene & composite pastel iridescent edges cleanly
    this.ensureSceneTexture()
    this.renderer.setRenderTarget(null)
    this.renderer.clear()
    this.renderPass(this.compositeMaterial, null)

    this.prevMousePixelXY.copy(this.mousePixelXY)
    this.hasMoved = false

    this.rafId = requestAnimationFrame(this.animate)
  }

  destroy() {
    this.isDestroyed = true
    if (this.rafId) cancelAnimationFrame(this.rafId)
    window.removeEventListener('resize', this.resize)
    window.removeEventListener('pointermove', this.onPointerMove)

    this.sceneTexture?.dispose()
    this.lowRT?.dispose()
    this.lowBlurRT?.dispose()
    this.prevPaintRT?.dispose()
    this.currPaintRT?.dispose()
    this.clearMaterial?.dispose()
    this.blurMaterial?.dispose()
    this.paintMaterial?.dispose()
    this.compositeMaterial?.dispose()
    this.quad?.geometry?.dispose()
    this.renderer?.dispose()
    if (this.ownsCanvas && this.canvas?.parentNode) {
      this.canvas.remove()
    }
  }
}
