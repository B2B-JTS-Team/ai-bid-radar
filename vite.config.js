import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { readFile } from 'node:fs/promises'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'local-snapshot-feed',
      configureServer(server) {
        server.middlewares.use('/api/feed', async (_request, response) => {
          response.setHeader('Content-Type', 'application/json; charset=utf-8')
          response.end(await readFile(new URL('./public/data/feed.json', import.meta.url), 'utf8'))
        })
      }
    }
  ],
  server: { allowedHosts: process.env.CODEX_PREVIEW_HOST ? [process.env.CODEX_PREVIEW_HOST] : [] }
})
