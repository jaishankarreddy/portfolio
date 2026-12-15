import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The Content-Security-Policy in public/_headers allows index.html's inline
// script by its hash. After each build this writes the current hash(es) into
// dist/_headers, so editing that script can never silently break the page.
function cspHashes() {
  let outDir = 'dist'
  return {
    name: 'csp-hashes',
    apply: 'build',
    configResolved(c) { outDir = resolve(c.root, c.build.outDir) },
    closeBundle() {
      const html = readFileSync(resolve(outDir, 'index.html'), 'utf8')
      const headers = resolve(outDir, '_headers')
      if (!existsSync(headers)) return
      const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
        .map(([, js]) => `'sha256-${createHash('sha256').update(js).digest('base64')}'`)
      const out = readFileSync(headers, 'utf8').replace(/script-src 'self'( '[^']*')*/, `script-src 'self' ${hashes.join(' ')}`)
      writeFileSync(headers, out)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), cspHashes()],
})
