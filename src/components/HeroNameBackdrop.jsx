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
function Letters({ text, start }) {
  return [...text].map((ch, i) => (
    <span key={i} className="hero-letter" style={{ '--i': i, '--start': `${start}s` }}>
      {ch}
    </span>
  ))
}

export function HeroNameBack() {
  return (
    <div id="hero-name-back" className="hero-name-layer hero-name-layer--back" aria-hidden="true">
      <div className="hero-name-stage hero-name-stage--back">
        <div className="hero-name-word hero-name-word--top">
          <Letters text="Jaishankar" start={0.1} />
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
          <Letters text="Reddy" start={0.42} />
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
