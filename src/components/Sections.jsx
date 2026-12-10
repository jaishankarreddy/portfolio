import { Fragment, useEffect, useRef, useState } from 'react'
import { contact, experience, process, profile, skills, work } from '../content'
import { scrollToId, store, subscribe } from '../scrollStore'
import { GithubIcon, LinkedinIcon } from './Icons'
import { SKILL_ICONS } from '../skillIcons'

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)

/** Splits text into characters that assemble in 3D as --q (or --p) passes each one */
function Letters({ text, from = 0.1, step = 0.012, className = 'lh-char' }) {
  let k = 0
  // The space sits between the word spans: inside an inline-block it would collapse
  return text.split(' ').map((word, wi, arr) => (
    <Fragment key={wi}>
      <span className="lh-word" aria-hidden="true">
        {[...word].map((ch, ci) => (
          <span key={ci} className={className} style={{ '--a': (from + k++ * step).toFixed(3) }}>{ch}</span>
        ))}
      </span>
      {wi < arr.length - 1 ? ' ' : null}
    </Fragment>
  ))
}

function SkillIcon({ name }) {
  const icon = SKILL_ICONS[name]
  if (!icon) return <span className="skill-icon" aria-hidden="true" />
  return (
    <span className="skill-icon" style={{ '--brand': icon.color }} aria-hidden="true">
      <svg viewBox="0 0 24 24">
        {icon.stroke ? (
          <path d={icon.path} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <path d={icon.path} fill="currentColor" />
        )}
      </svg>
    </span>
  )
}

const SKILL_ITEMS = skills.groups.flatMap((g) => g.items.map((name) => ({ name, group: g.label })))

export function Skills() {
  const sectionRef = useRef(null)
  const ringRef = useRef(null)

  // The drum is driven from JS: per-item cos() in CSS restyled ~20 items
  // every frame. Here each item is written only when its value changes.
  useEffect(() => {
    const section = sectionRef.current
    const ring = ringRef.current
    const items = [...ring.children]
    const n = items.length
    const step = 360 / n
    const last = items.map(() => ({ o: -1, h: -1 }))
    let top = 0, len = 1, raf = 0, visible = false, lastRot = NaN
    const measure = () => {
      top = section.getBoundingClientRect().top + window.scrollY
      len = Math.max(1, section.offsetHeight - window.innerHeight)
      lastRot = NaN
      wake()
    }
    const tick = () => {
      raf = 0
      if (!visible) return
      const p = clamp01((store.scrollY - top) / len)
      const rot = clamp01((p - 0.03) / 0.72) * (n - 1) * step
      if (rot === lastRot) return
      lastRot = rot
      ring.style.transform = `translateZ(-3.1em) rotateX(${rot.toFixed(2)}deg)`
      for (let i = 0; i < n; i++) {
        const raw = Math.cos(((rot - i * step) * Math.PI) / 180)
        const c = Math.max(0, raw)
        // past ~100° an item faces away (backface-hidden): drop it from compositing
        const o = raw < -0.17 ? 0 : Math.round((0.1 + 0.9 * c * c * c) * 100) / 100
        const h = Math.round(clamp01((c - 0.94) * 16.6) * 50) / 50
        const L = last[i]
        if (o !== L.o) {
          items[i].style.opacity = String(o)
          if ((o === 0) !== (L.o === 0)) items[i].style.visibility = o === 0 ? 'hidden' : ''
          L.o = o
        }
        if (h !== L.h) { items[i].style.setProperty('--hot', String(h)); L.h = h }
      }
    }
    function wake() { if (!raf && visible) raf = requestAnimationFrame(tick) }
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake() })
    io.observe(section)
    const unsub = subscribe(wake)
    measure()
    window.addEventListener('resize', measure)
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      unsub()
      window.removeEventListener('resize', measure)
    }
  }, [])

  return (
    <section
      ref={sectionRef}
      id="skills"
      className="skills2"
      style={{ '--n': SKILL_ITEMS.length, '--step': `${360 / SKILL_ITEMS.length}deg` }}
      data-view=".skills2-copy"
     
      aria-label="Skills"
    >
      <div className="scene-pin skills2-pin">
        <div className="skills2-copy">
          <h2 className="heading heading--xl">
            <Letters text={skills.heading} from={0.02} step={0.01} />
          </h2>
          <p className="lead skills2-intro">{skills.intro}</p>
          <ul className="sr-only">
            {SKILL_ITEMS.map((it) => <li key={it.name}>{it.name}</li>)}
          </ul>
        </div>
        <div className="drum" aria-hidden="true">
          <ul className="drum-ring" ref={ringRef}>
            {SKILL_ITEMS.map((it, i) => (
              <li key={it.name} className="drum-item" style={{ '--i': i }}>
                <SkillIcon name={it.name} />
                <span className="drum-name">{it.name}</span>
                <span className="drum-group">{it.group}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

const BUILD_LINES = [
  { text: 'export function YourWebsite() {' },
  { text: '  return (' },
  { text: '    <Site domain="yourbrand.com">', part: 'frame' },
  { text: '      <Nav links={["Work", "About", "Contact"]} />', part: 'nav' },
  { text: '      <Hero title="Your idea, live." />', part: 'hero' },
  { text: '      <Features count={3} />', part: 'feats' },
  { text: '      <Contact form />', part: 'cta' },
  { text: '    </Site>' },
  { text: '  )' },
  { text: '}' },
]
const LINE_FROM = 0.1
const LINE_STEP = 0.058
const COMPILE_AT = LINE_FROM + BUILD_LINES.length * LINE_STEP + 0.04
const PART_AT = Object.fromEntries(
  BUILD_LINES.map((l, i) => [l.part, LINE_FROM + i * LINE_STEP + 0.045]).filter(([k]) => k),
)

const TOKEN = /("[^"]*"|\b(?:export|function|return)\b|<\/?[A-Za-z0-9]+|\/?>|[{}()])/
function tokenClass(t) {
  if (t[0] === '"') return 'c-str'
  if (/^(export|function|return)$/.test(t)) return 'c-kw'
  if (t[0] === '<' || t === '>' || t === '/>') return 'c-tag'
  if (/^[{}()]$/.test(t)) return 'c-pun'
  return undefined
}

/* ── LIVE BUILD — the code types itself out and the website it describes
   assembles beside it: wireframe first, then it compiles and goes live. ── */
export function LiveBuild() {
  return (
    <section className="livebuild" data-scene data-view=".livebuild-heading" aria-label="Code becomes interface">
      <div className="scene-pin livebuild-pin">
        <h2 className="heading heading--xl livebuild-heading">
          <Letters text="Code becomes interface" from={0.02} step={0.018} />
        </h2>
        <div className="livebuild-grid">
          <pre className="editor" aria-hidden="true">
            {BUILD_LINES.map((l, i) => (
              <span key={i} className="code-line" style={{ '--a': (LINE_FROM + i * LINE_STEP).toFixed(3), '--len': l.text.length }}>
                <span className="code-no">{i + 1}</span>
                <span className="code-typed">
                  {l.text.split(TOKEN).filter(Boolean).map((t, k) => (
                    <span key={k} className={tokenClass(t)}>{t}</span>
                  ))}
                </span>
                <i className="code-caret" />
              </span>
            ))}
          </pre>
          <div className="build-stage" style={{ '--done': COMPILE_AT.toFixed(3) }} aria-hidden="true">
            <article className="build-card site" style={{ '--a': PART_AT.frame.toFixed(3) }}>
              <div className="site-bar">
                <span className="site-dots"><i /><i /><i /></span>
                <span className="site-url">
                  <span className="site-lock" />yourbrand.com
                </span>
                <span className="site-state">
                  <span className="site-state-a">Building…</span>
                  <span className="site-state-b">Live</span>
                </span>
              </div>
              <div className="site-page">
                <nav className="build-part site-nav" style={{ '--a': PART_AT.nav.toFixed(3) }}>
                  <b>yourbrand</b>
                  <span>Work</span><span>About</span><span>Contact</span>
                </nav>
                <div className="build-part site-hero" style={{ '--a': PART_AT.hero.toFixed(3) }}>
                  <p className="site-title">Your idea, live.</p>
                  <i className="site-line" /><i className="site-line site-line--short" />
                  <span className="site-btn">Get started</span>
                </div>
                <div className="build-part site-feats" style={{ '--a': PART_AT.feats.toFixed(3) }}>
                  {[0, 1, 2].map((k) => (
                    <span key={k} className="site-feat" style={{ '--k': k }}>
                      <i className="site-ico" /><i className="site-line" /><i className="site-line site-line--short" />
                    </span>
                  ))}
                </div>
                <div className="build-part site-form" style={{ '--a': PART_AT.cta.toFixed(3) }}>
                  <span className="site-input">you@company.com</span>
                  <span className="site-btn">Send</span>
                </div>
              </div>
            </article>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ── WORK PORTAL — an ink panel rises with a giant "Work"; the camera dives
   through the hole in the "o" and lands in the dark gallery. ───────────── */
export function WorkPortal() {
  const sectionRef = useRef(null)
  const wordRef = useRef(null)
  const oRef = useRef(null)
  const probeRef = useRef(null)

  useEffect(() => {
    const section = sectionRef.current
    const word = wordRef.current
    let top = 0, len = 1, cx = 0, cy = 0
    let raf = 0, visible = false, lastKey = ''
    const reduced = store.reducedMotion

    const measure = () => {
      word.style.transform = ''
      const vh = window.innerHeight
      top = section.getBoundingClientRect().top + window.scrollY
      len = Math.max(1, section.offsetHeight - vh)
      // centre of the "o" counter, from the glyph's own ink box
      const o = oRef.current
      const cs = getComputedStyle(o)
      const ctx = document.createElement('canvas').getContext('2d')
      ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
      const m = ctx.measureText('o')
      // layout offsets, not rects: the letters may be mid-rise (transformed)
      const base = probeRef.current.offsetTop
      const asc = m.actualBoundingBoxAscent, desc = m.actualBoundingBoxDescent
      cx = o.offsetLeft + (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2
      cy = base - (asc - desc) / 2
      word.style.transformOrigin = `${cx.toFixed(1)}px ${cy.toFixed(1)}px`
      lastKey = ''
      wake()
    }

    const tick = () => {
      raf = 0
      if (!visible) return
      const p = clamp01((store.scrollY - top) / len)
      // zoom through the black counter of the "o"; fully black by p≈0.33, when Work (black) starts rising over the tail
      const z = clamp01((p - 0.03) / 0.36)
      const key = p.toFixed(4)
      if (key === lastKey) return
      lastKey = key
      const s = reduced ? 1 : Math.exp(Math.log(240) * z * z)
      word.style.transform = s > 1.0001 ? `scale(${s.toFixed(4)})` : ''
      word.style.opacity = reduced ? String(1 - clamp01((p - 0.3) / 0.3)) : ''
    }
    function wake() {
      if (!raf && visible) raf = requestAnimationFrame(tick)
    }

    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake() }, { rootMargin: '10% 0px' })
    io.observe(section)
    const unsub = subscribe(wake)
    measure()
    document.fonts?.ready.then(measure)
    window.addEventListener('resize', measure)
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      unsub()
      window.removeEventListener('resize', measure)
    }
  }, [])

  return (
    <div ref={sectionRef} className="portal" data-scene="quiet" data-view=".portal-text" data-dark="0,1" aria-hidden="true">
      <div className="scene-pin portal-pin">
        <div className="portal-word" ref={wordRef}>
          <span className="portal-text">
            <span className="portal-l" style={{ '--i': 0 }}>W</span>
            <span className="portal-l" style={{ '--i': 1 }} ref={oRef}>o</span>
            <span className="portal-l" style={{ '--i': 2 }}>r</span>
            <span className="portal-l" style={{ '--i': 3 }}>k</span>
            <span className="baseline-probe" ref={probeRef} />
          </span>
        </div>
      </div>
    </div>
  )
}

/* ── WORK — a curved film strip that slides sideways as you scroll ─────── */
const HOLD_IN = 0.3 // viewport heights before the strip starts to move
const COVER = 0.25 // viewport heights the last card holds before the section scrolls away

const hostOf = (url) => {
  try { return new URL(url).hostname.replace(/^www\./, '') } catch { return '' }
}

/* A project as what it is: a website in a plain browser window, shown whole */
function FilmCard({ proj, index, cardRef }) {
  const g = work.groups[proj.type]
  const host = hostOf(proj.url)
  return (
    <a ref={cardRef} className="film-card" href={proj.url || undefined} target="_blank" rel="noreferrer">
      <div className="film-window">
        <div className="film-bar" aria-hidden="true">
          <span className="film-dots"><i /><i /><i /></span>
          <span className="film-url">{host || proj.title}</span>
        </div>
        <img src={proj.image} alt={`${proj.title} website`} draggable="false" loading={index < 3 ? 'eager' : 'lazy'} />
      </div>
      <div className="film-meta">
        <span className="film-no">{String(index + 1).padStart(2, '0')}</span>
        <div>
          <h3 className="film-title">{proj.title}</h3>
          <p className="film-kind">
            {proj.kind}{proj.stack && <> · {proj.stack}</>} · {g.short}{proj.concept && ' concept'}
          </p>
        </div>
        <span className="film-visit">{proj.concept ? 'View concept' : 'Visit site'} <span aria-hidden="true">↗</span></span>
      </div>
    </a>
  )
}

export function Work() {
  const projects = work.projects
  const sectionRef = useRef(null)
  const trackRef = useRef(null)
  const ghostRef = useRef(null)
  const cardRefs = useRef([])

  useEffect(() => {
    const section = sectionRef.current
    const track = trackRef.current
    let vw = 0, vh = 0, dist = 0, top = 0
    let centers = []
    let raf = 0, visible = false, lastKey = '', landed = null

    const measure = () => {
      vw = window.innerWidth
      vh = window.innerHeight
      dist = Math.max(0, track.scrollWidth - vw)
      section.style.height = `${Math.round(vh * (1 + HOLD_IN + COVER) + dist)}px`
      top = section.getBoundingClientRect().top + window.scrollY
      centers = cardRefs.current.map((c) => (c ? c.offsetLeft + c.offsetWidth / 2 : 0))
      lastKey = ''
      wake()
    }

    const tick = () => {
      raf = 0
      if (!visible) return
      const y = store.scrollY - top
      // the portal dive ends in black exactly as this pin reaches the top: land here, already in place
      const on = y >= -2
      if (on !== landed) { landed = on; section.classList.toggle('is-landed', on) }
      const move = dist ? clamp01((y - HOLD_IN * vh) / dist) : 0
      const x = -move * dist
      const key = `${x.toFixed(1)}|${vw}`
      if (key === lastKey) return
      lastKey = key

      track.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`
      if (ghostRef.current) ghostRef.current.style.transform = `translate3d(${(x * 0.35).toFixed(1)}px,-50%,0)`
      for (let i = 0; i < centers.length; i++) {
        const el = cardRefs.current[i]
        if (!el) continue
        // distance of the card's centre from the screen centre, in screen widths
        const d = (centers[i] + x - vw / 2) / vw
        if (Math.abs(d) > 1.4) continue
        el.style.transform = `perspective(1600px) translate3d(0,${(d * d * 60).toFixed(1)}px,${(-Math.abs(d) * 240).toFixed(1)}px) rotateY(${(d * -32).toFixed(2)}deg)`
      }
    }
    function wake() {
      if (!raf && visible) raf = requestAnimationFrame(tick)
    }

    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake() }, { rootMargin: '20% 0px' })
    io.observe(section)
    const unsub = subscribe(wake)
    measure()
    document.fonts?.ready.then(measure)
    window.addEventListener('resize', measure)
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      unsub()
      window.removeEventListener('resize', measure)
    }
  }, [])

  return (
    <section id="work" ref={sectionRef} className="work2" data-scene="quiet" data-dark="0,1" aria-label="Selected work">
      <div className="scene-pin work2-pin">
        <div className="work2-stage">
          <span className="work2-ghost" ref={ghostRef} aria-hidden="true">Selected work — Selected work —</span>
          <div className="work2-track" ref={trackRef}>
            <div className="work2-intro">
              <h2 className="heading work2-heading">Selected<br />work</h2>
              <p className="work2-sub">
                {projects.filter((p) => p.type === 'company').length} company projects,{' '}
                {projects.filter((p) => p.type === 'freelance').length} freelance builds. Keep scrolling to browse them.
              </p>
            </div>
            {projects.map((p, i) => (
              <FilmCard
                key={p.slug}
                proj={p}
                index={i}
                cardRef={(el) => (cardRefs.current[i] = el)}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

/* ── PROCESS — four face-down cards deal out and flip over ─────────────── */
export function Process() {
  return (
    <section id="process" className="process2" data-scene data-view=".process2-heading" aria-label={process.heading}>
      <div className="scene-pin process2-pin">
        <h2 className="heading heading--xl process2-heading">
          <Letters text={process.heading} from={0.0} step={0.008} className="lh-char lh-char--p" />
        </h2>
        <ol className="deck">
          {process.steps.map((s, i) => (
            <li key={s.title} className="deck-card" style={{ '--i': i, '--col': i % 2, '--row': Math.floor(i / 2) }}>
              <div className="deck-face deck-face--back" aria-hidden="true">
                <span className="deck-back-word">{s.title}</span>
                <span className="deck-back-star">J</span>
              </div>
              <div className="deck-face deck-face--front">
                <span className="deck-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                <h3 className="deck-title">{s.title}</h3>
                <p className="deck-body">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/* ── EXPERIENCE — the role assembles, a line draws through the highlights ─ */
export function Experience() {
  const job = experience.jobs[0]
  const year = job.period.match(/\d{4}/)?.[0] ?? ''
  return (
    <section id="experience" className="exp2" data-scene data-view=".exp2-head" aria-label="Experience">
      <div className="scene-pin exp2-pin">
        <span className="exp2-year" aria-hidden="true">{year}</span>
        <div className="exp2-head">
          <p className="exp2-meta">
            {job.companyUrl ? (
              <a className="job-company" href={job.companyUrl} target="_blank" rel="noreferrer">{job.company} ↗</a>
            ) : job.company}
            <span className="exp2-period">{job.period}</span>
          </p>
          <h2 className="heading exp2-role" aria-label={job.role}>
            <Letters text={job.role} from={0.04} step={0.012} className="lh-char lh-char--p" />
          </h2>
          <p className="lead exp2-body">{job.body}</p>
        </div>
        <ul className="exp2-list">
          <span className="exp2-line" aria-hidden="true" />
          {job.highlights.map((h, i) => (
            <li key={h} className="exp2-item" style={{ '--a': (0.08 + i * 0.1).toFixed(2) }}>
              <span className="exp2-dot" aria-hidden="true" />
              {h}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

/* ── CONTACT — one enormous line, then the ways to reach me ─────────────── */
export function Contact() {
  const [copied, setCopied] = useState(false)
  const [sent, setSent] = useState(false)

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(profile.email)
      setCopied(true)
      setTimeout(() => setCopied(false), 2200)
    } catch {
      window.location.href = `mailto:${profile.email}`
    }
  }

  const onSubmit = (e) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const subject = encodeURIComponent(`Project inquiry from ${f.get('name')}`)
    const body = encodeURIComponent(`${f.get('message')}\n\n— ${f.get('name')} (${f.get('email')})`)
    window.location.href = `mailto:${profile.email}?subject=${subject}&body=${body}`
    setSent(true)
  }

  return (
    <section id="contact" className="contact2" data-view=":scope > *" data-scene="quiet" data-dark="0,1" aria-label="Contact">
      {/* Two lines, the second pushed right: one sentence spanning the page */}
      <h2 className="contact2-huge" aria-label={contact.heading}>
        <span className="contact2-line"><Letters text="Let's build" from={0.02} step={0.016} /></span>
        <span className="contact2-line contact2-line--2"><Letters text="together" from={0.2} step={0.016} /></span>
      </h2>
      <div className="contact2-grid">
        <div className="contact2-intro rv" style={{ '--a': 0.3 }}>
          <p className="lead">{contact.body}</p>
          <div className="email-row">
            <a className="email-link" href={`mailto:${profile.email}`} data-cursor="Say hello">{profile.email}</a>
            <button type="button" className="text-btn" onClick={copyEmail}>{copied ? 'Copied' : 'Copy'}</button>
          </div>
          <div className="socials">
            <a href={profile.github} target="_blank" rel="noreferrer"><GithubIcon width="15" height="15" /> GitHub</a>
            <a href={profile.linkedin} target="_blank" rel="noreferrer"><LinkedinIcon width="15" height="15" /> LinkedIn</a>
          </div>
        </div>
        <form className="contact-form rv" style={{ '--a': 0.36 }} onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor="c-name">Name</label>
            <input id="c-name" name="name" autoComplete="name" required />
          </div>
          <div className="field">
            <label htmlFor="c-email">Email</label>
            <input id="c-email" name="email" type="email" autoComplete="email" required />
          </div>
          <div className="field">
            <label htmlFor="c-msg">Tell me about the project</label>
            <textarea id="c-msg" name="message" rows={3} required />
          </div>
          <button type="submit" className="submit-btn">
            <span>{sent ? 'Opening your mail app…' : 'Send message'}</span>
            <span aria-hidden="true">→</span>
          </button>
        </form>
      </div>
      <footer className="contact2-foot">
        <span>© {new Date().getFullYear()} {profile.name}</span>
        <span>Bengaluru, India</span>
        <button type="button" className="text-btn" onClick={() => scrollToId('hero', 2.4)}>Back to top ↑</button>
      </footer>
    </section>
  )
}

/* ── CURSOR — a soft rounded arrow in ink with a paper outline (reads on every
   ground); it turns brick red over anything clickable. [data-cursor] adds a
   small word beside it (Drag, Say hello). ── */
const CLICKABLE = 'a, button, [role="button"], label, summary, .stk, .deck-card'
export function CursorLabel() {
  const arrowRef = useRef(null)
  const tagRef = useRef(null)
  const [label, setLabel] = useState('')

  useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches) return
    const root = document.documentElement
    root.classList.add('has-cursor')
    const arrow = arrowRef.current, tag = tagRef.current
    let x = 0, y = 0, raf = 0
    // the arrow is the real pointer: placed exactly, once per frame, no easing
    const draw = () => {
      raf = 0
      const t = `translate3d(${x}px,${y}px,0)`
      arrow.style.transform = t
      tag.style.transform = t
    }
    const onMove = (e) => {
      x = e.clientX
      y = e.clientY
      arrow.classList.add('is-on')
      const el = e.target
      const tagged = el.closest?.('[data-cursor]')
      setLabel(tagged ? tagged.dataset.cursor : '')
      arrow.classList.toggle('is-link', !!el.closest?.(CLICKABLE))
      if (!raf) raf = requestAnimationFrame(draw)
    }
    const onDown = () => arrow.classList.add('is-down')
    const onUp = () => arrow.classList.remove('is-down')
    const onLeave = (e) => { if (!e.relatedTarget) arrow.classList.remove('is-on') }
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('pointerup', onUp)
    document.addEventListener('pointerout', onLeave)
    return () => {
      cancelAnimationFrame(raf)
      root.classList.remove('has-cursor')
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      document.removeEventListener('pointerout', onLeave)
    }
  }, [])

  return (
    <>
      <div ref={arrowRef} className="cur-x" aria-hidden="true">
        <svg width="26" height="26" viewBox="0 0 24 24"><path d="M5.5 3.2 19 12.6c.7.5.4 1.6-.5 1.7l-5.6.6c-.4 0-.7.3-.9.6l-2.8 4.9c-.4.8-1.6.6-1.7-.3L4 4.2c-.1-.9.8-1.4 1.5-1Z" /></svg>
      </div>
      <div ref={tagRef} className={`cursor-tag${label ? ' is-on' : ''}`} aria-hidden="true"><span>{label}</span></div>
    </>
  )
}
