import { about, profile } from '../content'

/** Words that brighten one by one as --q passes their threshold */
function Words({ text, from, to }) {
  const tokens = text.split(/\s+/)
  return tokens.map((w, i) => (
    <span key={i} className="w" style={{ '--a': (from + ((to - from) * i) / tokens.length).toFixed(3) }}>
      {w}{' '}
    </span>
  ))
}

/**
 * Odometer: each digit is a strip 0–9 0–9 that rolls up to its value as --q
 * passes --a (two turns, so it visibly spins rather than nudging).
 */
function Odometer({ value, a }) {
  let k = 0
  return (
    <span className="odo" aria-label={value}>
      {[...value].map((ch, i) =>
        /\d/.test(ch) ? (
          <span key={i} className="odo-d" aria-hidden="true">
            <span className="odo-sizer">{ch}</span>
            <span className="odo-col" style={{ '--t': Number(ch) + 10, '--a': (a + k++ * 0.04).toFixed(3) }}>
              {Array.from({ length: 20 }, (_, d) => <span key={d}>{d % 10}</span>)}
            </span>
          </span>
        ) : (
          <span key={i} aria-hidden="true">{ch}</span>
        ),
      )}
    </span>
  )
}

// Deterministic per-letter scatter: where each paper letter blows to on scroll
const rnd = (i, s) => {
  const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453
  return x - Math.floor(x)
}

function Line({ word, side, offset }) {
  return (
    <span className={`mh-line mh-line--${side}`}>
      {[...word].map((c, i) => {
        const k = i + offset
        const dir = side === 'a' ? -1 : 1
        const style = {
          '--i': k,
          '--dx': `${(dir * (14 + rnd(k, 1) * 26)).toFixed(1)}vw`,
          '--dy': `${(dir * (12 + rnd(k, 2) * 40) * (rnd(k, 3) > 0.25 ? 1 : -1)).toFixed(1)}vh`,
          '--dr': `${(dir * (14 + rnd(k, 4) * 50)).toFixed(0)}deg`,
          '--hr': `${((rnd(k, 5) - 0.5) * 16).toFixed(1)}deg`,
        }
        return (
          <span key={i} className="mh-ch" style={style}>
            <span>{c}</span>
          </span>
        )
      })}
    </span>
  )
}

/**
 * HERO — an editorial poster: the name set huge along the bottom, a line about
 * the work. Scrolling blows the name's
 * letters apart like paper cut-outs and the About copy takes the stage.
 */
export default function Hero() {
  const [first, ...rest] = profile.name.split(' ')
  const last = rest.join(' ')
  return (
    <section id="hero" className="hero" data-scene aria-label={`${profile.name} — ${profile.role}`}>
      <span id="about" className="anchor" style={{ top: '36%' }} />
      <div className="scene-pin hero-pin">
        <div className="mh">
          <h1 className="mh-name" aria-label={`${profile.name}, ${profile.role}`}>
            <Line word={first} side="a" offset={0} />
            <span className="mh-row">
              <span className="mh-meta" aria-hidden="true">
                {profile.role}<br />{profile.location}
              </span>
              <Line word={last} side="b" offset={first.length} />
            </span>
          </h1>
        </div>

        <div className="hero-about">
          <div className="hero-about-copy">
            <h2 className="heading rv" style={{ '--a': 0.02 }}>{about.heading}</h2>
            <p className="manifesto">
              <Words text={about.manifesto} from={0.08} to={0.6} />
            </p>
          </div>
          <dl className="stats">
            {about.stats.map((s, i) => (
              <div key={s.label} className="stat rv" style={{ '--a': 0.3 + i * 0.06 }}>
                <dt className="stat-value"><Odometer value={s.value} a={0.3 + i * 0.06} /></dt>
                <dd className="stat-label">{s.label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  )
}
