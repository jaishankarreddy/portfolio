import { useCallback, useEffect, useState } from 'react'
import { scrollToId, subscribe } from '../scrollStore'
import MenuOverlay from './MenuOverlay'

export default function Chrome() {
  const [activeIdx, setActiveIdx] = useState(0)
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)
  const [onDarkEnd, setOnDarkEnd] = useState(false)

  // Driven by the scroll store (runs only when the scroll position changes);
  // React bails out of identical primitive state, so this rarely re-renders.
  useEffect(
    () =>
      subscribe((s) => {
        setActiveIdx(s.activeIdx)
        setIsScrolled(s.scrollY > 32)
        setOnDarkEnd(s.onDark)
      }),
    [],
  )

  const closeMenu = useCallback(() => setIsMenuOpen(false), [])

  const handleMenuToggle = () => {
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
          <a
            id="header-logo"
            href="#hero"
            aria-label="Jaishankar Reddy — back to top"
            onClick={(e) => {
              e.preventDefault()
              scrollToId('hero')
            }}
          >
            J<span className="header-logo-dot" aria-hidden="true">.</span>
          </a>
          <div id="header-right">
            <a
              id="header-right-talk-btn"
              href="#contact"
              onClick={(e) => {
                e.preventDefault()
                scrollToId('contact')
              }}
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
                <span id="header-right-talk-btn-text">Let&apos;s talk</span>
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
            >
              <div id="header-right-menu-btn-inner">
                <span id="header-right-menu-btn-text">Menu</span>
                <span id="header-right-menu-btn-text-close">Close</span>
                <div id="header-right-menu-btn-dots" aria-hidden="true">
                  <span className="header-right-menu-btn-dot" />
                  <span className="header-right-menu-btn-dot" />
                </div>
              </div>
            </button>
          </div>
        </div>
      </header>

      <MenuOverlay isOpen={isMenuOpen} onClose={closeMenu} activeIdx={activeIdx} />
    </>
  )
}
