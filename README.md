# Jaishankar Reddy — scroll portfolio

A scroll-driven portfolio built from pinned scenes and 2D/3D transitions.
(The avatar frame-sequence version lives on the `main` branch.)

```
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
npm run lint     # oxlint
```

## Stack

| W## Stack

| What | Where |
| --- | --- |
| React 19 + Vite, smooth scroll (Lenis) | `src/App.jsx` |
| Scroll store: `--p` per `[data-scene]`, `--q` per section, `--v` per `[data-view]`, `--vel` | `src/scrollStore.js` |
| Hero: dot-particle name → 3D globe (Canvas 2D) | `src/components/DotHero.jsx` |
| Tunnel, skills drum, shutter, film-strip work, process deck, bands, experience, contact | `src/components/Sections.jsx` |
| All motion styles | `src/styles/motion.css` |
| Fluid cursor / card depth hover (raw WebGL) | `src/webgl/` |
| Tech-stack physics pile | `src/physics/TechStackFlipSim.js` |
| All text, links, projects | `src/content.js` |

e notes

- Every animation loop stops when it has nothing to do: the fluid cursor sleeps
  after the trail fades, card shaders run only while hovered, the physics pile
  pauses off-screen, and the work ring / hero name skip DOM writes when nothing
  changed.
- The header listens to the scroll store instead of polling layout each frame.
- Frames near the scroll position are decoded ahead with `img.decode()` so
  `drawImage` never decodes synchronously.
