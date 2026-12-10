// Light / dark theme. The initial value is set by an inline script in
// index.html (before first paint) so there is never a flash of the wrong theme.
const KEY = 'theme'
const META = { light: '#e9e2d9', dark: '#171513' }

export const getTheme = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')

function apply(t) {
  document.documentElement.dataset.theme = t
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META[t])
  try { localStorage.setItem(KEY, t) } catch { /* private mode */ }
  window.dispatchEvent(new CustomEvent('themechange', { detail: t }))
}

// The new theme spills out from the toggle, the same ink-spill language as
// the section transitions. Falls back to an instant swap.
export function toggleTheme(x, y) {
  const next = getTheme() === 'dark' ? 'light' : 'dark'
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!document.startViewTransition || reduced) return apply(next)

  const vt = document.startViewTransition(() => apply(next))
  vt.ready.then(() => {
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 750, easing: 'cubic-bezier(0.7, 0, 0.25, 1)', pseudoElement: '::view-transition-new(root)' },
    )
  }).catch(() => {})
}
