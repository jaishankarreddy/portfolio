import { Fragment, useEffect, useRef, useState } from 'react'
import { contact, experience, process, profile, work } from '../content'
import { scrollToId, store, subscribe } from '../scrollStore'
import { GithubIcon, LinkedinIcon } from './Icons'
import { createTear } from '../paper/tear'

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
    const text = word.firstElementChild
    let top = 0, cx = 0, cy = 0, vh = 1
    let raf = 0, visible = false, lastKey = ''
    const reduced = store.reducedMotion

    const measure = () => {
      word.style.transform = ''
      vh = window.innerHeight
      top = section.getBoundingClientRect().top + window.scrollY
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
      const y = store.scrollY - top
      const key = y.toFixed(1)
      if (key === lastKey) return
      lastKey = key
      // the letters set while the panel rises into view
      text.style.setProperty('--v', clamp01((y / vh + 0.8) / 0.9).toFixed(4))
      // zoom through the black counter of the "o"; fully black ~0.47 vh in, when Work lands
      const z = clamp01((y / vh - 0.036) / 0.432)
      const s = reduced ? 1 : Math.exp(Math.log(240) * z * z)
      word.style.transform = s > 1.0001 ? `scale(${s.toFixed(4)})` : ''
      word.style.opacity = reduced ? String(1 - clamp01((y / vh - 0.36) / 0.36)) : ''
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
    <div ref={sectionRef} className="portal" data-scene="quiet" data-dark="0,1" aria-hidden="true">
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
const COVER = 0.35 // viewport heights the last card holds before the page tears
const TEAR = 0.9 // viewport heights of the tear into Process (Process is pulled up over this)

const hostOf = (url) => {
  try { return new URL(url).hostname.replace(/^www\./, '') } catch { return '' }
}

/* each screenshot also comes 640 and 1024 wide (public/assets/projects/<slug>/home-<w>.webp) */
const shotSet = (src) => {
  const [file, query = ''] = src.split('?')
  const q = query ? `?${query}` : ''
  const at = (w) => `${file.replace(/\.webp$/, `-${w}.webp`)}${q} ${w}w`
  return `${at(640)}, ${at(1024)}, ${file}${q} 1600w`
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
        <img
          src={proj.image}
          srcSet={shotSet(proj.image)}
          sizes="(max-width: 900px) 78vw, min(40vw, 680px)"
          width="1600"
          height="800"
          alt={`${proj.title} website`}
          draggable="false"
          loading="lazy"
          decoding="async"
        />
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
      const h = Math.round(vh * (1 + HOLD_IN + COVER + TEAR) + dist)
      // the header stays dark until the rip is half open
      section.dataset.dark = `0,${((vh * (HOLD_IN + COVER + TEAR * 0.62) + dist) / (h - vh)).toFixed(4)}`
      section.style.height = `${h}px`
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
      if (ghostRef.current) ghostRef.current.style.transform = `translate3d(${(x * 0.35).toFixed(1)}px,42%,0)`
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
    // anything above changing height moves this section: follow the page, not just the window
    // (and the strip itself, e.g. once fonts or styles change its length)
    const ro = new ResizeObserver(() => measure())
    ro.observe(document.body)
    ro.observe(track)
    measure()
    document.fonts?.ready.then(measure)
    window.addEventListener('resize', measure)
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      unsub()
      window.removeEventListener('resize', measure)
    }
  }, [])

  return (
    <section id="work" ref={sectionRef} className="work2" data-scene="quiet" data-dark="0,0.9" aria-label="Selected work">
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
        {/* the black page's torn edge: its light core, just outside the rip */}
        <div className="tear-rim" aria-hidden="true" />
      </div>
    </section>
  )
}

/* ── PROCESS — the black Work page tears open onto it; then four face-down
   cards deal out and flip over ─────────────────────────────────────────── */
export function Process() {
  const sectionRef = useRef(null)
  const pinRef = useRef(null)
  const shadeRef = useRef(null)

  useEffect(() => {
    const section = sectionRef.current
    const pin = pinRef.current
    const tear = createTear({ gap: pin, rim: document.querySelector('.work2 .tear-rim'), shade: shadeRef.current })
    let top = 0, len = 1, raf = 0, visible = false
    const reduced = store.reducedMotion

    const measure = () => {
      tear.resize(pin.clientWidth, pin.clientHeight)
      top = section.getBoundingClientRect().top + window.scrollY
      len = window.innerHeight * TEAR
      wake()
    }
    const tick = () => {
      raf = 0
      if (!visible) return
      const t = clamp01((store.scrollY - top) / len)
      if (reduced) {
        pin.style.clipPath = 'none'
        pin.style.opacity = String(t)
      } else tear.render(t)
    }
    function wake() {
      if (!raf && visible) raf = requestAnimationFrame(tick)
    }

    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake() }, { rootMargin: '10% 0px' })
    io.observe(section)
    const unsub = subscribe(wake)
    // Work sets its own height after fonts load: follow the page, not just the window
    const ro = new ResizeObserver(measure)
    ro.observe(document.body)
    measure()
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      unsub()
    }
  }, [])

  return (
    <section id="process" ref={sectionRef} className="process2" data-scene data-land="90" aria-label={process.heading}>
      <div className="scene-pin process2-pin" ref={pinRef}>
        <div className="tear-shade" ref={shadeRef} aria-hidden="true" />
        <h2 className="heading heading--xl process2-heading">
          <span className="sr-only">{process.heading}</span>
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
                <span className="deck-big" aria-hidden="true">{i + 1}</span>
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
          {job.was && (
            <p className="exp2-was">
              <span className="sr-only">Promoted from </span>
              <span className="exp2-was-word">
                {job.was}
                {/* a quick pen stroke, drawn by the scroll */}
                <svg className="exp2-strike" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M2 13 C 22 9, 40 12, 58 9.5 S 88 8, 98 6" pathLength="1" />
                </svg>
              </span>
            </p>
          )}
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
  const sectionRef = useRef(null)
  const sheetRef = useRef(null)
  const shadeRef = useRef(null)

  // The black receipt page lifts off this one: while its torn edge crosses the
  // screen the page underneath rises at half speed and comes out of shade.
  useEffect(() => {
    const section = sectionRef.current
    const sheet = sheetRef.current
    const shade = shadeRef.current
    if (store.reducedMotion) return
    let top = 0, vh = 1, raf = 0, visible = false, last = -1
    const measure = () => {
      vh = window.innerHeight
      top = section.getBoundingClientRect().top + window.scrollY
      last = -1
      wake()
    }
    const tick = () => {
      raf = 0
      if (!visible) return
      const k = clamp01((store.scrollY + vh - top) / vh)
      const key = Math.round(k * 2000)
      if (key === last) return
      last = key
      const e = 1 - k
      sheet.style.transform = e ? `translate3d(0,${(-e * vh * 0.5).toFixed(1)}px,0)` : ''
      shade.style.opacity = (e * 0.75).toFixed(3)
    }
    function wake() {
      if (!raf && visible) raf = requestAnimationFrame(tick)
    }
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; wake() }, { rootMargin: '10% 0px' })
    io.observe(section)
    const unsub = subscribe(wake)
    const ro = new ResizeObserver(measure)
    ro.observe(document.body)
    measure()
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      unsub()
    }
  }, [])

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
    <section id="contact" ref={sectionRef} className="contact2" data-view=":scope > *" aria-label="Contact">
      <div className="contact2-sheet" ref={sheetRef}>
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
      </div>
      <div className="contact2-shade" ref={shadeRef} aria-hidden="true" />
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
