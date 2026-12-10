// Minimal WebGL helpers: just enough for full-screen shader passes, so the
// site doesn't ship all of three.js for two effects.

/** Full-screen triangle; `position` covers clip space, v_uv runs 0..1. */
export const FULLSCREEN_VERT = `
attribute vec2 position;
varying vec2 v_uv;
void main() {
  v_uv = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}
`

function compile(gl, type, src) {
  const sh = gl.createShader(type)
  gl.shaderSource(sh, src)
  gl.compileShader(sh)
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh)
    gl.deleteShader(sh)
    throw new Error(`Shader compile failed: ${log}`)
  }
  return sh
}

/**
 * Links a program whose only attribute is `position` (location 0).
 * Returns { program, u(name) } where u() caches uniform locations.
 */
export function createProgram(gl, vertSrc, fragSrc) {
  const vs = compile(gl, gl.VERTEX_SHADER, vertSrc)
  const fs = compile(gl, gl.FRAGMENT_SHADER, fragSrc)
  const program = gl.createProgram()
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.bindAttribLocation(program, 0, 'position')
  gl.linkProgram(program)
  gl.deleteShader(vs)
  gl.deleteShader(fs)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(`Program link failed: ${gl.getProgramInfoLog(program)}`)
  }
  const cache = new Map()
  const u = (name) => {
    if (!cache.has(name)) cache.set(name, gl.getUniformLocation(program, name))
    return cache.get(name)
  }
  return { program, u }
}

/** Binds a single oversized triangle to attribute 0. */
export function createFullscreenTriangle(gl) {
  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  return buf
}

/** Linear, clamped texture with no mipmaps (NPOT-safe in WebGL1). */
export function createTexture(gl) {
  const tex = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  return tex
}

/** RGBA8 colour target. */
export function createTarget(gl, width, height) {
  const t = { texture: createTexture(gl), fbo: gl.createFramebuffer(), width: 0, height: 0 }
  resizeTarget(gl, t, width, height)
  gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.texture, 0)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  return t
}

export function resizeTarget(gl, t, width, height) {
  t.width = width
  t.height = height
  gl.bindTexture(gl.TEXTURE_2D, t.texture)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
}

export function deleteTarget(gl, t) {
  if (!t) return
  gl.deleteTexture(t.texture)
  gl.deleteFramebuffer(t.fbo)
}

/** Binds `tex` to texture unit `unit` and points sampler `loc` at it. */
export function bindSampler(gl, loc, tex, unit) {
  gl.activeTexture(gl.TEXTURE0 + unit)
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.uniform1i(loc, unit)
}
