interface CacheEntry {
  expiresAt: number
  payload: Record<string, unknown>
}

const edgeCache = new Map<string, CacheEntry>()

function getTtlMs(endpoint: string): number {
  if (endpoint.includes('live=all') || endpoint.startsWith('/fixtures/events')) {
    return 15 * 60 * 1000
  }
  if (endpoint.startsWith('/fixtures/headtohead') || endpoint.startsWith('/predictions')) {
    return 24 * 60 * 60 * 1000
  }
  if (endpoint.startsWith('/standings')) {
    return 12 * 60 * 60 * 1000
  }
  if (
    endpoint.startsWith('/fixtures/statistics') ||
    endpoint.startsWith('/fixtures/players') ||
    endpoint.startsWith('/odds') ||
    endpoint.startsWith('/fixtures')
  ) {
    return 8 * 60 * 60 * 1000
  }
  return 12 * 60 * 60 * 1000
}

export default async function handler(req: { url?: string }, res: { status: (code: number) => { json: (body: unknown) => void } }) {
  const apiKey = process.env.APIFOOTBALL_KEY || ''
  if (!apiKey) {
    return res.status(200).json({
      configured: false,
      cached: false,
      results: 0,
      response: [],
      message: 'APIFOOTBALL_KEY não configurada no servidor.',
    })
  }

  const url = new URL(req.url || '/api/football/status', 'http://localhost')
  const targetPath = url.pathname.replace(/^\/api\/football/, '') || '/status'
  const cleanParams = new URLSearchParams(url.searchParams)
  const forceRefresh = cleanParams.get('_refresh') === '1'
  cleanParams.delete('_refresh')

  const cleanQuery = cleanParams.toString()
  const cacheKey = `${targetPath}${cleanQuery ? `?${cleanQuery}` : ''}`
  const now = Date.now()

  const cached = edgeCache.get(cacheKey)
  if (!forceRefresh && cached && cached.expiresAt > now) {
    return res.status(200).json({ ...cached.payload, configured: true, cached: true })
  }

  const upstreamUrl = `https://v3.football.api-sports.io${cacheKey}`
  const upstreamRes = await fetch(upstreamUrl, {
    headers: { 'x-apisports-key': apiKey, Accept: 'application/json' },
  })
  const data = (await upstreamRes.json()) as Record<string, unknown>

  const wrapped = {
    ...data,
    configured: true,
    cached: false,
    cachedAt: new Date(now).toISOString(),
    quota: {
      remaining: upstreamRes.headers.get('x-ratelimit-requests-remaining'),
      limit: upstreamRes.headers.get('x-ratelimit-requests-limit'),
    },
  }

  if (upstreamRes.ok) {
    edgeCache.set(cacheKey, { expiresAt: now + getTtlMs(cacheKey), payload: wrapped })
  }

  return res.status(upstreamRes.status).json(wrapped)
}
