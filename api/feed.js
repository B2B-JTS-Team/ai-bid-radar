import { getCache } from '@vercel/functions'
import { refreshFeed } from '../server/feed.mjs'
import snapshot from '../public/data/feed.json' with { type: 'json' }

const cache = getCache({ namespace: 'ai-bid-radar-v1' })
const feedKey = 'latest-source-results'
const oneWeek = 7 * 24 * 60 * 60

export default async function handler(request, response) {
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET')
    return response.status(405).json({ error: 'Method not allowed' })
  }

  const cached = await cache.get(feedKey).catch(() => null)
  const previous = Array.isArray(cached?.items) && cached.checkedAt > snapshot.checkedAt ? cached : snapshot
  const recentlyChecked = cached?.checkedAt && Date.now() - Date.parse(cached.checkedAt) < 90_000
  const result = recentlyChecked && previous === cached ? cached : await refreshFeed(previous)
  const healthy = result.sources.every(source => source.state === 'ok')

  if (result !== cached && result.sources.some(source => source.state !== 'failed')) {
    await cache.set(feedKey, result, { ttl: oneWeek }).catch(() => {})
  }

  response.setHeader('Cache-Control', 'public, max-age=0, must-revalidate')
  response.setHeader('Vercel-CDN-Cache-Control', 's-maxage=' + (healthy ? '180' : '90') + ', stale-while-revalidate=120')
  return response.status(200).json(result)
}
