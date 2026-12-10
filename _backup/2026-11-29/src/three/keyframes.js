// One pose per section (same order as SECTION_IDS).
// x      → horizontal offset as a fraction of HALF the viewport width (-1 = left edge, 1 = right edge)
// y      → vertical world offset (camera sees ~3.2 units of height)
// rotY   → body turn in radians (+ turns his face toward screen-right)
// tilt   → head tilt (z) in radians
// scale  → overall size
// lookX/lookY → where the eyes look when the cursor is centred (-1..1)
// smile / open → mouth shape (0..1)  ·  brow → eyebrow raise (-1..1)
export const KEYFRAMES = [
  // 0 about — centred, big, eyes off to the side, skeptical smirk
  { x: 0, y: -0.62, rotY: 0, tilt: 0.02, scale: 1.08, lookX: 1, lookY: 0.05, smile: 0, open: 0, brow: 0 },
  // 1 skills — left side, turned toward the text
  { x: -0.5, y: -0.62, rotY: 0.38, tilt: 0.04, scale: 1.1, lookX: 0.85, lookY: 0.1, smile: 0.3, open: 0, brow: -0.2 },
  // 2 experience — right side, looking down at the laptop
  { x: 0.48, y: -0.72, rotY: -0.55, tilt: 0.08, scale: 0.88, lookX: -0.2, lookY: -0.9, smile: 0.7, open: 0, brow: 0.1 },
  // 3 project — right side, glancing at the card
  { x: 0.55, y: -0.58, rotY: -0.22, tilt: -0.03, scale: 1.0, lookX: -0.6, lookY: 0, smile: 0.85, open: 0, brow: 0.3 },
  // 4 tech stack — centred, excited, mouth open
  { x: 0, y: -0.78, rotY: 0, tilt: 0, scale: 1.0, lookX: 0, lookY: 0.05, smile: 0.4, open: 1, brow: 0.8 },
  // 5 contact — right side, friendly smile
  // (the GLB's only_contact waving arm appears here)
  { x: 0.42, y: -0.78, rotY: -0.12, tilt: 0.03, scale: 0.98, lookX: 0, lookY: 0.05, smile: 0.8, open: 0, brow: 0.4 },
]

const smooth = (t) => t * t * (3 - 2 * t)

/** Interpolate keyframes at continuous index p. Returns a fresh object. */
export function sample(p) {
  const last = KEYFRAMES.length - 1
  const c = Math.min(Math.max(p, 0), last)
  const i = Math.min(Math.floor(c), last - 1)
  const t = smooth(c - i)
  const a = KEYFRAMES[i]
  const b = KEYFRAMES[i + 1]
  const out = {}
  for (const k in a) out[k] = a[k] + (b[k] - a[k]) * t
  return out
}

/** 1 when p sits exactly on section `index`, fading to 0 one section away. */
export const weight = (p, index) => Math.max(0, 1 - Math.abs(p - index))
