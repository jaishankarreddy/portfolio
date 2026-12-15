// Light / dark theme. The initial value is set by an inline script in
// index.html (before first paint) so there is never a flash of the wrong theme.
const KEY = 'theme'
const META = { light: '#f3f2ef', dark: '#121213' }

export const getTheme = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')

function apply(t) {
  document.documentElement.dataset.theme = t
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META[t])
  try { localStorage.setItem(KEY, t) } catch { /* private mode */ }
  window.dispatchEvent(new CustomEvent('themechange', { detail: t }))
}

// The switch effects (burn.js: fire going dark, ice going light) are their own
// chunk: fetched, and their shaders compiled, when the pointer reaches the
// toggle — never during the page load.
let burnMod = null
const loadBurn = () => (burnMod ??= import('./burn.js'))
export function warmBurn() {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  loadBurn().then((m) => m.warm()).catch(() => {})
}

export function toggleTheme(x, y) {
  const next = getTheme() === 'dark' ? 'light' : 'dark'
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!document.startViewTransition || reduced) return apply(next)
  loadBurn().then((m) => (next === 'dark' ? m.burn : m.freeze)(x, y, () => apply(next))).catch(() => apply(next))
}
