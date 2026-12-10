// ─────────────────────────────────────────────────────────────
// All editable text / links for the portfolio live here.
// ─────────────────────────────────────────────────────────────

export const profile = {
  name: 'Jaishankar Reddy',
  role: 'Full Stack Developer',
  location: 'Bengaluru, India',
  email: 'jaishankar63663@gmail.com',
  github: 'https://github.com/jaishankarreddy',
  linkedin: 'https://www.linkedin.com/in/jaishankar-reddy-v-9a65ab314/',
}

export const about = {
  // First thing after the hero — says plainly what you do
  heading: 'Full stack developer',
  manifesto:
    "I'm Jaishankar. I build complete web products — Angular, React and Next.js on the frontend, Node.js and Express behind them — then make them fast, findable and live, from the API to the deploy.",
  stats: [
    { value: '6', label: 'Client sites live in production' },
    { value: '5+', label: 'ERP modules built in Angular' },
    { value: '90+', label: 'Lighthouse scores, up from ~60' },
  ],
}

export const skills = {
  heading: 'Skills & tools',
  intro: 'The tools I reach for, from the first commit to production.',
  groups: [
    { label: 'Frontend', items: ['React', 'Angular', 'Next.js', 'TypeScript', 'JavaScript', 'Tailwind'] },
    { label: 'Backend & data', items: ['Node.js', 'Express', 'MongoDB', 'REST'] },
    { label: 'Systems', items: ['Git', 'Jenkins', 'CI/CD'] },
  ],
}

// type: 'company' = built at D Square Consulting, 'freelance' = independent client work.
// Company projects come first, then freelance — the ring and labels follow this order.
export const work = {
  heading: 'Selected work',
  groups: {
    company: { label: 'Company project', short: 'Company', by: 'D Square Consulting' },
    freelance: { label: 'Freelance', short: 'Freelance', by: 'Independent client' },
  },
  projects: [
    {
      slug: 'srgs_bangalore',
      type: 'company',
      title: 'Shri Ram Global School',
      kind: 'School website & admissions',
      stack: 'Angular, Tailwind',
      image: '/assets/projects/srgs_bangalore/home.webp?v=3',
      depth: '/assets/projects/srgs_bangalore/home_depth.webp?v=3',
      url: 'https://srgsbangalore.com/',
    },
    {
      slug: 'varnika_insights',
      type: 'company',
      title: 'Varnika Insights',
      kind: 'Talent management firm',
      stack: 'Next.js, TypeScript',
      image: '/assets/projects/varnika_insights/home.webp?v=3',
      depth: '/assets/projects/varnika_insights/home_depth.webp?v=3',
      url: 'https://www.varnikainsights.com/',
    },
    {
      slug: 'dhi_innovations',
      type: 'company',
      title: 'DHI Innovations',
      kind: 'Managed workspaces & coworking',
      stack: '', // TODO: add the stack
      image: '/assets/projects/dhi_innovations/home.webp?v=3',
      depth: '/assets/projects/dhi_innovations/home_depth.webp?v=3',
      url: 'https://dhiinnovations.com/',
    },
    {
      slug: 'campus_consulting',
      type: 'company',
      title: 'Campus Consulting',
      kind: 'Study-abroad consultancy',
      stack: 'Next.js, Tailwind, Sanity',
      image: '/assets/projects/campus_consulting/home.webp?v=3',
      depth: '/assets/projects/campus_consulting/home_depth.webp?v=3',
      url: 'https://www.campusconsulting.in/',
    },
    {
      slug: 'ayra_cars',
      type: 'freelance',
      title: 'Ayra Cars',
      kind: 'Pre-owned cars & bikes marketplace',
      stack: 'Angular, Node.js, MongoDB',
      image: '/assets/projects/ayra_cars/home.webp?v=3',
      depth: '/assets/projects/ayra_cars/home_depth.webp?v=3',
      url: 'https://ayracars.in/',
    },
    {
      slug: 'republic_fitness',
      type: 'freelance',
      title: 'Republic Fitness',
      kind: 'Strength & conditioning gym',
      stack: 'Next.js, Sanity, Tailwind',
      image: '/assets/projects/republic_fitness/home.webp?v=3',
      depth: '/assets/projects/republic_fitness/home_depth.webp?v=3',
      url: 'https://republicfitness.in/',
    },
    // Concept builds: designed and built as demos for a client, not launched for them
    {
      slug: 'prism_design',
      type: 'freelance',
      concept: true,
      title: 'Prism Design House',
      kind: 'Interior design studio',
      stack: '', // TODO: add the stack
      image: '/assets/projects/prism_design/home.webp?v=3',
      depth: '/assets/projects/prism_design/home_depth.webp?v=3',
      url: 'https://prism-design.your-site.workers.dev/',
    },
    {
      slug: 'kodak_smile',
      type: 'freelance',
      concept: true,
      title: 'Kodak Smile Photo Express',
      kind: 'Wedding & portrait photography',
      stack: '', // TODO: add the stack
      image: '/assets/projects/kodak_smile/home.webp?v=3',
      depth: '/assets/projects/kodak_smile/home_depth.webp?v=3',
      url: 'https://kodak-smile-photo-express.your-site.workers.dev/',
    },
    {
      slug: 'tiny_pictures',
      type: 'freelance',
      concept: true,
      title: 'Tiny Pictures',
      kind: 'Newborn & kids photo studio',
      stack: '', // TODO: add the stack
      image: '/assets/projects/tiny_pictures/home.webp?v=3',
      depth: '/assets/projects/tiny_pictures/home_depth.webp?v=3',
      url: 'https://tiny-pictures-studio.your-site.workers.dev/',
    },
  ],
}

// How a project runs — dealt out as four cards in the Process section
export const process = {
  heading: 'How I work',
  steps: [
    { title: 'Discover', body: 'Understand the business, the users and what success looks like before a line of code.' },
    { title: 'Design', body: 'Shape the interface and the motion together, and prototype the tricky parts early.' },
    { title: 'Build', body: 'Angular or Next.js on top, Node.js and a solid data layer underneath. Typed and reviewed.' },
    { title: 'Ship', body: 'Fast, accessible, SEO-ready releases — then measure what people do and keep improving.' },
  ],
}

export const craft = {
  heading: 'I care about every frame',
  body: 'Clean architecture underneath, smooth and fast on the surface. The details people never notice are the ones I spend the most time on.',
}

export const experience = {
  jobs: [
    {
      company: 'D Square Consulting Services',
      companyUrl: 'http://dsquareconsulting.com/',
      role: 'Full Stack Developer',
      period: 'Aug 2025 — Present',
      body:
        'Joined as an intern, full-time since November 2025. I build Campus Suite, an education ERP, and ship client websites end to end.',
      highlights: [
        '5+ Campus Suite modules in Angular — leave, grievance, academics, fees',
        'Client sites in Next.js with Sanity CMS, so clients edit content themselves',
        'Lighthouse scores raised from ~60 to 90+, plus SEO and analytics setup',
        'Deploys on AWS EC2 with Jenkins CI/CD; mentored 3 interns',
      ],
    },
  ],
}

export const contact = {
  heading: "Let's build together",
  body: "I'm open to new roles, collaborations, or just a good conversation about the web. Drop me a line.",
}

// Sticker wall — "Things I care about". Each sticker is decorative; the
// list underneath carries the same words for screen readers.
export const care = {
  heading: 'Things I care about',
  values: ['Built by hand, no templates', 'Shipping fast', 'Pixel-perfect detail', 'Clean, readable code', 'Accessible by default', 'Angular, Next.js and Node.js'],
}

// Services receipt — timelines are starting estimates; edit freely.
export const services = {
  heading: 'What you get',
  intro: 'Fixed scope, honest timelines, and code you can keep building on after I hand it over.',
  items: [
    { name: 'Landing page', value: '1–2 wks' },
    { name: 'Full web app', value: '4–8 wks' },
    { name: 'Design to code', value: '1–3 wks' },
    { name: 'Performance audit', value: '3–5 days' },
    { name: 'Ongoing support', value: 'monthly' },
  ],
  included: ['Responsive on every screen', 'Accessible and SEO-ready', 'Source code and handover notes'],
  stamp: 'Booking 2027',
}
