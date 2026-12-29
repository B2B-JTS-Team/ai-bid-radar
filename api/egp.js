import { handleEgpSearch } from '../server/egp.mjs'

export default async function handler(request, response) {
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET')
    return response.status(405).json({ error: 'Method not allowed' })
  }
  try {
    const params = new URL(request.url, 'https://ai-bid-radar.vercel.app').searchParams
    const { status, data } = await handleEgpSearch(params)
    if (status === 200) {
      response.setHeader('Vercel-CDN-Cache-Control', 's-maxage=' + (data.partial ? '60' : '300') + ', stale-while-revalidate=120')
    }
    return response.status(status).json(data)
  } catch (error) {
    console.warn('e-GP:', error.message)
    return response.status(503).json({ error: 'Government Spending is temporarily unavailable' })
  }
}
