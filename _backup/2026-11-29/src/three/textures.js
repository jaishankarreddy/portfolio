import * as THREE from 'three'

// Canvas-drawn textures for the placeholder avatar's face stickers and the
// tech-stack logos, so the project has zero binary assets to start with.

function makeCanvas(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  draw(ctx, w, h)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

/** Sticker with a white die-cut border */
function sticker({ bg, fg, text, font = 'bold 120px Inter, Arial', w = 256, h = 256, r = 40, shape }) {
  return makeCanvas(w, h, (ctx) => {
    ctx.shadowColor = 'rgba(0,0,0,0.25)'
    ctx.shadowBlur = 8
    ctx.fillStyle = '#fff'
    roundRect(ctx, 8, 8, w - 16, h - 16, r)
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.fillStyle = bg
    roundRect(ctx, 22, 22, w - 44, h - 44, r * 0.7)
    ctx.fill()
    if (shape) return shape(ctx, w, h)
    ctx.fillStyle = fg
    ctx.font = font
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, w / 2, h / 2 + 6)
  })
}

let cache
export function getStickerTextures() {
  if (cache) return cache
  cache = {
    js: sticker({ bg: '#f0d43a', fg: '#222', text: 'JS', font: 'bold 110px Inter, Arial' }),
    react: sticker({
      bg: '#eaf6fb',
      w: 256,
      h: 256,
      r: 128,
      shape: (ctx, w, h) => {
        ctx.strokeStyle = '#4fb3dc'
        ctx.lineWidth = 9
        for (let i = 0; i < 3; i++) {
          ctx.save()
          ctx.translate(w / 2, h / 2)
          ctx.rotate((i * Math.PI) / 3)
          ctx.beginPath()
          ctx.ellipse(0, 0, 88, 34, 0, 0, Math.PI * 2)
          ctx.stroke()
          ctx.restore()
        }
        ctx.fillStyle = '#4fb3dc'
        ctx.beginPath()
        ctx.arc(w / 2, h / 2, 16, 0, Math.PI * 2)
        ctx.fill()
      },
    }),
    reactWord: sticker({ bg: '#ffffff', fg: '#3d8fd6', text: 'REACT', font: 'bold 64px Inter, Arial', w: 320, h: 128, r: 30 }),
    love: sticker({
      bg: '#ffffff',
      w: 360,
      h: 128,
      r: 30,
      shape: (ctx, w, h) => {
        ctx.font = 'bold 64px Inter, Arial'
        ctx.textBaseline = 'middle'
        ctx.fillStyle = '#222'
        ctx.fillText('I', 40, h / 2 + 4)
        ctx.fillStyle = '#e23b4a'
        ctx.font = 'bold 60px Arial'
        ctx.fillText('♥', 66, h / 2 + 4)
        ctx.fillStyle = '#222'
        ctx.font = 'bold 60px Inter, Arial'
        ctx.fillText('CODE', 130, h / 2 + 4)
      },
    }),
    bolt: sticker({
      bg: '#ffffff',
      r: 60,
      shape: (ctx) => {
        ctx.fillStyle = '#f5b82e'
        ctx.beginPath()
        ctx.moveTo(150, 30)
        ctx.lineTo(70, 140)
        ctx.lineTo(125, 140)
        ctx.lineTo(100, 226)
        ctx.lineTo(190, 110)
        ctx.lineTo(135, 110)
        ctx.closePath()
        ctx.fill()
      },
    }),
    html: sticker({ bg: '#e5532d', fg: '#fff', text: '5', font: 'bold 130px Inter, Arial', r: 30 }),
    blob1: sticker({ bg: '#c86bd6', fg: '#fff', text: '', r: 128 }),
    blob2: sticker({ bg: '#3b5bd6', fg: '#fff', text: '{ }', font: 'bold 90px Inter, Arial', r: 128 }),
    blob3: sticker({ bg: '#38a3a5', fg: '#fff', text: '', r: 128 }),
    warn: sticker({
      bg: '#ffffff',
      r: 40,
      shape: (ctx) => {
        ctx.fillStyle = '#f2c230'
        ctx.beginPath()
        ctx.moveTo(128, 40)
        ctx.lineTo(220, 210)
        ctx.lineTo(36, 210)
        ctx.closePath()
        ctx.fill()
        ctx.fillStyle = '#222'
        ctx.font = 'bold 110px Inter, Arial'
        ctx.textAlign = 'center'
        ctx.fillText('!', 128, 196)
      },
    }),
  }
  return cache
}

/** Flat label used on the front face of the 3D logos */
export function labelTexture(text, { color = '#fff', font = 'bold 200px Inter, Arial', w = 512, h = 512, sub } = {}) {
  return makeCanvas(w, h, (ctx) => {
    ctx.fillStyle = color
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = font
    ctx.fillText(text, w / 2, h / 2)
    if (sub) {
      ctx.font = 'bold 54px Inter, Arial'
      ctx.fillText(sub, w * 0.76, h * 0.64)
    }
  })
}
