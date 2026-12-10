import { useEffect, useRef } from 'react'
import { profile } from '../content'
import { scrollToId, store } from '../scrollStore'

const NAV_ITEMS = [
  { id: 'about', label: 'About' },
  { id: 'skills', label: 'Skills' },
  { id: 'work', label: 'Work' },
  { id: 'process', label: 'Process' },
  { id: 'experience', label: 'Experience' },
  { id: 'contact', label: 'Contact' },
]

export default function MenuOverlay({ isOpen, onClose, activeIdx = 0 }) {
  const panelRef = useRef(null)

  useEffect(() => {
    if (!isOpen) return
    store.lenis?.stop()

    // Entrance animation is pure CSS (see `menu-rise` in chrome.css)
    panelRef.current?.querySelector('.menu-link')?.focus({ preventScroll: true })

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      store.lenis?.start()
    }
  }, [isOpen, onClose])

  const navigateTo = (id) => {
    onClose()
    setTimeout(() => scrollToId(id, 1.8), 150)
  }

  if (!isOpen) return null

  return (
    <div className="menu-overlay" role="dialog" aria-modal="true" aria-label="Menu">
      <div className="menu-backdrop" onClick={onClose} />

      <div className="menu-panel" ref={panelRef}>
        <nav className="menu-list" aria-label="Sections">
          {NAV_ITEMS.map((item, idx) => {
            // store.activeIdx counts the hero as 0, so menu rows start at 1
            const isActive = idx + 1 === activeIdx
            return (
              <button
                key={item.id}
                type="button"
                className={`menu-link${isActive ? ' is-active' : ''}`}
                style={{ '--i': idx }}
                aria-current={isActive ? 'location' : undefined}
                onClick={() => navigateTo(item.id)}
              >
                <span>{item.label}</span>
                <span className="menu-link-arrow" aria-hidden="true">→</span>
              </button>
            )
          })}
        </nav>

        <div className="menu-footer">
          <a href={`mailto:${profile.email}`} className="menu-email">{profile.email}</a>
          <div className="menu-socials">
            <a href={profile.github} target="_blank" rel="noreferrer">GitHub</a>
            <a href={profile.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>
          </div>
        </div>
      </div>
    </div>
  )
}
