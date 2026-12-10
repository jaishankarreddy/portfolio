import { profile } from '../content'

/**
 * Split 3-depth hero typography:
 * - HeroNameBack (z 1): "Jaishankar" behind the cutout avatar.
 * - HeroNameFront (z 3): "Reddy" in front of him, plus a quiet footer
 *   (role label + scroll cue) that fades out together with the name.
 *
 * Parallax / fade vars (--hx, --hy, --hs, --ha) are driven every frame by
 * ScrollCanvas so all planes move in depth lock. Each word is split into
 * letters for the intro: they rise out of a mask once the preloader opens.
 */
// Deterministic 0..1 noise per letter, so the burst is the same on every visit
const rand = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

/**
 * Each letter carries its own burst vector (--dx/--dy/--dz/--rx/--ry/--rz);
 * CSS multiplies it by --hf (0..1, set by ScrollCanvas) so the name blows
 * apart toward the camera as the first frames play.
 */
function Letters({ text, start, seed, lift }) {
  const chars = [...text]
  const mid = (chars.length - 1) / 2
  return chars.map((ch, i) => {
    const side = (i - mid) / Math.max(1, mid) // -1 … 1
    const r = (k) => rand(seed + i * 7 + k)
    const style = {
      '--i': i,
      '--start': `${start}s`,
      '--dx': `${(side * 55 + (r(1) - 0.5) * 18).toFixed(1)}vw`,
      '--dy': `${(lift * (20 + r(2) * 40) + (r(3) - 0.5) * 30).toFixed(1)}vh`,
      '--dz': `${Math.round(300 + r(4) * 700)}px`,
      '--rx': `${Math.round((r(5) - 0.5) * 540)}deg`,
      '--ry': `${Math.round((r(6) - 0.5) * 540)}deg`,
      '--rz': `${Math.round((r(7) - 0.5) * 120)}deg`,
    }
    return (
      <span key={i} className="hero-letter" style={style}>
        {ch}
      </span>
    )
  })
}

export function HeroNameBack() {
  return (
    <div id="hero-name-back" className="hero-name-layer hero-name-layer--back" aria-hidden="true">
      <div className="hero-name-stage hero-name-stage--back">
        <div className="hero-name-word hero-name-word--top">
          <Letters text="Jaishankar" start={0.1} seed={3} lift={-1} />
          {/* zero-size marker on the text baseline; ScrollCanvas reads it to align the ghost name */}
          <span className="baseline-probe" />
        </div>
      </div>
    </div>
  )
}

export function HeroNameFront() {
  return (
    <div id="hero-name-front" className="hero-name-layer hero-name-layer--front" aria-hidden="true">
      <div className="hero-name-stage hero-name-stage--front">
        <div className="hero-name-word hero-name-word--bottom">
          <Letters text="Reddy" start={0.42} seed={41} lift={1} />
        </div>
      </div>
      <div className="hero-foot">
        <span className="hero-role">
          {profile.role} <span className="hero-role-sep">·</span> {profile.location}
        </span>
        <span className="hero-scroll">
          Scroll
          <span className="hero-scroll-line" />
        </span>
      </div>
    </div>
  )
}
