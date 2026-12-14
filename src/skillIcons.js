// Logos for the skills list (simple-icons, imported one by one so only
// these end up in the bundle). Tools without one show a short text mark.
import {
  siAngular, siExpress, siGit, siJavascript, siJenkins, siLighthouse, siMongodb,
  siNextdotjs, siNodedotjs, siReact, siSanity, siTailwindcss, siTypescript,
} from 'simple-icons'

export const SKILL_ICONS = {
  Angular: siAngular,
  'Next.js': siNextdotjs,
  React: siReact,
  TypeScript: siTypescript,
  JavaScript: siJavascript,
  Tailwind: siTailwindcss,
  'Node.js': siNodedotjs,
  Express: siExpress,
  MongoDB: siMongodb,
  Sanity: siSanity,
  Jenkins: siJenkins,
  Git: siGit,
  Lighthouse: siLighthouse,
}

// simple-icons has no logo for these
export const SKILL_MARKS = {
  REST: '{ }',
  'AWS EC2': 'EC2',
}
