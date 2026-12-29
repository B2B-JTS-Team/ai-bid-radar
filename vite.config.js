import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { readFile } from 'node:fs/promises'
import { handleEgpSearch } from './server/egp.mjs'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'local-procurement-api',
      configureServer(server) {
        server.middlewares.use('/api/egp', async (request, response) => {
          response.setHeader('Content-Type', 'application/json; charset=utf-8')
          try {
            const { status, data } = await handleEgpSearch(new URL(request.url, 'http://localhost').searchParams)
            response.statusCode = status
            response.end(JSON.stringify(data))
          } catch {
            response.statusCode = 503
            response.end(JSON.stringify({ error: 'Government Spending is temporarily unavailable' }))
          }
        })
        server.middlewares.use('/api/feed', async (_request, response) => {
          response.setHeader('Content-Type', 'application/json; charset=utf-8')
          response.end(await readFile(new URL('./public/data/feed.json', import.meta.url), 'utf8'))
        })
      }
    }
  ],
  server: { allowedHosts: process.env.CODEX_PREVIEW_HOST ? [process.env.CODEX_PREVIEW_HOST] : [] }
})
