// ─────────────────────────────────────────────────────────────
// The scroll timeline. Every chapter is a <section id={id}> whose
// scroll range drives the 476-frame render sequence.
//
//   frames: [[t, frame], …]  — t = 0 when the section's top reaches the
//   top of the viewport, t = 1 when the next section's top does.
//   Sections are contiguous, so the timeline is continuous.
//
//   vh: section height in viewport heights (null = height from content).
//   Content inside `.chapter-pin` stays pinned for (vh - 100) vh.
// ─────────────────────────────────────────────────────────────

export const TOTAL_FRAMES = 476

// Rhythm per chapter — the camera only moves while the screen is clear of copy:
//   t = 0 … pin end   copy reveals and reads; the frame barely drifts
//   pin end … +30vh   copy fades out (CSS --x); frame still held
//   then … t = 1      camera moves to the next chapter's pose
// Pin end = (vh - 100) / vh. Each chapter arrives on its hold frame at t = 0.
export const CHAPTERS = [
  // Name is gone by frame ~44 (t ≈ 0.63); he turns to profile on an empty screen.
  { id: 'hero', num: '00', label: 'Intro', vh: 100, frames: [[0, 0], [0.45, 28], [1, 76]] },
  // Profile, head left → copy right. Pin ends 0.583.
  { id: 'about', num: '01', label: 'About', vh: 240, frames: [[0, 76], [0.583, 90], [0.7, 92], [1, 158]] },
  // Head on the right → copy left. Pin ends 0.6.
  { id: 'skills', num: '02', label: 'Skills', vh: 250, frames: [[0, 158], [0.6, 190], [0.72, 193], [1, 237]] },
  // Centred and frozen on frame_0238.webp (index 237 — indices are 0-based) while the project ring turns. Pin ends 0.821 (longer: 9 projects).
  { id: 'work', num: '03', label: 'Work', vh: 560, frames: [[0, 237], [0.86, 237], [1, 316]] },
  // Close-up on the "I ♥ CODE" sticker. Pin ends 0.583.
  { id: 'craft', num: '04', label: 'Craft', vh: 240, frames: [[0, 316], [0.583, 336], [0.7, 338], [1, 421]] },
  // Close-up on the Angular sticker. Pin ends 0.583.
  { id: 'experience', num: '05', label: 'Experience', vh: 240, frames: [[0, 421], [0.583, 436], [0.7, 438], [1, 475]] },
  // Pulled back to the front pose; holds to the end.
  { id: 'contact', num: '06', label: 'Contact', vh: 170, frames: [[0, 475], [1, 475]] },
]

// Where the subject sits horizontally in each frame (0..1 of image width).
// Used on narrow screens to pan the cropped image so he stays in view.
export const FOCUS_X = [
  [0, 0.5], [40, 0.5], [76, 0.41], [91, 0.37], [106, 0.44], [121, 0.5], [136, 0.53],
  [151, 0.66], [166, 0.73], [196, 0.71], [211, 0.53], [226, 0.5], [286, 0.5],
  [316, 0.56], [346, 0.5], [391, 0.42], [421, 0.5], [451, 0.36], [466, 0.5], [476, 0.5],
]


// Piecewise-linear lookup; the canvas lerps toward the result, which
// rounds off the corners where the camera enters and leaves a hold.
export function interp(pairs, x) {
  if (x <= pairs[0][0]) return pairs[0][1]
  for (let i = 0; i < pairs.length - 1; i++) {
    const [x0, y0] = pairs[i]
    const [x1, y1] = pairs[i + 1]
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / Math.max(1e-6, x1 - x0)
  }
  return pairs[pairs.length - 1][1]
}
