import { refreshFeed } from '../server/feed.mjs'
import snapshot from '../public/data/feed.json' with { type: 'json' }

export default async function handler(request, response) {
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET')
    return response.status(405).json({ error: 'Method not allowed' })
  }

  const result = await refreshFeed(snapshot)
  const healthy = result.sources.every(source => source.state === 'ok')
  response.setHeader('Cache-Control', 'public, max-age=0, must-revalidate')
  response.setHeader('Vercel-CDN-Cache-Control', 's-maxage=' + (healthy ? '21600' : '900') + ', stale-while-revalidate=3600')
  return response.status(200).json(result)
}
