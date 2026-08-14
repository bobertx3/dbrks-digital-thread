import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, type Plugin, type Connect } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Dev-only mock for the `/api/*` endpoints that are served by deploy/server.py
 * (Lakebase-backed) in production. Without this, `npm run dev` shows the digital
 * twin (bundled fixtures) but the lot log + thread panels stay empty, because
 * their loader hooks fetch `/api/digital-thread`, `/api/thread-meta`, and
 * `/api/lot-thread/{id}`. We serve those from the same bundled mocks the backend
 * is seeded from, so the full page works locally with no backend. Only runs in
 * the Vite dev server — the production build (served by server.py) is untouched.
 */
const MOCK = resolve(import.meta.dirname, '..', 'mock')
const readMock = (name: string) => JSON.parse(readFileSync(resolve(MOCK, name), 'utf8'))

function devApiMock(): Plugin {
  const json = (res: Parameters<Connect.NextHandleFunction>[1], body: unknown, status = 200) => {
    res.statusCode = status
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify(body))
  }
  return {
    name: 'dev-api-mock',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? '').split('?')[0]
        if (!url.startsWith('/api/')) return next()
        try {
          if (url === '/api/digital-thread') return json(res, readMock('digital_thread.json'))
          if (url === '/api/thread-meta') {
            const t = readMock('lot_threads.json')
            return json(res, { tagline: t.tagline, spec_note: t.spec_note, stages: t.stages })
          }
          const m = url.match(/^\/api\/lot-thread\/(.+)$/)
          if (m) {
            const id = decodeURIComponent(m[1])
            const thread = readMock('lot_threads.json').threads[id]
            return thread ? json(res, thread) : json(res, { detail: `no thread for ${id}` }, 404)
          }
          // Lot-action write-back: acknowledge so the UI's happy path works in dev.
          if (url === '/api/lot-actions') {
            return req.method === 'POST' ? json(res, { ok: true }) : json(res, { actions: [] })
          }
        } catch (e) {
          return json(res, { detail: String(e) }, 500)
        }
        return next()
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), devApiMock()],
  server: {
    port: 5273,
    // The mock JSON fixtures live in ../mock, outside the app root. Allow Vite
    // to serve from the repo root so the loader can import them directly in dev.
    fs: { allow: ['..'] },
  },
})
