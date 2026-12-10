import { useEffect, useRef, useState } from 'react'
import { contact, experience, profile, skills } from '../content'
import { GithubIcon, LinkedinIcon } from './Icons'
import { soundManager } from '../audio/soundManager'
import { scrambleReveal } from '../utils/scrambleText'
import { DepthCard } from '../webgl/DepthCard'

const d = (i) => ({ '--d': i })

const PROJECTS_DATA = [
  {
    slug: 'ayra_cars',
    title: 'Ayra Cars',
    tags: 'ANGULAR · NODE.JS · EXPRESS · MONGODB · FLEET',
    image: '/assets/projects/ayra_cars/home.webp',
    depth: '/assets/projects/ayra_cars/home_depth.webp',
    demo: 'https://ayracars.in/'
  },
  {
    slug: 'campus_consulting',
    title: 'Campus Consulting',
    tags: 'NEXT.JS · TAILWIND CSS · SANITY CMS · EDTECH',
    image: '/assets/projects/campus_consulting/home.webp',
    depth: '/assets/projects/campus_consulting/home_depth.webp',
    demo: 'https://www.campusconsulting.in/'
  },
  {
    slug: 'varnika_insights',
    title: 'Varnika Insights',
    tags: 'NEXT.JS · TYPESCRIPT · TAILWIND · ANALYTICS',
    image: '/assets/projects/varnika_insights/home.webp',
    depth: '/assets/projects/varnika_insights/home_depth.webp',
    demo: 'https://www.varnikainsights.com/'
  },
  {
    slug: 'srgs_bangalore',
    title: 'Shri Ram Global',
    tags: 'ANGULAR · TAILWIND CSS · SWIPER.JS · PORTAL',
    image: '/assets/projects/srgs_bangalore/home.webp',
    depth: '/assets/projects/srgs_bangalore/home_depth.webp',
    demo: 'https://srgsbangalore.com/'
  },
  {
    slug: 'farm_to_market',
    title: 'Farm To Market',
    tags: 'NEXT.JS · SPRING BOOT · TAILWIND · AGRITECH',
    image: '/assets/projects/farm_to_market/home.webp',
    depth: '/assets/projects/farm_to_market/home_depth.webp',
    demo: 'https://farm2market-nu.vercel.app/'
  },
  {
    slug: 'dsquare_consulting',
    title: 'D Square Consulting',
    tags: 'ANGULAR · ENTERPRISE · RXJS · ARCHITECTURE',
    image: '/assets/projects/dsquare_consulting/home.webp',
    depth: '/assets/projects/dsquare_consulting/home_depth.webp',
    demo: 'https://github.com'
  }
]

export function About() {
  return (
    <section
      id="about"
      className="section section--hero"
      aria-label="Jaishankar Reddy — Full Stack Developer"
    />
  )
}

export function Skills() {
  const headingRef = useRef(null)

  const skillRows = [
    ...skills.groups.map((g, idx) => ({
      idx: `0${idx + 1}`,
      label: g.label.toUpperCase(),
      items: g.items
    })),
    {
      idx: '03',
      label: 'SYSTEMS & WORKFLOWS',
      items: ['Micro-Frontends', 'State Machines', 'REST / GraphQL', 'Responsive 3D', 'Web Performance', 'CI/CD Pipelines']
    }
  ]

  return (
    <section id="skills" className="section section--right">
      <div className="editorial-surface editorial-surface--wide">
        <div className="section-header">
          <h2
            className="section-heading reveal"
            style={d(0.2)}
            ref={headingRef}
            onMouseEnter={() => {
              soundManager.playHover()
              scrambleReveal(headingRef.current, 'ENGINEERED\nFOR SCALE', 450)
            }}
          >
            ENGINEERED<br />FOR SCALE
          </h2>
          <p className="section-desc reveal" style={d(0.45)}>
            {skills.body}
          </p>
        </div>

        <div className="editorial-ledger">
          {skillRows.map((row, ri) => (
            <div
              key={row.label}
              className="editorial-ledger-row reveal"
              style={d(0.65 + ri * 0.25)}
            >
              <div className="editorial-ledger-head">
                <span className="editorial-idx">{row.idx}</span>
                <h3 className="editorial-row-title">{row.label}</h3>
              </div>
              <div className="editorial-token-list">
                {row.items.map((item, i) => (
                  <span
                    key={item}
                    className="editorial-token"
                    onMouseEnter={() => soundManager.playHover()}
                  >
                    {item}
                    {i < row.items.length - 1 && <span className="editorial-sep" aria-hidden="true">/</span>}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export function Experience() {
  const highlights = [
    'Enterprise Angular architecture & state management',
    'REST API integration & high-speed data rendering',
    'Cross-functional performance profiling & accessibility'
  ]

  return (
    <section id="experience" className="section section--left">
      <div className="editorial-surface editorial-surface--wide">
        <div className="section-header">
          <h2 className="section-heading reveal" style={d(0.2)}>
            PRODUCTION<br />IMPACT
          </h2>
          <p className="section-desc reveal" style={d(0.45)}>
            Delivering robust, test-driven applications for enterprise client workflows.
          </p>
        </div>

        <div className="exp-ledger">
          {experience.jobs.map((job, i) => (
            <div
              key={job.company}
              className="exp-entry reveal"
              style={d(0.7 + i * 0.25)}
              onMouseEnter={() => soundManager.playHover()}
            >
              <div className="exp-meta-row">
                <span className="exp-company">{job.company.toUpperCase()}</span>
                <span className="exp-period">{job.period.toUpperCase()}</span>
              </div>
              <h3 className="exp-role">{job.role}</h3>
              <p className="exp-body">{job.body}</p>

              <ul className="exp-highlights">
                {highlights.map((text, hi) => (
                  <li key={text} className="exp-highlight-row">
                    <span className="editorial-idx">0{hi + 1}</span>
                    <span>{text}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function LusionWorkCard({ proj, side }) {
  const cardRef = useRef(null)
  const mediaRef = useRef(null)
  const tagRef = useRef(null)

  useEffect(() => {
    if (!mediaRef.current) return
    const depthCard = new DepthCard(mediaRef.current, proj.image, proj.depth)
    return () => depthCard.destroy()
  }, [proj])

  const handleMouseEnter = () => {
    soundManager.playHover()
    if (tagRef.current) {
      scrambleReveal(tagRef.current, proj.tags, 380)
    }
  }

  return (
    <a
      ref={cardRef}
      href={proj.demo}
      target="_blank"
      rel="noreferrer"
      className={`lusion-work-card ${side < 0 ? 'lusion-work-card--left' : 'lusion-work-card--right'}`}
      data-side={side}
      onMouseEnter={handleMouseEnter}
      onClick={() => soundManager.playClick()}
    >
      <div className="lusion-work-media" ref={mediaRef}>
        <img
          src={proj.image}
          alt={proj.title}
          className="lusion-work-thumb"
          loading="eager"
        />
      </div>

      <div className="lusion-work-meta">
        <div className="lusion-work-tags" ref={tagRef}>
          {proj.tags}
        </div>
        <div className="lusion-work-title-row">
          <svg
            className="lusion-work-arrow"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
          >
            <line x1="4" y1="12" x2="20" y2="12" />
            <polyline points="13 5 20 12 13 19" />
          </svg>
          <h3 className="lusion-work-title">{proj.title}</h3>
        </div>
      </div>
    </a>
  )
}

export function Project() {
  const sectionRef = useRef(null)

  useEffect(() => {
    const sec = sectionRef.current
    if (!sec) return

    let rafId
    let prevScroll = window.scrollY
    let smoothVel = 0

    const animateCards = () => {
      const curScroll = window.scrollY
      const rawVel = Math.max(-45, Math.min(45, curScroll - prevScroll))
      prevScroll = curScroll
      smoothVel += (rawVel - smoothVel) * 0.18

      const vh = window.innerHeight || 1
      const vw = window.innerWidth || 1
      const isNarrow = vw <= 960
      const viewCenter = vh * 0.5
      const cards = sec.querySelectorAll('.lusion-work-card')

      for (let i = 0; i < cards.length; i++) {
        const card = cards[i]
        const rect = card.getBoundingClientRect()
        if (rect.bottom < -180 || rect.top > vh + 180) continue

        if (isNarrow) {
          // Subtle mobile vertical depth without horizontal overflow clipping
          const cardCenter = rect.top + rect.height * 0.5
          const norm = Math.max(-1.2, Math.min(1.2, (cardCenter - viewCenter) / (vh * 0.72)))
          const rotX = (-norm * 5).toFixed(2)
          const scale = (1 - Math.min(0.04, Math.abs(norm) * 0.03)).toFixed(4)
          card.style.transform = `perspective(900px) rotateX(${rotX}deg) scale(${scale})`
          continue
        }

        const side = parseFloat(card.dataset.side || '1')
        const cardCenter = rect.top + rect.height * 0.5
        const norm = Math.max(-1.35, Math.min(1.35, (cardCenter - viewCenter) / (vh * 0.72)))

        // Lusion-style 3D perspective scroll rotation & kinetic tilt
        const rotX = (-norm * 11 - smoothVel * 0.22).toFixed(2)
        const rotY = (side * (Math.abs(norm) * 8.5 + 2.5)).toFixed(2)
        const rotZ = (side * (norm * 4.8 + smoothVel * 0.14)).toFixed(2)
        const scale = (1 - Math.min(0.08, Math.abs(norm) * 0.055)).toFixed(4)
        const transY = (norm * 16).toFixed(1)

        card.style.transform = `perspective(1100px) translate3d(0, ${transY}px, 0) rotateX(${rotX}deg) rotateY(${rotY}deg) rotateZ(${rotZ}deg) scale(${scale})`
      }

      rafId = requestAnimationFrame(animateCards)
    }

    rafId = requestAnimationFrame(animateCards)
    return () => cancelAnimationFrame(rafId)
  }, [])

  const leftWorks = [PROJECTS_DATA[0], PROJECTS_DATA[2], PROJECTS_DATA[4]]
  const rightWorks = [PROJECTS_DATA[1], PROJECTS_DATA[3], PROJECTS_DATA[5]]

  return (
    <section id="project" ref={sectionRef} className="section section--works-gallery">
      <div className="works-gallery-header">
        <span className="works-kicker">04 // SELECTED WORKS</span>
        <span className="works-count">06 FEATURED BUILDS</span>
      </div>

      <div className="works-flank-grid">
        <div className="works-col works-col--left">
          {leftWorks.map((proj) => (
            <LusionWorkCard key={proj.slug} proj={proj} side={-1} />
          ))}
        </div>

        {/* Central corridor keeps Frozen Frame 238 avatar 100% clear */}
        <div className="works-avatar-corridor" aria-hidden="true" />

        <div className="works-col works-col--right">
          {rightWorks.map((proj) => (
            <LusionWorkCard key={proj.slug} proj={proj} side={1} />
          ))}
        </div>
      </div>
    </section>
  )
}

export function Tech() {
  const principles = [
    { num: '01', title: 'DETERMINISTIC LOGIC', meta: 'STRICT TYPES · CONTRACTS' },
    { num: '02', title: 'SUB-SECOND PERF', meta: '60FPS · CLEAN PIPELINES' },
    { num: '03', title: 'HOLISTIC CRAFT', meta: '3D VISUALS · CORE SYSTEMS' }
  ]

  return (
    <section id="tech" className="section section--bottom-right">
      <div className="editorial-surface editorial-surface--craft">
        <div className="craft-story-block reveal" style={d(0.25)}>
          <span className="craft-kicker">05 // THE CRAFT</span>
          <h2 className="craft-title">I ♥ CODE.</h2>
          <p className="craft-lead">
            Where high-throughput backend architecture meets tactile interfaces — engineered with obsession down to every frame.
          </p>

          <ul className="craft-principles-list">
            {principles.map((p) => (
              <li
                key={p.num}
                className="craft-principle-row"
                onMouseEnter={() => soundManager.playHover()}
              >
                <span className="craft-principle-title">{p.title}</span>
                <span className="craft-principle-meta">{p.meta}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

export function Contact() {
  const [copied, setCopied] = useState(false)
  const [sent, setSent] = useState(false)

  const copyEmail = () => {
    soundManager.playClick()
    navigator.clipboard.writeText(profile.email)
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  const onSubmit = (e) => {
    e.preventDefault()
    soundManager.playClick()
    const f = new FormData(e.currentTarget)
    const subject = encodeURIComponent(`Project Inquiry from ${f.get('name')}`)
    const body = encodeURIComponent(`${f.get('message')}\n\n— ${f.get('name')} (${f.get('email')})`)
    window.location.href = `mailto:${profile.email}?subject=${subject}&body=${body}`
    setSent(true)
  }

  return (
    <section id="contact" className="section section--left">
      <div className="editorial-surface">
        <div className="section-header">
          <h2 className="section-heading reveal" style={d(0.2)}>
            LET&apos;S BUILD<br />TOGETHER
          </h2>
          <p className="section-desc reveal" style={d(0.45)}>
            {contact.body}
          </p>
        </div>

        {/* Hairline Direct Email Strip */}
        <div className="email-inline-strip reveal" style={d(0.65)}>
          <div className="email-display">
            <span className="email-label">DIRECT INBOX</span>
            <span className="email-address">{profile.email}</span>
          </div>
          <button
            type="button"
            className="copy-inline-btn"
            onClick={copyEmail}
            onMouseEnter={() => soundManager.playHover()}
          >
            {copied ? 'COPIED ✓' : 'COPY'}
          </button>
        </div>

        <form className="contact-form contact-form--editorial reveal" style={d(0.85)} onSubmit={onSubmit}>
          <div className="form-row">
            <div className="input-group">
              <label htmlFor="name" className="input-label">NAME</label>
              <input
                id="name"
                className="editorial-field"
                name="name"
                placeholder="YOUR NAME"
                required
                onFocus={() => soundManager.playHover()}
              />
            </div>
            <div className="input-group">
              <label htmlFor="email" className="input-label">EMAIL</label>
              <input
                id="email"
                type="email"
                className="editorial-field"
                name="email"
                placeholder="YOUR EMAIL"
                required
                onFocus={() => soundManager.playHover()}
              />
            </div>
          </div>

          <div className="input-group">
            <label htmlFor="message" className="input-label">PROJECT BRIEF</label>
            <textarea
              id="message"
              name="message"
              className="editorial-field editorial-field--area"
              rows={3}
              placeholder="TELL ME ABOUT YOUR PROJECT, GOALS, OR TIMELINE..."
              required
              onFocus={() => soundManager.playHover()}
            />
          </div>

          <div className="form-actions">
            <button
              type="submit"
              className="submit-btn"
              onMouseEnter={() => soundManager.playHover()}
            >
              <span className="roll-text">
                <span className="roll-text__primary">{sent ? 'INQUIRY SENT' : 'SEND INQUIRY'}</span>
                <span className="roll-text__secondary">{sent ? 'INQUIRY SENT' : 'SEND INQUIRY'}</span>
              </span>
              <span className="btn-arrow">→</span>
            </button>

            <div className="social-links">
              <a
                className="editorial-link-btn"
                href={profile.github}
                target="_blank"
                rel="noreferrer"
                onMouseEnter={() => soundManager.playHover()}
              >
                <GithubIcon width="14" height="14" />
                <span>GITHUB</span>
              </a>
              <a
                className="editorial-link-btn"
                href={profile.linkedin}
                target="_blank"
                rel="noreferrer"
                onMouseEnter={() => soundManager.playHover()}
              >
                <LinkedinIcon width="14" height="14" />
                <span>LINKEDIN</span>
              </a>
            </div>
          </div>
        </form>
      </div>
    </section>
  )
}
