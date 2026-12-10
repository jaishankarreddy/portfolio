import { useEffect, useState } from 'react'
import { store, SECTION_IDS } from '../scrollStore'
import { soundManager } from '../audio/soundManager'
import MenuOverlay from './MenuOverlay'

export default function Chrome() {
  const [activeIdx, setActiveIdx] = useState(0)
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)
  const [onDarkEnd, setOnDarkEnd] = useState(false)

  useEffect(() => {
    let animId
    const tick = () => {
      const idx = Math.min(SECTION_IDS.length - 1, Math.max(0, Math.round(store.progress || 0)))
      setActiveIdx((prev) => (prev !== idx ? idx : prev))
      const scrolledNow = window.scrollY > 32
      setIsScrolled((prev) => (prev !== scrolledNow ? scrolledNow : prev))
      const endEl = document.getElementById('end-section')
      const darkNow = endEl ? endEl.getBoundingClientRect().top <= 56 : false
      setOnDarkEnd((prev) => (prev !== darkNow ? darkNow : prev))
      animId = requestAnimationFrame(tick)
    }
    animId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(animId)
  }, [])

  const handleMenuToggle = () => {
    soundManager.playClick()
    setIsMenuOpen((prev) => !prev)
  }

  const headerClasses = [
    isMenuOpen ? '--menu-opened' : '',
    isScrolled ? '--scrolled' : '',
    onDarkEnd ? '--on-dark' : ''
  ].filter(Boolean).join(' ')

  return (
    <>
      <header id="header" className={headerClasses} aria-label="Main Navigation">
        <div id="header-container">
          {/* Left: Clean Brand Wordmark matching localhost:5174 */}
          <a
            id="header-logo"
            href="#about"
            aria-label="Go to home section"
            onMouseEnter={() => soundManager.playHover()}
            onClick={() => soundManager.playClick()}
          >
            JAISHANKAR
          </a>

          {/* Right: Let's Talk & Menu Pills matching localhost:5174 */}
          <div id="header-right">
            <a
              id="header-right-talk-btn"
              href="#contact"
              onMouseEnter={() => soundManager.playHover()}
              onClick={() => soundManager.playClick()}
            >
              <div id="header-right-talk-container">
                <span id="header-right-talk-btn-arrow" aria-hidden="true">
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" viewBox="0 0 16 16">
                    <path
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="1.5"
                      d="M2.343 8h11.314m0 0-4.984 4.984M13.657 8 8.673 3.016"
                    />
                  </svg>
                </span>
                <span id="header-right-talk-btn-text">LET&apos;S TALK</span>
                <span id="header-right-talk-btn-dots" aria-hidden="true">
                  <span className="header-right-talk-btn-dot" />
                </span>
              </div>
            </a>

            <button
              id="header-right-menu-btn"
              type="button"
              className={isMenuOpen ? '--opened' : ''}
              aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={isMenuOpen}
              onClick={handleMenuToggle}
              onMouseEnter={() => soundManager.playHover()}
            >
              <div id="header-right-menu-btn-inner">
                <span id="header-right-menu-btn-text">MENU</span>
                <span id="header-right-menu-btn-text-close">CLOSE</span>
                <div id="header-right-menu-btn-dots" aria-hidden="true">
                  <span className="header-right-menu-btn-dot" />
                  <span className="header-right-menu-btn-dot" />
                </div>
              </div>
            </button>
          </div>
        </div>
      </header>

      <MenuOverlay isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)} activeIdx={activeIdx} />
    </>
  )
}
