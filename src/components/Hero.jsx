import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { about, profile, skills } from '../content'
import { store, subscribe } from '../scrollStore'
import { SKILL_ICONS } from '../skillIcons'

/** Words that brighten one by one as --q passes their threshold */
function Words({ text, from, to }) {
  const tokens = text.split(/\s+/)
  return tokens.map((w, i) => (
    <span key={i} className="w" style={{ '--a': (from + ((to - from) * i) / tokens.length).toFixed(3) }}>
      {w}{' '}
    </span>
  ))
}

/**
 * Odometer: each digit is a strip 0–9 0–9 that rolls up to its value as --q
 * passes --a (two turns, so it visibly spins rather than nudging).
 */
function Odometer({ value, a }) {
  let k = 0
  return (
    <span className="odo" aria-label={value}>
      {[...value].map((ch, i) =>
        /\d/.test(ch) ? (
          <span key={i} className="odo-d" aria-hidden="true">
            <span className="odo-sizer">{ch}</span>
            <span className="odo-col" style={{ '--t': Number(ch) + 10, '--a': (a + k++ * 0.04).toFixed(3) }}>
              {Array.from({ length: 20 }, (_, d) => <span key={d}>{d % 10}</span>)}
            </span>
          </span>
        ) : (
          <span key={i} aria-hidden="true">{ch}</span>
        ),
      )}
    </span>
  )
}

/* ── INK NAME — flat, solid letters. Each letter is its own tspan so the
   cursor can swell the ones near it (variable font weight: the letters
   respace as they thicken). Hero.jsx sizes it and drives the weights. ── */
function InkName({ first, last, svgRef }) {
  const line = (word, cls) => (
    <text className={`nm-t ${cls}`} x="0" y="0">
      {[...word].map((ch, i) => <tspan key={i}>{ch}</tspan>)}
    </text>
  )
  return (
    <svg className="nm" ref={svgRef} aria-hidden="true">
      {line(first, 'nm-t--a')}
      {line(last, 'nm-t--b')}
    </svg>
  )
}

/* ── SKILLS — one sentence; the tools in it are underlined like a marked-up
   page. Pointing at one pins a small paper card to it: logo, what kind of
   tool it is, and how I use it. ─────────────────────────────── */
const TOOL = Object.fromEntries(skills.groups.flatMap((g) => g.items.map((it) => [it.name, { ...it, group: g.label }])))
const SENTENCE = (() => {
  const parts = skills.sentence.split(/(\[[^\]]+\])/).filter(Boolean)
  const tools = parts.filter((t) => t[0] === '[').length
  let n = 0
  return parts.map((t) =>
    t[0] === '[' ? { tool: t.slice(1, -1), a: 0.12 + (n++ / Math.max(1, tools - 1)) * 0.62 } : { text: t },
  )
})()
const CARD_W = 320

function ToolLogo({ name }) {
  const icon = SKILL_ICONS[name]
  return (
    <span className="skc-logo" aria-hidden="true">
      {icon ? (
        <svg viewBox="0 0 24 24"><path d={icon.path} /></svg>
      ) : (
        <b>{name.split(' ').pop().slice(0, 4)}</b>
      )}
    </span>
  )
}

function ToolCard({ at }) {
  const info = TOOL[at.tool] || {}
  const ref = useRef(null)
  // Place the slip where it fits inside the sheet: above the word if there is
  // room under the header, else below it, else clamped to the roomier side.
  useLayoutEffect(() => {
    const card = ref.current
    const parent = card?.offsetParent
    const sks = card?.closest('.sks')
    const root = card?.closest('.sks-root')
    if (!card || !parent || !sks || !root) return
    const py = parent.getBoundingClientRect().top
    const minY = sks.getBoundingClientRect().top - py
    const maxY = root.getBoundingClientRect().bottom - 14 - py
    const h = card.offsetHeight
    const above = at.y - 12 - h
    const below = at.y + at.h + 12
    let top, side
    if (above >= minY) { top = above; side = 'above' }
    else if (below + h <= maxY) { top = below; side = 'below' }
    else {
      side = at.y - minY > maxY - (at.y + at.h) ? 'above' : 'below'
      top = Math.max(minY, Math.min(maxY - h, side === 'above' ? above : below))
    }
    card.style.top = `${Math.round(top)}px`
    card.dataset.side = side
  }, [at])
  return (
    <div
      ref={ref}
      className="skc"
      style={{ left: `${at.x}px`, top: `${at.y}px` }}
    >
      <div className="skc-head">
        <ToolLogo name={at.tool} />
        <div>
          <p className="skc-name">{at.tool}</p>
          <p className="skc-group">{info.group}</p>
        </div>
      </div>
      {info.what && <p className="skc-what">{info.what}</p>}
      {info.how && (
        <div className="skc-body">
          <p className="skc-label">How I use it</p>
          <p className="skc-how">{info.how}</p>
        </div>
      )}
    </div>
  )
}

function SkillsSheet({ active, setActive }) {
  // touch: a tap anywhere but a tool puts the card away
  useEffect(() => {
    if (!active) return
    const off = (e) => { if (e.pointerType !== 'mouse' && !e.target.closest?.('.sks-tool')) setActive(null) }
    document.addEventListener('pointerdown', off)
    return () => document.removeEventListener('pointerdown', off)
  }, [active, setActive])
  const show = (e, tool) => {
    const el = e.currentTarget
    const box = el.offsetParent
    setActive({
      tool,
      x: Math.max(0, Math.min(el.offsetLeft, (box?.clientWidth || 0) - CARD_W)),
      y: el.offsetTop,
      h: el.offsetHeight,
    })
  }
  return (
    <div className="sks">
      <div className="sks-head rv" style={{ '--a': 0 }}>
        <h2 className="heading sks-heading">{skills.heading}</h2>
        <p className="sks-hint">Point at a tool to read more</p>
      </div>
      <div className="sks-text rv" style={{ '--a': 0.04 }} onPointerLeave={(e) => e.pointerType === 'mouse' && setActive(null)}>
        {SENTENCE.map((t, i) =>
          t.text ? (
            <span key={i}>{t.text}</span>
          ) : (
            <button
              key={i}
              type="button"
              className={`sks-tool${active?.tool === t.tool ? ' is-on' : ''}`}
              style={{ '--a': t.a.toFixed(3) }}
              onPointerEnter={(e) => e.pointerType === 'mouse' && show(e, t.tool)}
              // keyboard focus only: a tap also focuses, and its click would then toggle the card shut
              onFocus={(e) => e.currentTarget.matches(':focus-visible') && show(e, t.tool)}
              onClick={(e) => (active?.tool === t.tool && e.nativeEvent.pointerType !== 'mouse' ? setActive(null) : show(e, t.tool))}
            >
              {t.tool}
            </button>
          ),
        )}
        {active && <ToolCard key={active.tool} at={active} />}
      </div>
    </div>
  )
}

/* Stack timeline, in screens scrolled into the section. The sheets are
   sticky, so each one simply scrolls up over the last at scroll speed:
   About covers the name over the first screen, holds while its copy reads
   in, then Skills covers About the same way and holds. */
const HOLD_ABOUT = 0.7
const HOLD_SKILLS = 0.6
const LEN = 2 + HOLD_ABOUT + HOLD_SKILLS // the section's scroll length (its height less one screen)
const ABOUT_Q = [0.3, 1.4] // About's copy reads in as it rises and lands
const SKILLS_Q = [1.3 + HOLD_ABOUT, 2.4 + HOLD_ABOUT]
// while About is under the header (p = screens / LEN, for scrollStore)
const UNDER_ABOUT = `${(0.95 / LEN).toFixed(3)},${((1.95 + HOLD_ABOUT) / LEN).toFixed(3)}`
const REST = 520, BOLD = 700 // variable weight of a letter at rest / at full swell
const WAVE_MS = 1500

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)
const seg = (p, [a, b]) => clamp01((p - a) / (b - a))
const ease = (t) => t * t * (3 - 2 * t)

/**
 * HERO STACK — three sticky sheets: the name, then About scrolls up over
 * it, then Skills over About. Nothing here moves them; this only reads the
 * copy in and swells the name's letters near the cursor (a wave on touch).
 */
export default function Hero() {
  const sectionRef = useRef(null)
  const r = { hero: useRef(null), aboutCopy: useRef(null), skills: useRef(null), name: useRef(null) }
  const [active, setActive] = useState(null)

  useEffect(() => {
    const section = sectionRef.current
    const hero = r.hero.current
    const reveals = [
      { el: r.aboutCopy.current, range: ABOUT_Q, last: -1 },
      { el: r.skills.current, range: SKILLS_Q, last: -1 },
    ]
    const reduced = store.reducedMotion
    const fine = window.matchMedia('(pointer: fine)').matches
    let vh = 1, top = 0, raf = 0, visible = false
    let ptr = null // pointer, client coordinates
    let wave = null // { t0, from, to } in name (svg) x units
    let waveTimer = 0

    // the name spans the sheet: line one fills the width, line two sits
    // right-aligned under it (stacked left on narrow screens)
    const nm = { svg: r.name.current, S: 100, W: 1, chars: [] }
    const fitName = () => {
      const svg = nm.svg
      const texts = [...svg.querySelectorAll('text')]
      texts.forEach((t) => t.setAttribute('font-size', '100'))
      const [wa, wb] = texts.map((t) => t.getComputedTextLength())
      const avail = svg.parentElement.clientWidth
      const narrow = avail < 700
      const S = Math.min((avail * 0.965 * 100) / Math.max(1, narrow ? Math.max(wa, wb) : wa), window.innerHeight * (narrow ? 0.2 : 0.3))
      const y1 = S * 0.74, y2 = y1 + S * 0.84
      texts.forEach((t, i) => {
        t.setAttribute('font-size', S.toFixed(1))
        t.setAttribute('y', (i ? y2 : y1).toFixed(1))
        if (i) {
          t.setAttribute('x', narrow ? '0' : avail.toFixed(1))
          t.setAttribute('text-anchor', narrow ? 'start' : 'end')
        }
      })
      const h = Math.ceil(y2 + S * 0.2)
      svg.setAttribute('width', avail)
      svg.setAttribute('height', h)
      svg.setAttribute('viewBox', `0 0 ${avail} ${h}`)
      nm.S = S
      nm.W = avail
      // every letter's centre, for the distance to the cursor
      nm.chars = texts.flatMap((t) => [...t.querySelectorAll('tspan')].map((el, i) => {
        const e = t.getExtentOfChar(i)
        return { el, cx: e.x + e.width / 2, cy: e.y + e.height / 2, w: 0, set: -1 }
      }))
    }

    const measure = () => {
      fitName()
      vh = window.innerHeight || 1
      top = section.getBoundingClientRect().top + window.scrollY
      wake()
    }

    const tick = (now) => {
      raf = 0
      if (!visible) return
      const s = (store.scrollY - top) / vh // screens scrolled into the stack
      let moving = false
      // read before any write this frame. The name answers the cursor only
      // above About's rising edge (it sits (1 - s) screens down).
      const near = ptr && s < 1 && ptr[1] < (1 - s) * vh
      const nameOn = !reduced && nm.chars.length > 0 && (wave || near || nm.chars.some((c) => c.w > 0))
      const box = nameOn ? nm.svg.getBoundingClientRect() : null

      for (const rv of reveals) {
        const q = Math.round(seg(s, rv.range) * 1000) / 1000
        if (q !== rv.last) { rv.el.style.setProperty('--q', String(q)); rv.last = q }
      }

      // the name: letters near the cursor (or under a passing wave) swell
      if (nameOn) {
        const k = box.width / nm.W || 1
        const S = nm.S
        const px = near ? (ptr[0] - box.left) / k : null
        const py = near ? (ptr[1] - box.top) / k : 0
        let wx = null
        if (wave) {
          const t = (now - wave.t0) / WAVE_MS
          if (t >= 1) wave = null
          else { wx = wave.from + (wave.to - wave.from) * ease(t); moving = true }
        }
        for (const c of nm.chars) {
          let t = 0
          if (px !== null) {
            const d = Math.hypot(px - c.cx, (py - c.cy) * 1.25) / S
            t = clamp01(1 - d / 1.15)
          }
          if (wx !== null) t = Math.max(t, clamp01(1 - Math.abs(wx - c.cx) / (S * 0.9)))
          t = t * t * (3 - 2 * t)
          c.w += (t - c.w) * 0.16
          if (Math.abs(t - c.w) > 0.003) moving = true
          else c.w = t
          const wt = Math.round(REST + c.w * (BOLD - REST))
          if (wt !== c.set) { c.el.style.fontWeight = wt === REST ? '' : String(wt); c.set = wt }
        }
      }
      if (moving) raf = requestAnimationFrame(tick)
    }
    function wake() { if (!raf && visible) raf = requestAnimationFrame(tick) }

    const sweep = (fromX) => {
      const S = nm.S
      const from = fromX ?? -S
      const to = fromX == null ? nm.W + S : (fromX < nm.W / 2 ? nm.W + S : -S)
      wave = { t0: performance.now(), from, to }
      wake()
    }
    // touch screens have no hover: a slow wave every few seconds while the
    // name is on screen, and one from wherever it is tapped
    const scheduleWave = () => {
      clearTimeout(waveTimer)
      if (fine || reduced) return
      waveTimer = setTimeout(() => {
        if (visible && store.scrollY - top < vh * 0.3) sweep()
        scheduleWave()
      }, 6500)
    }
    const onTap = (e) => {
      if (e.pointerType === 'mouse' || reduced) return
      const box = nm.svg.getBoundingClientRect()
      sweep((e.clientX - box.left) / (box.width / nm.W || 1))
    }

    // one wave once the loader lifts, so the name shows it is alive
    let introTimer = 0
    const intro = () => { if (!reduced) introTimer = setTimeout(() => sweep(), 1500) }
    const mo = new MutationObserver(() => {
      if (document.documentElement.classList.contains('is-ready')) { mo.disconnect(); intro() }
    })
    if (document.documentElement.classList.contains('is-ready')) intro()
    else mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })

    const onMove = (e) => {
      if (!visible) return
      ptr = [e.clientX, e.clientY]
      wake()
    }
    const onLeave = () => { ptr = null; wake() }

    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake() })
    io.observe(section)
    const unsub = subscribe(wake)
    measure()
    document.fonts?.ready.then(measure)
    window.addEventListener('resize', measure)
    if (fine) {
      window.addEventListener('pointermove', onMove, { passive: true })
      document.documentElement.addEventListener('pointerleave', onLeave)
    } else {
      hero.addEventListener('pointerdown', onTap)
      scheduleWave()
    }
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(waveTimer)
      clearTimeout(introTimer)
      mo.disconnect()
      io.disconnect()
      unsub()
      window.removeEventListener('resize', measure)
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      hero.removeEventListener('pointerdown', onTap)
    }
    // refs are stable
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const [first, ...rest] = profile.name.split(' ')
  const last = rest.join(' ')
  return (
    <section
      id="hero"
      ref={sectionRef}
      className="stack"
      data-scene="quiet"
      data-dark={UNDER_ABOUT}
      data-light={UNDER_ABOUT}
      aria-label={`${profile.name} — ${profile.role}`}
    >
      {/* where the menu lands: each sheet in place with its copy read in */}
      <span id="about" className="anchor" style={{ top: '130vh' }} />
      <span id="skills" className="anchor" style={{ top: `${Math.round((2.3 + HOLD_ABOUT) * 100)}vh` }} />

      {/* the name */}
      <div className="sheet sheet--hero" ref={r.hero}>
        <div className="mh">
          <h1 className="sr-only">{profile.name}, {profile.role}</h1>
          <p className="mh-meta" aria-hidden="true">{profile.role}<br />{profile.location}</p>
          <InkName first={first} last={last} svgRef={r.name} />
        </div>
      </div>

      {/* About scrolls up over it, then stays while its copy reads in */}
      <div className="sheet sheet--about">
        <div className="about-sheet" ref={r.aboutCopy}>
          <div className="about-copy">
            <h2 className="heading rv" style={{ '--a': 0.02 }}>{about.heading}</h2>
            <p className="manifesto">
              <Words text={about.manifesto} from={0.1} to={0.7} />
            </p>
          </div>
          <dl className="stats">
            {about.stats.map((s, i) => (
              <div key={s.label} className="stat rv" style={{ '--a': 0.45 + i * 0.08 }}>
                <dt className="stat-value"><Odometer value={s.value} a={0.45 + i * 0.08} /></dt>
                <dd className="stat-label">{s.label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <div className="stack-hold" style={{ height: `${HOLD_ABOUT * 100}vh` }} aria-hidden="true" />

      {/* then Skills over About */}
      <div className="sheet sheet--skills">
        <div className="sks-root" ref={r.skills}>
          <SkillsSheet active={active} setActive={setActive} />
        </div>
      </div>
      <div className="stack-hold" style={{ height: `${HOLD_SKILLS * 100}vh` }} aria-hidden="true" />
    </section>
  )
}
