import { useEffect, useRef, useState } from 'react'
import { about, contact, craft, experience, profile, skills, work } from '../content'
import { CHAPTERS } from '../chapters'
import { store } from '../scrollStore'
import { GithubIcon, LinkedinIcon } from './Icons'
import { DepthCard } from '../webgl/DepthCard'
import { SKILL_ICONS } from '../skillIcons'

/** reveal threshold: element fades in as the section's --q passes `a` */
const at = (a) => ({ '--a': a })

function chapterStyle(id) {
  const c = CHAPTERS.find((x) => x.id === id)
  return c?.vh ? { '--h': c.vh } : undefined
}

/** Words that brighten one by one as you scroll */
function Words({ text, from, to }) {
  const tokens = text.split(/\s+/)
  return tokens.map((w, i) => (
    <span key={i} className="w" style={at((from + ((to - from) * i) / tokens.length).toFixed(3))}>
      {w}{' '}
    </span>
  ))
}

/* ── HERO — only the split name over the cutout ───────────── */
export function Hero() {
  return (
    <section id="hero" className="chapter chapter--hero" aria-label={`${profile.name} — ${profile.role}`}>
      <h1 className="sr-only">{profile.name}, {profile.role}</h1>
    </section>
  )
}

/* ── ABOUT ─────────────────────────────────────────────────── */
export function About() {
  return (
    <section id="about" className="chapter chapter--right" style={chapterStyle('about')} aria-label="About">
      <div className="chapter-pin">
        <div className="chapter-body">
          <h2 className="heading about-heading rv" style={at(0.02)}>{about.heading}</h2>
          <p className="manifesto">
            <Words text={about.manifesto} from={0.1} to={0.6} />
          </p>
          <dl className="stats">
            {about.stats.map((s, i) => (
              <div key={s.label} className="stat rv" style={at(0.6 + i * 0.05)}>
                <dt className="stat-value">{s.value}</dt>
                <dd className="stat-label">{s.label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  )
}

/* ── SKILLS — three columns of icon + name ────────────────── */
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

/** Flat list of every skill with its group, for the drum */
const SKILL_ITEMS = skills.groups.flatMap((g) => g.items.map((name) => ({ name, group: g.label })))
const DRUM_STEP = 360 / SKILL_ITEMS.length

export function Skills() {
  return (
    <section
      id="skills"
      className="chapter chapter--left chapter--skills"
      style={{ ...chapterStyle('skills'), '--n': SKILL_ITEMS.length, '--step': `${DRUM_STEP}deg` }}
      data-scene
      aria-label="Skills"
    >
      <div className="chapter-pin">
        <div className="chapter-body chapter-body--wide">
          <h2 className="heading rv" style={at(0.02)}>{skills.heading}</h2>
          <p className="skills-intro rv" style={at(0.08)}>{skills.intro}</p>

          {/* Every skill sits on a cylinder; scrolling rolls it toward you */}
          <div className="drum rv" style={at(0.12)}>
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
      </div>
    </section>
  )
}

/* ── WORK — projects orbit him on a 3D ring as you scroll ──── */
const WORK_IDX = CHAPTERS.findIndex((c) => c.id === 'work')
// Share of the pin spent turning the ring; the rest is the zoom-through
const RING_SHARE = 0.8
const pad2 = (n) => String(n).padStart(2, '0')

function OrbitCard({ proj, index, isActive, onPick, cardRef }) {
  const mediaRef = useRef(null)

  useEffect(() => {
    if (!mediaRef.current) return
    const card = new DepthCard(mediaRef.current, proj.image, proj.depth)
    return () => card.destroy()
  }, [proj])

  return (
    <a
      ref={cardRef}
      href={proj.url || undefined}
      target="_blank"
      rel="noreferrer"
      className={`orbit-card orbit-card--${proj.type}${isActive ? ' is-active' : ''}`}
      aria-label={`${proj.title} (${work.groups[proj.type].short}) — ${isActive ? 'visit site' : 'bring to front'}`}
     
      onClick={(e) => {
        // Side cards rotate to the front first; the front card opens the site.
        if (!isActive || !proj.url) {
          e.preventDefault()
          if (!isActive) onPick(index)
        }
      }}
    >
      <div className="orbit-media" ref={mediaRef}>
        <img src={proj.image} alt={`${proj.title} website`} loading="lazy" draggable="false" />
      </div>
      {/* Below the image so it never covers the screenshot */}
      <span className="orbit-badge">
        {work.groups[proj.type].short}
        {proj.concept && ' · Concept'}
      </span>
    </a>
  )
}

export function Work() {
  const projects = work.projects
  const n = projects.length
  const [active, setActive] = useState(0)
  const cardRefs = useRef([])
  const headRef = useRef(null)

  useEffect(() => {
    const step = (Math.PI * 2) / n
    const pinShare = (CHAPTERS[WORK_IDX].vh - 100) / CHAPTERS[WORK_IDX].vh
    let raf = 0
    let s = 0 // eased ring position, in "cards"
    let last = -1
    let lastKey = ''
    const tick = () => {
      raf = requestAnimationFrame(tick)
      // Pinned scroll progress → ring position. Each project gets a short hold:
      // the ring eases between integer positions instead of turning linearly.
      const p = Math.min(1, Math.max(0, store.chapters[WORK_IDX].t / (pinShare * RING_SHARE)))
      const pos = p * (n - 1)
      const k = Math.floor(pos)
      const f = pos - k
      const e = f <= 0.22 ? 0 : f >= 0.78 ? 1 : ((f - 0.22) / 0.56) ** 2 * (3 - 2 * ((f - 0.22) / 0.56))
      const target = Math.min(n - 1, k + e)
      s += (target - s) * (store.reducedMotion ? 1 : 0.1)
      if (Math.abs(target - s) < 0.0005) s = target

      const vw = window.innerWidth
      const vh = window.innerHeight
      // Zoom-through: once the pin releases, the front card rushes at the
      // camera and fills the screen, then dissolves into the next chapter.
      const tw = store.chapters[WORK_IDX].t
      const zr = Math.min(1, Math.max(0, (tw - pinShare * RING_SHARE) / (pinShare * (1 - RING_SHARE))))
      const z = store.reducedMotion ? 0 : zr * zr * (3 - 2 * zr)
      // Ring at rest (or off-screen and parked): skip the 9 style writes —
      // each one re-rasterises a blurred card.
      const key = `${s}|${vw}|${vh}|${z.toFixed(4)}`
      if (key === lastKey) return
      lastKey = key
      const narrow = vw <= 900
      // More projects → cards sit closer on the ring, so widen it a little
      const rx = vw * (narrow ? 0.34 : n > 6 ? 0.42 : 0.36)
      const ry = vh * (narrow ? 0.07 : 0.1)

      for (let i = 0; i < n; i++) {
        const el = cardRefs.current[i]
        if (!el) continue
        // Ring distance from the front, in card positions (wrapped, 0 = front)
        let rel = (((i - s) % n) + n) % n
        if (rel > n / 2) rel -= n
        const dist = Math.abs(rel)
        const th = rel * step
        const c = Math.cos(th)
        const d = (c + 1) / 2 // 1 = front, 0 = far back
        const x = Math.sin(th) * rx
        const y = -(1 - c) * ry
        const front = dist < 0.5
        // Front card: grow until it covers the viewport and slide to its centre
        const zoom = front ? 1 + z * (vw / (el.offsetWidth || 400)) * 1.25 : 1
        const zy = front ? -z * vh * 0.26 : 0
        const scale = (0.48 + 0.52 * d) * zoom
        el.style.transform = `translate(-50%, -50%) translate3d(${x.toFixed(1)}px, ${(y + zy).toFixed(1)}px, ${front ? (z * 120).toFixed(1) : 0}px) perspective(1200px) rotateY(${(-Math.sin(th) * 32).toFixed(2)}deg) rotateX(${front ? (z * -6).toFixed(2) : 0}deg) scale(${scale.toFixed(4)})`
        // Always five cards visible: front, two sides, two far-sides (fading with
        // depth). Anything 3+ positions from the front is fully transparent.
        const gate = Math.min(1, Math.max(0, 3 - dist))
        const fade = front ? 1 - Math.max(0, (z - 0.7) / 0.3) : 1 - Math.min(1, z * 2.5)
        const vis = gate * (0.3 + 0.7 * d * d) * fade
        el.style.opacity = vis.toFixed(3)
        el.style.pointerEvents = vis < 0.05 ? 'none' : ''
        el.style.filter = d > 0.97 ? 'none' : `blur(${((1 - d) * 6).toFixed(2)}px)`
        el.style.zIndex = String(Math.round(d * 100))
      }

      if (headRef.current) headRef.current.style.opacity = String(1 - Math.min(1, z * 2.5))
      const front = Math.round(s) % n
      if (front !== last) {
        last = front
        setActive(front)
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [n])

  // Clicking a side card scrolls to the point where it sits at the front.
  const pick = (i) => {
    const el = document.getElementById('work')
    if (!el) return
    const pinShare = (CHAPTERS[WORK_IDX].vh - 100) / CHAPTERS[WORK_IDX].vh
    const y = el.offsetTop + (i / (n - 1)) * pinShare * RING_SHARE * el.offsetHeight
    if (store.lenis) store.lenis.scrollTo(y, { duration: 1.4 })
    else window.scrollTo({ top: y, behavior: 'smooth' })
  }

  const proj = projects[active]

  // Slide the segmented-control thumb under the current group
  const groupsRef = useRef(null)
  const thumbRef = useRef(null)
  useEffect(() => {
    const place = () => {
      const btn = groupsRef.current?.querySelector('.work-group.is-current')
      const thumb = thumbRef.current
      if (!btn || !thumb) return
      thumb.style.width = `${btn.offsetWidth}px`
      thumb.style.transform = `translateX(${btn.offsetLeft}px)`
    }
    place()
    document.fonts?.ready.then(place)
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [proj.type])

  return (
    <section id="work" className="chapter chapter--work" style={chapterStyle('work')} aria-label="Selected work">
      <div className="chapter-pin">
        <div className="work-head" ref={headRef}>
          <div className="work-info">
            <h2 className="heading heading--md rv" style={at(0.04)}>{work.heading}</h2>

            {/* Company vs freelance — segmented control; the dark thumb slides to the
                group of the project in front. Click a segment to jump to that group. */}
            <div className="work-groups rv" style={at(0.07)} ref={groupsRef} role="group" aria-label="Project type">
              <span className="work-groups-thumb" ref={thumbRef} aria-hidden="true" />
              {Object.entries(work.groups).map(([type, g]) => {
                const first = projects.findIndex((p) => p.type === type)
                const count = projects.filter((p) => p.type === type).length
                if (first < 0) return null
                return (
                  <button
                    key={type}
                    type="button"
                    className={`work-group work-group--${type}${proj.type === type ? ' is-current' : ''}`}
                    onClick={() => {
                      pick(first)
                    }}
                   
                    aria-pressed={proj.type === type}
                  >
                    {g.short} <span className="work-group-count">{count}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Right column: the project currently in front */}
          <div className="work-now rv" style={at(0.1)} aria-live="polite">
            <div className="work-counter" aria-hidden="true">
              <span className="work-counter-now" key={active}>{pad2(active + 1)}</span>
              <span className="work-counter-total">/ {pad2(n)}</span>
            </div>
            <div className="work-now-mask">
              <h3 className="work-now-title" key={proj.slug}>{proj.title}</h3>
            </div>
            <p className="work-now-meta" key={`${proj.slug}-m`}>
              {proj.kind}
              {proj.stack && (
                <>
                  {' '}<span aria-hidden="true">·</span> {proj.stack}
                </>
              )}
            </p>
            {proj.concept && (
              <p className="work-now-concept" key={`${proj.slug}-c`}>Concept build — a demo designed for the client</p>
            )}
            {proj.url && (
              <a className="work-now-link" href={proj.url} target="_blank" rel="noreferrer">
                {proj.concept ? 'View concept' : 'Visit site'} <span aria-hidden="true">↗</span>
              </a>
            )}
          </div>
        </div>

        <div className="orbit rv" style={at(0.06)}>
          {projects.map((p, i) => (
            <OrbitCard
              key={p.slug}
              proj={p}
              index={i}
              isActive={i === active}
              onPick={pick}
              cardRef={(el) => (cardRefs.current[i] = el)}
            />
          ))}
        </div>
      </div>
    </section>
  )
}

/* ── CRAFT — one statement over the "I ♥ CODE" close-up ───── */
export function Craft() {
  return (
    <section id="craft" className="chapter chapter--bottom" style={chapterStyle('craft')} aria-label="Craft">
      <div className="chapter-pin">
        {/* The "I ♥ CODE" close-up is the visual; the copy is one compact card in the corner */}
        <div className="panel craft-card">
          <h2 className="heading heading--md flip-heading">
            {craft.heading.split(' ').map((w, i) => (
              <span key={i} className="flip-mask"><span className="flip-word" style={at((0.1 + i * 0.035).toFixed(3))}>{w}</span>{' '}</span>
            ))}
          </h2>
          <p className="lead rv" style={at(0.22)}>{craft.body}</p>
        </div>
      </div>
    </section>
  )
}

/* ── EXPERIENCE ────────────────────────────────────────────── */
export function Experience() {
  return (
    <section id="experience" className="chapter chapter--left" style={chapterStyle('experience')} aria-label="Experience">
      <div className="chapter-pin">
        <div className="chapter-body">
          {experience.jobs.map((job) => (
            <article key={job.company} className="panel">
              <div className="job-top rv" style={at(0.16)}>
                {job.companyUrl ? (
                  <a className="job-company" href={job.companyUrl} target="_blank" rel="noreferrer">
                    {job.company} <span aria-hidden="true">↗</span>
                  </a>
                ) : (
                  <span>{job.company}</span>
                )}
                <span>{job.period}</span>
              </div>
              <h2 className="heading heading--md rv" style={at(0.22)}>{job.role}</h2>
              <p className="lead rv" style={at(0.28)}>{job.body}</p>
              <ul className="rows">
                {job.highlights.map((hl, i) => (
                  <li key={hl} className="row rv" style={at(0.34 + i * 0.05)}>{hl}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ── CONTACT ───────────────────────────────────────────────── */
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
    <section id="contact" className="chapter chapter--split" style={chapterStyle('contact')} aria-label="Contact">
      <div className="chapter-pin">
        <div className="contact-grid">
          <div className="contact-intro">
            <h2 className="heading heading--xl letters-heading" aria-label={contact.heading}>
              {contact.heading.split(' ').map((word, wi, arr) => (
                <span key={wi} className="lh-word" aria-hidden="true">
                  {[...word].map((ch, ci) => (
                    <span key={ci} className="lh-char" style={at((0.1 + (arr.slice(0, wi).join('').length + ci) * 0.012).toFixed(3))}>{ch}</span>
                  ))}
                  {wi < arr.length - 1 ? ' ' : ''}
                </span>
              ))}
            </h2>
            <p className="lead rv" style={at(0.24)}>{contact.body}</p>
            <div className="email-row rv" style={at(0.3)}>
              <a className="email-link" href={`mailto:${profile.email}`}>{profile.email}</a>
              <button type="button" className="text-btn" onClick={copyEmail}>
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <div className="socials rv" style={at(0.36)}>
              <a href={profile.github} target="_blank" rel="noreferrer">
                <GithubIcon width="15" height="15" /> GitHub
              </a>
              <a href={profile.linkedin} target="_blank" rel="noreferrer">
                <LinkedinIcon width="15" height="15" /> LinkedIn
              </a>
            </div>
          </div>

          <form className="contact-form panel rv" style={at(0.28)} onSubmit={onSubmit}>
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
      </div>
    </section>
  )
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

/* ── BANDS — two tape bands cross the screen, pulled by the scroll ─────── */
const BAND_A = ['Clean architecture', 'Smooth motion', 'Fast loads', 'Accessible by default', 'Pixel-perfect']
const BAND_B = ['Angular', 'Next.js', 'Node.js', 'TypeScript', 'MongoDB', 'PostgreSQL']

function BandRow({ items }) {
  // Repeated so the row is always wider than the screen while it slides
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
