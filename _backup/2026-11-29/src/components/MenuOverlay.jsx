import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { soundManager } from '../audio/soundManager'
import { profile } from '../content'

const NAV_ITEMS = [
  { id: 'about', label: 'ABOUT', num: '01' },
  { id: 'skills', label: 'ARSENAL', num: '02' },
  { id: 'experience', label: 'JOURNEY', num: '03' },
  { id: 'project', label: 'WORKS', num: '04' },
  { id: 'tech', label: 'CRAFT', num: '05' },
  { id: 'contact', label: 'CONNECT', num: '06' },
]

export default function MenuOverlay({ isOpen, onClose, activeIdx = 0 }) {
  const panelRef = useRef(null)

  useEffect(() => {
    if (isOpen) {
      soundManager.playClick()
      document.body.style.overflow = 'hidden'

      const panel = panelRef.current
      if (panel) {
        gsap.fromTo(
          panel,
          { y: 18, opacity: 0, scale: 0.98 },
          { y: 0, opacity: 1, scale: 1, duration: 0.36, ease: 'power3.out' }
        )
        const rows = panel.querySelectorAll('.bento-menu-row')
        if (rows.length) {
          gsap.fromTo(
            rows,
            { x: 16, opacity: 0 },
            { x: 0, opacity: 1, duration: 0.34, stagger: 0.04, delay: 0.06, ease: 'power2.out' }
          )
        }
      }
    } else {
      document.body.style.overflow = ''
    }

    const onKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = ''
    }
  }, [isOpen, onClose])

  const navigateTo = (id) => {
    soundManager.playClick()
    onClose()
    setTimeout(() => {
      if (window.lenis) {
        window.lenis.scrollTo(`#${id}`, { duration: 1.2 })
      } else {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
      }
    }, 150)
  }

  const handleQuickInquiry = (e) => {
    e.preventDefault()
    soundManager.playClick()
    const email = new FormData(e.currentTarget).get('email')
    window.location.href = `mailto:${profile.email}?subject=Project%20Inquiry&body=Hello%20Jaishankar,%20reached%20via%20menu.%20My%20email:%20${email}`
  }

  if (!isOpen) return null

  return (
    <div className="bento-menu-overlay" role="dialog" aria-modal="true" aria-label="Navigation Menu">
      <div className="bento-menu-backdrop" onClick={onClose} />

      <div className="bento-menu-panel" ref={panelRef}>
        {/* Upper Zone: Crisp Carbon Black Index Navigation */}
        <div className="bento-menu-upper">
          <div className="bento-menu-topbar">
            <span className="bento-menu-eyebrow">INDEX // PORTFOLIO</span>
            <span className="bento-menu-tag">06 CHAPTERS</span>
          </div>

          <nav className="bento-menu-list" aria-label="Menu Links">
            {NAV_ITEMS.map((item, idx) => {
              const isActive = idx === activeIdx
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`bento-menu-row ${isActive ? '--active' : ''}`}
                  onClick={() => navigateTo(item.id)}
                  onMouseEnter={() => soundManager.playHover()}
                >
                  <span className="bento-menu-row-fill" aria-hidden="true" />
                  <span className="bento-menu-row-content">
                    <span className="bento-menu-row-num">{item.num}</span>
                    <span className="bento-menu-row-labels">
                      <span className="bento-menu-row-label">{item.label}</span>
                      <span className="bento-menu-row-label-clone" aria-hidden="true">{item.label}</span>
                    </span>
                    <span className="bento-menu-row-right">
                      {isActive && <span className="bento-menu-active-badge">CURRENT</span>}
                      <svg
                        className="bento-menu-row-arrow"
                        xmlns="http://www.w3.org/2000/svg"
                        width="18"
                        height="18"
                        fill="none"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <path
                          stroke="currentColor"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M4 12h16m0 0-6-6m6 6-6 6"
                        />
                      </svg>
                    </span>
                  </span>
                </button>
              )
            })}
          </nav>
        </div>

        {/* Lower Zone: Warm Sand #E6DACE Direct Contact Block */}
        <div className="bento-menu-lower">
          <div className="bento-menu-lower-head">
            <span className="bento-menu-lower-kicker">QUICK CONNECT</span>
            <h3 className="bento-menu-lower-title">Start a conversation</h3>
          </div>

          <form className="bento-menu-form" onSubmit={handleQuickInquiry}>
            <input
              type="email"
              name="email"
              placeholder="YOUR EMAIL ADDRESS"
              className="bento-menu-input"
              required
            />
            <button type="submit" className="bento-menu-submit" aria-label="Send email">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" viewBox="0 0 24 24">
                <path
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.2"
                  d="M4 12h16m0 0-6-6m6 6-6 6"
                />
              </svg>
            </button>
          </form>

          <div className="bento-menu-footer">
            <a href={`mailto:${profile.email}`} className="bento-menu-email">{profile.email}</a>
            <div className="bento-menu-socials">
              <a href={profile.github} target="_blank" rel="noreferrer" className="bento-menu-social">GH ↗</a>
              <a href={profile.linkedin} target="_blank" rel="noreferrer" className="bento-menu-social">IN ↗</a>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
