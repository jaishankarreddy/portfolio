import { Fragment, useEffect, useRef, useState } from 'react'
import { contact, experience, process, profile, skills, work } from '../content'
import { store, subscribe } from '../scrollStore'
import { GithubIcon, LinkedinIcon } from './Icons'
import { DepthCard } from '../webgl/DepthCard'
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

/* ── STACK TUNNEL — an iris opens on a dark stage; the layers of the stack
   fly through the camera one by one, then the stage blinks shut. ───────── */
const TUNNEL = ['Database', 'API', 'Interface', 'Pixel']

export function StackTunnel() {
  return (
    <section className="scene scene--tunnel" data-scene data-dark="0.06,0.93" aria-label="From the database to the last pixel">
      <div className="scene-pin">
        <div className="tunnel-iris">
          <div className="tunnel-blink">
            <div className="tunnel-floor" aria-hidden="true" />
            <div className="tunnel-stage" aria-hidden="true">
              {TUNNEL.map((w, i) => (
                <span key={w} className="tunnel-word" style={{ '--s': (0.1 + i * 0.15).toFixed(3) }}>
                  {w}
                </span>
              ))}
            </div>
            <p className="tunnel-line">
              <span className="tunnel-line-row"><span>I work the whole stack —</span></span>
              <span className="tunnel-line-row"><span>from the database to the last pixel.</span></span>
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ── SKILLS — every skill on a 3D drum that rolls with the scroll ──────── */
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
  return (
    <section
      id="skills"
      className="skills2"
      style={{ '--n': SKILL_ITEMS.length, '--step': `${360 / SKILL_ITEMS.length}deg` }}
      data-scene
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
          <ul className="drum-ring">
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

/* ── SHUTTER — black bars rise and turn the page dark for the work ─────── */
export function Shutter() {
  return (
    <div className="scene scene--shutter" data-scene data-dark="0.55,1" aria-hidden="true">
      <div className="scene-pin">
        {Array.from({ length: 7 }, (_, i) => (
          <span key={i} className="shutter-bar" style={{ '--i': i }} />
        ))}
      </div>
    </div>
  )
}

/* ── WORK — a curved film strip that slides sideways as you scroll ─────── */
const HOLD_IN = 0.2 // viewport heights before the strip starts to move
const COVER = 1 // viewport heights while Process slides up over it

function FilmCard({ proj, cardRef, imgRef }) {
  const mediaRef = useRef(null)
  useEffect(() => {
    if (!mediaRef.current) return
    const card = new DepthCard(mediaRef.current, proj.image, proj.depth)
    return () => card.destroy()
  }, [proj])
  const g = work.groups[proj.type]
  return (
    <a
      ref={cardRef}
      className="film-card"
      href={proj.url || undefined}
      target="_blank"
      rel="noreferrer"
      data-cursor={proj.concept ? 'View concept' : 'Visit site'}
    >
      <div className="film-media" ref={mediaRef}>
        <img ref={imgRef} src={proj.image} alt={`${proj.title} website`} draggable="false" />
      </div>
      <div className="film-meta">
        <h3 className="film-title">{proj.title}</h3>
        <p className="film-kind">
          {proj.kind}
          {proj.stack && <> · {proj.stack}</>}
        </p>
        <span className="film-tag">{g.short}{proj.concept && ' · Concept'}</span>
      </div>
    </a>
  )
}

export function Work() {
  const projects = work.projects
  const sectionRef = useRef(null)
  const stageRef = useRef(null)
  const trackRef = useRef(null)
  const ghostRef = useRef(null)
  const cardRefs = useRef([])
  const imgRefs = useRef([])

  useEffect(() => {
    const section = sectionRef.current
    const track = trackRef.current
    let vw = 0, vh = 0, dist = 0, top = 0
    let centers = []
    let raf = 0, visible = false, lastKey = ''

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
      const move = dist ? clamp01((y - HOLD_IN * vh) / dist) : 0
      const cover = clamp01((y - HOLD_IN * vh - dist) / (COVER * vh))
      const x = -move * dist
      const key = `${x.toFixed(1)}|${cover.toFixed(4)}|${vw}`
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
        const img = imgRefs.current[i]
        if (img) img.style.transform = `translate3d(${(d * -7).toFixed(2)}%,0,0) scale(1.16)`
      }
      // Process slides over: the strip sinks back and dims
      const st = stageRef.current
      if (st) {
        st.style.transform = cover ? `scale(${(1 - cover * 0.1).toFixed(4)})` : ''
        st.style.opacity = String(1 - cover * 0.6)
        st.style.borderRadius = `${(cover * 36).toFixed(1)}px`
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
    <section id="work" ref={sectionRef} className="work2" data-scene data-dark="0,0.97" aria-label="Selected work">
      <div className="scene-pin work2-pin">
        <div className="work2-stage" ref={stageRef}>
          <span className="work2-ghost" ref={ghostRef} aria-hidden="true">Selected work — Selected work —</span>
          <div className="work2-track" ref={trackRef}>
            <div className="work2-intro">
              <h2 className="heading work2-heading">Selected<br />work</h2>
              <p className="work2-sub">
                {projects.filter((p) => p.type === 'company').length} company projects,{' '}
                {projects.filter((p) => p.type === 'freelance').length} freelance builds. Drag your eyes sideways.
              </p>
            </div>
            {projects.map((p, i) => (
              <FilmCard
                key={p.slug}
                proj={p}
                cardRef={(el) => (cardRefs.current[i] = el)}
                imgRef={(el) => (imgRefs.current[i] = el)}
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
    <section id="process" className="process2" data-scene data-view aria-label={process.heading}>
      <div className="scene-pin process2-pin">
        <h2 className="heading heading--xl process2-heading">
          <Letters text={process.heading} from={0.0} step={0.008} className="lh-char lh-char--p" />
        </h2>
        <ol className="deck">
          {process.steps.map((s, i) => (
            <li key={s.title} className="deck-card" style={{ '--i': i, '--col': i % 2, '--row': Math.floor(i / 2) }}>
              <div className="deck-face deck-face--back" aria-hidden="true">
                <span className="deck-back-word">{s.title}</span>
                <span className="deck-back-star">✳</span>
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

/* ── BANDS — two tape bands cross the screen, pulled by the scroll ─────── */
const BAND_A = ['Clean architecture', 'Smooth motion', 'Fast loads', 'Accessible by default', 'Pixel-perfect']
const BAND_B = ['Angular', 'Next.js', 'Node.js', 'TypeScript', 'MongoDB', 'PostgreSQL']

function BandRow({ items }) {
  const row = [...items, ...items, ...items]
  return row.map((t, i) => (
    <span key={i} className="band-item">
      {t}
      <span className="band-star" aria-hidden="true">✳</span>
    </span>
  ))
}

export function Bands() {
  return (
    <section className="scene scene--bands" data-scene aria-label="How I work">
      <div className="scene-pin">
        <div className="band band--a"><div className="band-track"><BandRow items={BAND_A} /></div></div>
        <div className="band band--b" aria-hidden="true"><div className="band-track"><BandRow items={BAND_B} /></div></div>
      </div>
    </section>
  )
}

/* ── EXPERIENCE — the role assembles, a line draws through the highlights ─ */
export function Experience() {
  const job = experience.jobs[0]
  const year = job.period.match(/\d{4}/)?.[0] ?? ''
  return (
    <section id="experience" className="exp2" data-scene aria-label="Experience">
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
            <li key={h} className="exp2-item" style={{ '--a': (0.3 + i * 0.14).toFixed(2) }}>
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
    <section id="contact" className="contact2" data-view aria-label="Contact">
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
    </section>
  )
}

/* ── CURSOR LABEL — a disc that follows the pointer over [data-cursor] ──── */
export function CursorLabel() {
  const ref = useRef(null)
  const [label, setLabel] = useState('')

  useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches) return
    const el = ref.current
    let x = 0, y = 0, tx = 0, ty = 0, raf = 0
    const tick = () => {
      x += (tx - x) * 0.22
      y += (ty - y) * 0.22
      el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.3 ? requestAnimationFrame(tick) : 0
    }
    const onMove = (e) => {
      tx = e.clientX
      ty = e.clientY
      const t = e.target.closest?.('[data-cursor]')
      setLabel(t ? t.dataset.cursor : '')
      if (!raf) raf = requestAnimationFrame(tick)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
    }
  }, [])

  return (
    <div ref={ref} className={`cursor-label${label ? ' is-on' : ''}`} aria-hidden="true">
      <span>{label}</span>
    </div>
  )
}
