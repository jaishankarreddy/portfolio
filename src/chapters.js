// ─────────────────────────────────────────────────────────────
// Section ids in page order. The scroll store tracks which one owns the
// viewport (for the menu) and writes --q / --x on each.
// (The frame-sequence version of the site lives on the `main` branch.)
// ─────────────────────────────────────────────────────────────

export const TOTAL_FRAMES = 1

const still = [[0, 0], [1, 0]]
export const CHAPTERS = [
  { id: 'hero', label: 'Intro', frames: still },
  { id: 'about', label: 'About', frames: still },
  { id: 'skills', label: 'Skills', frames: still },
  { id: 'work', label: 'Work', frames: still },
  { id: 'process', label: 'Process', frames: still },
  { id: 'experience', label: 'Experience', frames: still },
  { id: 'contact', label: 'Contact', frames: still },
]

export function interp(pairs, x) {
  if (x <= pairs[0][0]) return pairs[0][1]
  for (let i = 0; i < pairs.length - 1; i++) {
    const [x0, y0] = pairs[i]
    const [x1, y1] = pairs[i + 1]
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / Math.max(1e-6, x1 - x0)
  }
  return pairs[pairs.length - 1][1]
}
