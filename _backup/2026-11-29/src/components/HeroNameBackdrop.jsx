/**
 * Split 3-depth Hero typography layers:
 * - HeroNameBack (`z-index: 1`): "Jaishankar" positioned cleanly behind the cutout avatar.
 * - HeroNameFront (`z-index: 3`): "Reddy" positioned cleanly in front of the cutout avatar.
 *
 * Parallax CSS vars (--htop-x, --htop-y, --hbot-x, --hbot-y, --h-scale, --h-alpha)
 * are driven at 60fps by ScrollCanvas so all 3 planes move in smooth depth lock.
 */
export function HeroNameBack() {
  return (
    <div id="hero-name-back" className="hero-name-layer hero-name-layer--back" aria-hidden="true">
      <div className="hero-name-stage hero-name-stage--back">
        <div className="hero-name-word hero-name-word--top">Jaishankar</div>
      </div>
    </div>
  )
}

export function HeroNameFront() {
  return (
    <div id="hero-name-front" className="hero-name-layer hero-name-layer--front" aria-hidden="true">
      <div className="hero-name-stage hero-name-stage--front">
        <div className="hero-name-word hero-name-word--bottom">Reddy</div>
      </div>
    </div>
  )
}
