// Icons for the Skills list. Logos come from simple-icons (CC0); REST and CI/CD
// are concepts with no logo, so they get simple 24×24 glyphs drawn to match.
// `color` is the hover tint; a few brand colours are adjusted for legibility
// on the cream background.
import {
  siAngular,
  siExpress,
  siGit,
  siJavascript,
  siJenkins,
  siMongodb,
  siNextdotjs,
  siNodedotjs,
  siPostgresql,
  siReact,
  siReactivex,
  siTailwindcss,
  siTypescript,
} from 'simple-icons'

const brand = (icon, color) => ({ path: icon.path, color: color ?? `#${icon.hex}` })

export const SKILL_ICONS = {
  React: brand(siReact, '#149eca'),
  Angular: brand(siAngular, '#dd0031'),
  'Next.js': brand(siNextdotjs),
  TypeScript: brand(siTypescript),
  JavaScript: brand(siJavascript, '#c9a400'),
  Tailwind: brand(siTailwindcss),
  'Node.js': brand(siNodedotjs),
  Express: brand(siExpress),
  MongoDB: brand(siMongodb),
  PostgreSQL: brand(siPostgresql),
  RxJS: brand(siReactivex),
  Git: brand(siGit),
  Jenkins: brand(siJenkins),
  // { } — request/response braces
  REST: {
    stroke: true,
    path: 'M8 3H7a2 2 0 0 0-2 2v4a2 2 0 0 1-2 2 2 2 0 0 1 2 2v4a2 2 0 0 0 2 2h1M16 3h1a2 2 0 0 1 2 2v4a2 2 0 0 0 2 2 2 2 0 0 0-2 2v4a2 2 0 0 1-2 2h-1',
    color: '#0f766e',
  },
  // build → deploy loop
  'CI/CD': {
    stroke: true,
    path: 'M21 12a9 9 0 0 1-15.5 6.2M3 12A9 9 0 0 1 18.5 5.8M18.5 2v3.8h-3.8M5.5 22v-3.8h3.8',
    color: '#7c3aed',
  },
}
