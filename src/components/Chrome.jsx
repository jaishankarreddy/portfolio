import { useCallback, useEffect, useState } from 'react'
import { scrollToId, subscribe } from '../scrollStore'
import MenuOverlay from './MenuOverlay'
import { getTheme, toggleTheme, warmBurn } from '../theme'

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

  const [theme, setTheme] = useState(getTheme)
  useEffect(() => {
    const on = (e) => setTheme(e.detail)
    window.addEventListener('themechange', on)
    return () => window.removeEventListener('themechange', on)
  }, [])

  const closeMenu = useCallback(() => setIsMenuOpen(false), [])

  const handleMenuToggle = () => {
    setIsMenuOpen((prev) => !prev)
  }

  const headerClasses = [
    isMenuOpen ? '--menu-opened' : '',
    isScrolled ? '--scrolled' : '',
    // light chrome over the night sheets, and everywhere in the dark theme
    theme === 'dark' || onDarkEnd ? '--on-dark' : ''
  ].filter(Boolean).join(' ')

  return (
    <>
      <header id="header" className={headerClasses} aria-label="Main Navigation">
        <div id="header-container">
          <a
            id="header-logo"
            href="#hero"
            onClick={(e) => {
              e.preventDefault()
              scrollToId('hero')
            }}
          >
            <span aria-hidden="true">J<span className="header-logo-dot">.</span></span>
            <span className="sr-only">Jaishankar Reddy, back to top</span>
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
              id="header-theme-btn"
              type="button"
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              aria-pressed={theme === 'dark'}
              onPointerEnter={warmBurn}
              onPointerDown={warmBurn}
              onFocus={warmBurn}
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect()
                toggleTheme(r.left + r.width / 2, r.top + r.height / 2)
              }}
            >
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <path d="M8 1.4a6.6 6.6 0 0 1 0 13.2Z" fill="currentColor" />
              </svg>
            </button>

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
