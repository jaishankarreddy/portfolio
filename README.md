# Jaishankar Reddy — scroll portfolio

A scroll-driven portfolio: a pre-rendered frame sequence of the avatar plays on a
`<canvas>` as you scroll, with the section copy pinned on top of it.

```
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
npm run lint     # oxlint
```

## Stack

| What | Where |
| --- | --- |
| React 19 + Vite | `src/main.jsx`, `src/App.jsx`, `src/components/` |
| Smooth scroll (Lenis) | `src/App.jsx` |
| Scroll → frame mapping, chapter timing | `src/chapters.js`, `src/scrollStore.js` |
| Frame-sequence canvas (hero cutout + 476 frames) | `src/components/ScrollCanvas.jsx`, `public/frames*/` |
| Fluid cursor (raw WebGL, sleeps when idle) | `src/webgl/FluidCursor.js` |
| Project-card depth hover (one shared WebGL context) | `src/webgl/DepthCard.js` |
| Tiny WebGL helpers used by both | `src/webgl/gl.js` |
| Tech-stack physics pile (Canvas 2D, pauses off-screen) | `src/physics/TechStackFlipSim.js` |
| Skill logos (simple-icons) | `src/skillIcons.js` |
| All text, links, projects | `src/content.js` |
| Styles | `src/index.css`, `src/styles/chrome.css` |

## Performance notes

- Every animation loop stops when it has nothing to do: the fluid cursor sleeps
  after the trail fades, card shaders run only while hovered, the physics pile
  pauses off-screen, and the work ring / hero name skip DOM writes when nothing
  changed.
- The header listens to the scroll store instead of polling layout each frame.
- Frames near the scroll position are decoded ahead with `img.decode()` so
  `drawImage` never decodes synchronously.
