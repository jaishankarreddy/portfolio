import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { about, profile, skills } from '../content'
import { store, subscribe } from '../scrollStore'
import { SKILL_ICONS, SKILL_MARKS } from '../skillIcons'

/** Words that brighten one by one as --q passes their threshold. [Name]
 *  marks a tool: a pen line is drawn under it as it brightens. */
function Words({ text, from, to }) {
  const tokens = text.match(/\[[^\]]+\]\S*|\S+/g) || []
  return tokens.map((w, i) => {
    const tool = /^\[([^\]]+)\](.*)$/.exec(w)
    return (
      <span key={i} className="w" style={{ '--a': (from + ((to - from) * i) / tokens.length).toFixed(3) }}>
        {tool ? <><span className="w-tool">{tool[1]}</span>{tool[2]}</> : w}{' '}
      </span>
    )
  })
}

/**
 * Odometer: each digit is a strip 0–9 0–9 that rolls up to its value as --q
 * passes --a (two turns, so it visibly spins rather than nudging).
 */
const DIGITS = '01234567890123456789' // one text node: the column breaks it one digit per line

function Odometer({ value, a }) {
  let k = 0
  return (
    <span className="odo">
      <span className="sr-only">{value}</span>
      {[...value].map((ch, i) =>
        /\d/.test(ch) ? (
          <span key={i} className="odo-d" aria-hidden="true">
            <span className="odo-sizer">{ch}</span>
            <span className="odo-col" style={{ '--t': Number(ch) + 10, '--a': (a + k++ * 0.04).toFixed(3) }}>
              {DIGITS}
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

/* ── SKILLS — a plain section of its own after About: every tool in a
   clean list by group (logo, name, one line on what it is). Pointing at
   one, or tapping it, pins a paper slip with how I use it. ────────── */
const CARD_W = 320

function SkillMark({ name }) {
  const icon = SKILL_ICONS[name]
  return (
    <span className="skl-mark" aria-hidden="true">
      {icon ? <svg viewBox="0 0 24 24"><path d={icon.path} /></svg> : <b>{SKILL_MARKS[name] || name.slice(0, 3)}</b>}
    </span>
  )
}

function HowCard({ at }) {
  const ref = useRef(null)
  // under the row if the slip fits on screen there, else above it
  useLayoutEffect(() => {
    const card = ref.current
    if (!card) return
    const h = card.offsetHeight
    const up = at.vy + at.h + 12 + h > window.innerHeight - 12 && at.vy - 12 - h > 72
    card.style.top = `${Math.round(up ? at.y - 12 - h : at.y + at.h + 12)}px`
    card.dataset.side = up ? 'above' : 'below'
  }, [at])
  return (
    <div ref={ref} id="skl-how" role="tooltip" className="skc" style={{ left: `${at.x}px`, top: `${at.y + at.h + 12}px` }}>
      <p className="skc-label">How I use it</p>
      <p className="skc-how">{at.how}</p>
    </div>
  )
}

function Skills() {
  const sectionRef = useRef(null)
  const [active, setActive] = useState(null)
  // touch: a tap anywhere but a tool puts the slip away
  useEffect(() => {
    if (!active) return
    const off = (e) => { if (e.pointerType !== 'mouse' && !e.target.closest?.('.skl-item')) setActive(null) }
    document.addEventListener('pointerdown', off)
    return () => document.removeEventListener('pointerdown', off)
  }, [active])
  const show = (e, item) => {
    const sec = sectionRef.current
    const row = e.currentTarget.getBoundingClientRect()
    const box = sec.getBoundingClientRect()
    const name = e.currentTarget.querySelector('.skl-name').getBoundingClientRect()
    const w = Math.min(CARD_W, sec.clientWidth - 32)
    setActive({
      name: item.name,
      how: item.how,
      x: Math.max(16, Math.min(name.left - box.left, sec.clientWidth - w - 16)),
      y: row.top - box.top,
      h: row.height,
      vy: row.top,
    })
  }
  return (
    <section id="skills" ref={sectionRef} className="skl" data-view=".skl-in" aria-label={skills.heading}>
      <div className="skl-head skl-in" style={{ '--a': 0.3 }}>
        <h2 className="heading skl-heading">{skills.heading}</h2>
        <p className="skl-intro">{skills.intro}</p>
      </div>
      <div className="skl-groups" onPointerLeave={(e) => e.pointerType === 'mouse' && setActive(null)}>
        {skills.groups.map((g, gi) => (
          <div key={g.label} className="skl-group skl-in" style={{ '--a': (0.4 + gi * 0.07).toFixed(2) }}>
            <h3 className="skl-label">{g.label}</h3>
            <ul className="skl-list">
              {g.items.map((it) => (
                <li key={it.name}>
                  <button
                    type="button"
                    className={`skl-item${active?.name === it.name ? ' is-on' : ''}`}
                    aria-describedby={active?.name === it.name ? 'skl-how' : undefined}
                    onPointerEnter={(e) => e.pointerType === 'mouse' && show(e, it)}
                    // keyboard focus only: a tap also focuses, and its click would then toggle the slip shut
                    onFocus={(e) => e.currentTarget.matches(':focus-visible') && show(e, it)}
                    onBlur={() => setActive(null)}
                    onKeyDown={(e) => e.key === 'Escape' && setActive(null)}
                    onClick={(e) => (active?.name === it.name && e.nativeEvent.pointerType !== 'mouse' ? setActive(null) : show(e, it))}
                  >
                    <SkillMark name={it.name} />
                    <span className="skl-name">{it.name}</span>
                    <span className="skl-what">{it.what}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {active && <HowCard key={active.name} at={active} />}
    </section>
  )
}

/* Stack timeline, in screens scrolled into the section. Both sheets are
   sticky, so About simply scrolls up over the name at scroll speed (the
   first screen), then stays while its copy reads in. The Skills section
   after the stack is pulled up one screen, so from HOLD on it scrolls up
   over About the same way. */
const HOLD = 1.6 // About stays until here, then Skills starts coming up
const LEN = 1 + HOLD // the stack's scroll length (its height less one screen)
const ABOUT_Q = [0.3, 1.4] // About's copy reads in as it rises and lands
// while About is under the header (p = screens / LEN, for scrollStore)
const UNDER_ABOUT = `${(0.95 / LEN).toFixed(3)},${((HOLD + 0.95) / LEN).toFixed(3)}`
const REST = 520, BOLD = 700 // variable weight of a letter at rest / at full swell
const WAVE_MS = 1500

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)
const seg = (p, [a, b]) => clamp01((p - a) / (b - a))
const ease = (t) => t * t * (3 - 2 * t)

/**
 * HERO STACK — two sticky sheets: the name, then About scrolls up over it;
 * then the Skills section comes up over About. Nothing here moves them;
 * this only reads About's copy in and swells the name's letters near the
 * cursor (a wave on touch).
 */
export default function Hero() {
  const sectionRef = useRef(null)
  const r = { hero: useRef(null), aboutCopy: useRef(null), name: useRef(null) }

  useEffect(() => {
    const section = sectionRef.current
    const hero = r.hero.current
    const reveals = [{ el: r.aboutCopy.current, range: ABOUT_Q, last: -1 }]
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
    <>
      <section
        id="hero"
        ref={sectionRef}
        className="stack"
        data-scene="quiet"
        data-dark={UNDER_ABOUT}
        aria-label={`${profile.name} — ${profile.role}`}
      >
        {/* where the menu lands: About in place with its copy read in */}
        <span id="about" className="anchor" style={{ top: '130vh' }} />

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
        <div className="stack-hold" style={{ height: `${HOLD * 100}vh` }} aria-hidden="true" />
      </section>

      {/* then Skills, a section of its own, comes up over About */}
      <Skills />
    </>
  )
}
