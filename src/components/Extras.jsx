import { useEffect, useRef } from 'react'
import { care, profile, services } from '../content'

/* ── STICKER WALL — die-cut stickers slap onto the page one by one as you
   scroll; grab one and it lifts, tilts with your hand and can be tossed. ── */

function RingSticker() {
  return (
    <svg viewBox="0 0 200 200" className="stk-svg">
      <defs>
        <path id="stk-ring" d="M100,100 m-66,0 a66,66 0 1,1 132,0 a66,66 0 1,1 -132,0" />
      </defs>
      <circle cx="100" cy="100" r="96" fill="#fff" />
      <circle cx="100" cy="100" r="88" fill="var(--paper)" />
      <g className="stk-spin">
        <text className="stk-ring-text" textLength="404" lengthAdjust="spacing">
          <textPath href="#stk-ring" textLength="404" lengthAdjust="spacing">Built by hand · No templates · Made to last ·</textPath>
        </text>
      </g>
      <path d="M100 76 L106 94 L124 94 L110 105 L115 123 L100 112 L85 123 L90 105 L76 94 L94 94 Z" fill="var(--red)" />
    </svg>
  )
}

function Burst({ children }) {
  const pts = []
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2
    const r = i % 2 ? 72 : 96
    pts.push(`${(100 + Math.cos(a) * r).toFixed(1)},${(100 + Math.sin(a) * r).toFixed(1)}`)
  }
  return (
    <svg viewBox="-10 -10 220 220" className="stk-svg">
      <polygon points={pts.join(' ')} fill="var(--ink)" stroke="#fff" strokeWidth="12" strokeLinejoin="round" />
      <text x="100" y="94" className="stk-burst-text">{children[0]}</text>
      <text x="100" y="124" className="stk-burst-text">{children[1]}</text>
    </svg>
  )
}

function Arrow() {
  return (
    <svg viewBox="0 0 220 140" className="stk-svg">
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 30 C 70 10, 150 20, 170 100 M140 82 L172 108 L196 70" stroke="#fff" strokeWidth="30" />
        <path d="M18 30 C 70 10, 150 20, 170 100 M140 82 L172 108 L196 70" stroke="var(--ink)" strokeWidth="9" />
      </g>
    </svg>
  )
}

function Hexagon() {
  return (
    <svg viewBox="0 0 200 220" className="stk-svg">
      <polygon points="100,8 188,58 188,162 100,212 12,162 12,58" fill="var(--ink)" stroke="#fff" strokeWidth="14" strokeLinejoin="round" />
      <text x="100" y="104" className="stk-hex-text">Node</text>
      <text x="100" y="140" className="stk-hex-text">.js</text>
    </svg>
  )
}

export function StickerWall() {
  const sectionRef = useRef(null)

  useEffect(() => {
    const root = sectionRef.current
    const items = [...root.querySelectorAll('.stk')]
    const state = items.map(() => ({ x: 0, y: 0, vx: 0, vy: 0, tilt: 0, held: false }))
    let raf = 0
    let z = 10
    let drag = null
    // the cursor tag says "Drag" until the first grab — after that you know
    items.forEach((el) => { el.dataset.cursor = 'Drag' })

    // Narrow screens: nudge any sticker that hangs off the wall back on (layout box, not transformed)
    const fit = () => {
      const board = items[0]?.offsetParent
      if (!board) return
      const W = board.clientWidth
      items.forEach((el, i) => {
        const over = el.offsetLeft + el.offsetWidth - W
        const under = -el.offsetLeft
        state[i].x = over > 0 ? -over - 4 : under > 0 ? under + 4 : 0
        state[i].y = 0
        apply(el, state[i])
      })
    }

    const apply = (el, s) => {
      el.style.setProperty('--dx', `${s.x.toFixed(1)}px`)
      el.style.setProperty('--dy', `${s.y.toFixed(1)}px`)
      el.style.setProperty('--tilt', `${s.tilt.toFixed(2)}deg`)
    }

    // After a release: glide with friction, tilt eases back. Stops when still.
    const tick = () => {
      raf = 0
      let moving = false
      const box = root.getBoundingClientRect()
      items.forEach((el, i) => {
        const s = state[i]
        if (s.held) { moving = true; return }
        if (Math.abs(s.vx) + Math.abs(s.vy) + Math.abs(s.tilt) < 0.05) return
        s.x += s.vx
        s.y += s.vy
        s.vx *= 0.9
        s.vy *= 0.9
        s.tilt *= 0.86
        // keep it on the wall
        const r = el.getBoundingClientRect()
        if (r.left < box.left && s.vx < 0) s.vx = -s.vx * 0.5
        if (r.right > box.right && s.vx > 0) s.vx = -s.vx * 0.5
        if (r.top < box.top + 60 && s.vy < 0) s.vy = -s.vy * 0.5
        if (r.bottom > box.bottom && s.vy > 0) s.vy = -s.vy * 0.5
        apply(el, s)
        moving = true
      })
      if (moving) raf = requestAnimationFrame(tick)
    }
    const wake = () => { if (!raf) raf = requestAnimationFrame(tick) }

    const down = (e) => {
      const el = e.currentTarget
      const i = items.indexOf(el)
      const s = state[i]
      items.forEach((it) => { delete it.dataset.cursor })
      el.setPointerCapture(e.pointerId)
      el.style.zIndex = String(++z)
      el.classList.add('is-held')
      s.held = true
      s.vx = s.vy = 0
      drag = { i, el, sx: e.clientX - s.x, sy: e.clientY - s.y, lx: e.clientX, ly: e.clientY, lt: performance.now() }
      e.preventDefault()
    }
    const move = (e) => {
      if (drag && e.currentTarget === drag.el) {
        const s = state[drag.i]
        const now = performance.now()
        const dt = Math.max(8, now - drag.lt)
        // velocity in px per frame (~16ms), smoothed
        s.vx = s.vx * 0.5 + ((e.clientX - drag.lx) / dt) * 16 * 0.5
        s.vy = s.vy * 0.5 + ((e.clientY - drag.ly) / dt) * 16 * 0.5
        drag.lx = e.clientX; drag.ly = e.clientY; drag.lt = now
        s.x = e.clientX - drag.sx
        s.y = e.clientY - drag.sy
        s.tilt = Math.max(-22, Math.min(22, s.vx * 1.4))
        apply(drag.el, s)
      }
      // holographic foil follows the pointer
      if (e.currentTarget.classList.contains('stk--holo')) {
        const r = e.currentTarget.getBoundingClientRect()
        e.currentTarget.style.setProperty('--mx', ((e.clientX - r.left) / r.width).toFixed(3))
        e.currentTarget.style.setProperty('--my', ((e.clientY - r.top) / r.height).toFixed(3))
      }
    }
    const up = (e) => {
      if (!drag || e.currentTarget !== drag.el) return
      state[drag.i].held = false
      drag.el.classList.remove('is-held')
      drag = null
      wake()
    }

    items.forEach((el) => {
      el.addEventListener('pointerdown', down)
      el.addEventListener('pointermove', move)
      el.addEventListener('pointerup', up)
      el.addEventListener('pointercancel', up)
    })
    // only spin the ring sticker while the wall is on screen
    fit()
    document.fonts?.ready.then(fit)
    window.addEventListener('resize', fit)
    const io = new IntersectionObserver(([e]) => root.classList.toggle('is-live', e.isIntersecting))
    io.observe(root)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', fit)
      io.disconnect()
      items.forEach((el) => {
        el.removeEventListener('pointerdown', down)
        el.removeEventListener('pointermove', move)
        el.removeEventListener('pointerup', up)
        el.removeEventListener('pointercancel', up)
      })
    }
  }, [])

  // x, y (% of the wall), base rotation, slap order
  const S = (x, y, rot, i, w) => ({ '--x': `${x}%`, '--y': `${y}%`, '--rot': `${rot}deg`, '--a': (0.03 + i * 0.04).toFixed(3), '--w': w })

  return (
    <section ref={sectionRef} className="stickers" data-scene data-view=".stickers-heading" aria-label={care.heading}>
      <div className="scene-pin stickers-pin">
        <h2 className="heading stickers-heading">
          <span className="stickers-line">Things I</span>
          <span className="stickers-line">care about</span>
        </h2>
        <ul className="sr-only">
          {care.values.map((v) => <li key={v}>{v}</li>)}
        </ul>
        <div className="stickers-board" aria-hidden="true">
          <div className="stk stk--ring" style={S(9, 9, -8, 0, '11em')}><RingSticker /></div>
          <div className="stk" style={S(77, 7, 10, 1, '10em')}><Burst>{['Ships', 'fast']}</Burst></div>
          <div className="stk" style={S(5, 57, -7, 2, 'auto')}><span className="stk-pill stk-pill--red">Pixel-perfect</span></div>
          <div className="stk" style={S(37, 8, 6, 3, '10em')}><Arrow /></div>
          <div className="stk stk--peel" style={S(22, 72, 11, 4, 'auto')}>
            <span className="stk-key"><kbd>Ctrl</kbd><b>+</b><kbd>S</kbd></span>
          </div>
          <div className="stk stk--peel" style={S(44, 64, 4, 5, '12em')}>
            <figure className="stk-stamp">
              <span className="stk-stamp-art" aria-hidden="true">
                <i className="stk-stamp-sun" />
                <b>J</b>
                <small>Made in Bengaluru</small>
              </span>
              <figcaption>Shipped</figcaption>
            </figure>
          </div>
          <div className="stk" style={S(73, 43, 8, 6, 'auto')}>
            <span className="stk-pill stk-pill--smile"><i>:)</i>Clean code</span>
          </div>
          <div className="stk stk--holo stk--peel" style={S(66, 74, -5, 7, 'auto')}>
            <span className="stk-holo">Angular + Next.js</span>
          </div>
          <div className="stk" style={S(88, 63, -10, 8, '7em')}><Hexagon /></div>
          <div className="stk" style={S(2, 32, 5, 9, 'auto')}><span className="stk-pill stk-pill--ink">Accessible by default</span></div>
        </div>
      </div>
    </section>
  )
}

/* ── SERVICES RECEIPT — a thermal printer feeds out the offer as you
   scroll, and a rubber stamp slams down on it at the end. ─────────────── */
const BARS = [3, 1, 2, 1, 1, 3, 2, 1, 3, 1, 1, 2, 3, 1, 2, 2, 1, 3, 1, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 1, 3, 1, 2, 2, 1, 1, 3]

export function Receipt() {
  return (
    <section id="services" className="receipt-scene" data-scene data-view=".receipt-heading" data-dark="0,1" aria-label={services.heading}>
      <div className="scene-pin receipt-pin">
        <div className="receipt-copy">
          <h2 className="heading heading--xl receipt-heading">{services.heading}</h2>
          <p className="lead receipt-intro">{services.intro}</p>
        </div>
        <div className="printer">
          <div className="printer-slot" aria-hidden="true"><span /></div>
          <div className="receipt-feed">
            <div className="receipt">
              <p className="rc-center rc-strong">{profile.name.toUpperCase()}</p>
              <p className="rc-center">{profile.role} · {profile.location}</p>
              <p className="rc-rule" aria-hidden="true" />
              <ul className="rc-items">
                {services.items.map((it) => (
                  <li key={it.name}>
                    <span>{it.name}</span>
                    <span className="rc-leader" aria-hidden="true" />
                    <span>{it.value}</span>
                  </li>
                ))}
              </ul>
              <p className="rc-rule" aria-hidden="true" />
              <p className="rc-small">Always included</p>
              <ul className="rc-included">
                {services.included.map((x) => <li key={x}>+ {x}</li>)}
              </ul>
              <p className="rc-rule" aria-hidden="true" />
              <a className="rc-total" href="#contact">
                <span>Total</span>
                <span className="rc-leader" aria-hidden="true" />
                <span>Let's talk →</span>
              </a>
              <div className="rc-barcode" aria-hidden="true">
                {BARS.map((w, i) => <i key={i} style={{ width: w * 2 + 'px', marginRight: ((i * 7) % 3) + 1 + 'px' }} />)}
              </div>
              <p className="rc-center rc-small">Thank you for scrolling</p>
              <span className="rc-stamp">{services.stamp}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
