import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv, type Plugin } from 'vite'

interface CacheEntry {
  expiresAt: number
  payload: unknown
}

const serverCache = new Map<string, CacheEntry>()

function getTtlMs(endpoint: string): number {
  if (endpoint.includes('live=all') || endpoint.startsWith('/fixtures/events')) {
    return 15 * 60 * 1000 // 15 min para jogos ao vivo e eventos
  }
  if (endpoint.startsWith('/fixtures/headtohead') || endpoint.startsWith('/predictions')) {
    return 24 * 60 * 60 * 1000 // 24h para dados pré-live estáticos
  }
  if (endpoint.startsWith('/standings')) {
    return 12 * 60 * 60 * 1000 // 12h para classificação
  }
  if (
    endpoint.startsWith('/fixtures/statistics') ||
    endpoint.startsWith('/fixtures/players') ||
    endpoint.startsWith('/odds') ||
    endpoint.startsWith('/fixtures')
  ) {
    return 8 * 60 * 60 * 1000 // 8h para agenda pré-live, odds e estatísticas
  }
  return 12 * 60 * 60 * 1000
}

function apiFootballProxyPlugin(apiKey: string, baseUrl: string, geminiKey: string): Plugin {
  const cleanBase = baseUrl.replace(/\/+$/, '')
  let devAuthUser: { id: string; name: string; email: string; plan: 'admin' } | null = null
  const devSignals: Array<Record<string, unknown>> = []

  return {
    name: 'api-football-proxy',
    configureServer(server) {
      server.middlewares.use('/api/ai', async (req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        if (req.method !== 'POST') {
          res.statusCode = 405
          res.end(JSON.stringify({ ok: false, error: 'Método não permitido' }))
          return
        }
        if (!geminiKey) {
          res.statusCode = 500
          res.end(JSON.stringify({ ok: false, error: 'GEMINI_API_KEY não configurada em .env.local' }))
          return
        }
        try {
          const chunks: Buffer[] = []
          for await (const chunk of req) {
            chunks.push(Buffer.from(chunk))
          }
          const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') as {
            prompt?: string
            context?: unknown
          }
          const prompt = (body.prompt || '').trim()
          if (!prompt) {
            res.statusCode = 422
            res.end(JSON.stringify({ ok: false, error: 'Prompt vazio' }))
            return
          }

          const systemInstruction =
            'Você é o Loadfut A.I., analista profissional de futebol e apostas pré-live e in-live. Responda sempre em português do Brasil, de forma objetiva, tática e direta. REGRA CRÍTICA: use EXCLUSIVAMENTE os dados reais fornecidos no contexto JSON abaixo. Nunca invente placares, jogadores ou estatísticas.'
          const userText = body.context
            ? `${prompt}\n\n[DADOS REAIS DO SISTEMA LOADFUT]\n${JSON.stringify(body.context)}`
            : prompt

          const models = ['gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.8-flash']
          let lastStatus = 502
          let lastError = 'Erro ao consultar Gemini'

          for (const model of models) {
            const controller = new AbortController()
            const timer = setTimeout(() => controller.abort(), 12000)
            try {
              const upstream = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
                {
                  method: 'POST',
                  signal: controller.signal,
                  headers: {
                    'Content-Type': 'application/json',
                    'x-goog-api-key': geminiKey,
                  },
                  body: JSON.stringify({
                    systemInstruction: { parts: [{ text: systemInstruction }] },
                    contents: [{ role: 'user', parts: [{ text: userText }] }],
                    generationConfig: { temperature: 0.4, maxOutputTokens: 1024 },
                  }),
                }
              )
              const json = (await upstream.json()) as {
                candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
                error?: { message?: string }
              }
              if (upstream.ok) {
                const reply = json.candidates?.[0]?.content?.parts?.[0]?.text || ''
                res.statusCode = 200
                res.end(JSON.stringify({ ok: true, model, reply }))
                return
              }
              lastStatus = upstream.status
              lastError = `Erro Gemini API: ${json.error?.message || upstream.status}`
              if (![404, 429, 500, 503].includes(upstream.status)) {
                break
              }
            } finally {
              clearTimeout(timer)
            }
          }

          res.statusCode = lastStatus
          res.end(JSON.stringify({ ok: false, error: lastError }))
        } catch (err) {
          res.statusCode = 502
          res.end(
            JSON.stringify({
              ok: false,
              error: err instanceof Error ? err.message : 'Erro ao consultar Gemini',
            })
          )
        }
      })
      server.middlewares.use('/api/auth', async (req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        if (req.method === 'GET') {
          res.statusCode = 200
          res.end(
            JSON.stringify({
              ok: true,
              driver: 'dev-memory',
              authenticated: devAuthUser !== null,
              user: devAuthUser,
            })
          )
          return
        }
        if (req.method === 'POST') {
          const chunks: Buffer[] = []
          for await (const chunk of req) {
            chunks.push(Buffer.from(chunk))
          }
          const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') as {
            action?: string
            name?: string
            email?: string
          }
          if (body.action === 'logout') {
            devAuthUser = null
            res.statusCode = 200
            res.end(JSON.stringify({ ok: true, authenticated: false, user: null }))
            return
          }
          devAuthUser = {
            id: `dev-${Date.now()}`,
            name: body.name || body.email?.split('@')[0] || 'Usuário',
            email: body.email || 'dev@loadfut.com',
            plan: 'admin',
          }
          res.statusCode = 200
          res.end(JSON.stringify({ ok: true, authenticated: true, user: devAuthUser }))
          return
        }
        res.statusCode = 405
        res.end(JSON.stringify({ ok: false }))
      })

      server.middlewares.use('/api/usage', (_req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.statusCode = 200
        res.end(
          JSON.stringify({
            ok: true,
            driver: 'dev-memory',
            today: {
              total: serverCache.size,
              cacheHits: serverCache.size,
              upstreamCalls: 0,
              hitRate: serverCache.size > 0 ? 100 : 0,
              avgDurationMs: 0,
            },
            topEndpoints: Array.from(serverCache.keys())
              .slice(0, 5)
              .map((k) => ({
                endpoint: k.split('?')[0] || k,
                total: 1,
                cacheHits: 1,
                upstreamCalls: 0,
              })),
          })
        )
      })

      server.middlewares.use('/api/signals', async (req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        if (req.method === 'GET') {
          res.statusCode = 200
          res.end(JSON.stringify({ ok: true, signals: devSignals }))
          return
        }
        if (req.method === 'POST') {
          const chunks: Buffer[] = []
          for await (const chunk of req) {
            chunks.push(Buffer.from(chunk))
          }
          const body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') as Record<string, unknown>
          if (body.action === 'update_result') {
            const target = devSignals.find((s) => s.id === body.id)
            if (target) target.result = body.result
            res.statusCode = 200
            res.end(JSON.stringify({ ok: true }))
            return
          }
          devSignals.unshift({
            ...body,
            id: body.id || `sig-${Date.now()}`,
            result: 'Pendente',
            createdAt: new Date().toISOString(),
          })
          res.statusCode = 200
          res.end(JSON.stringify({ ok: true }))
          return
        }
        res.statusCode = 405
        res.end(JSON.stringify({ ok: false }))
      })

      server.middlewares.use('/api/usage', (_req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.statusCode = 200
        res.end(
          JSON.stringify({
            ok: true,
            driver: 'dev-memory',
            today: {
              total: serverCache.size,
              cacheHits: serverCache.size,
              upstreamCalls: 0,
              hitRate: serverCache.size > 0 ? 100 : 0,
              avgDurationMs: 0,
            },
            topEndpoints: Array.from(serverCache.keys())
              .slice(0, 5)
              .map((k) => ({
                endpoint: k.split('?')[0] || k,
                total: 1,
                cacheHits: 1,
                upstreamCalls: 0,
              })),
          })
        )
      })

      server.middlewares.use('/api/football', async (req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8')

        const url = new URL(req.url || '/', 'http://localhost')
        const targetPath = url.pathname === '/' ? '/status' : url.pathname
        const queryString = url.search || ''
        const cacheKey = `${targetPath}${queryString}`

        if (!apiKey || apiKey === 'sua_chave_api_football_aqui') {
          res.statusCode = 200
          res.end(
            JSON.stringify({
              configured: false,
              cached: false,
              results: 0,
              response: [],
              message: 'APIFOOTBALL_KEY não configurada em .env.local',
            })
          )
          return
        }

        const forceRefresh = url.searchParams.get('_refresh') === '1'
        const cleanParams = new URLSearchParams(url.searchParams)
        cleanParams.delete('_refresh')
        const cleanQuery = cleanParams.toString()
        const cleanCacheKey = `${targetPath}${cleanQuery ? `?${cleanQuery}` : ''}`
        const upstreamUrl = `${cleanBase}${cleanCacheKey}`

        const now = Date.now()
        const cached = serverCache.get(cleanCacheKey)
        if (!forceRefresh && cached && cached.expiresAt > now) {
          res.statusCode = 200
          res.end(
            JSON.stringify({
              ...(cached.payload as Record<string, unknown>),
              configured: true,
              cached: true,
              cacheKey,
            })
          )
          return
        }

        try {
          const upstreamRes = await fetch(upstreamUrl, {
            headers: {
              'x-apisports-key': apiKey,
              Accept: 'application/json',
            },
          })

          const data = (await upstreamRes.json()) as Record<string, unknown>
          const remaining = upstreamRes.headers.get('x-ratelimit-requests-remaining') || ''
          const limit = upstreamRes.headers.get('x-ratelimit-requests-limit') || ''

          const wrapped = {
            ...data,
            configured: true,
            cached: false,
            cachedAt: new Date(now).toISOString(),
            quota: {
              remaining: remaining ? Number(remaining) : null,
              limit: limit ? Number(limit) : null,
            },
          }

          if (upstreamRes.ok && (!data.errors || Object.keys(data.errors as object).length === 0)) {
            serverCache.set(cleanCacheKey, {
              expiresAt: now + getTtlMs(cleanCacheKey),
              payload: wrapped,
            })
          }

          res.statusCode = upstreamRes.status
          res.end(JSON.stringify(wrapped))
        } catch (err) {
          res.statusCode = 502
          res.end(
            JSON.stringify({
              configured: true,
              cached: false,
              results: 0,
              response: [],
              error: err instanceof Error ? err.message : 'Erro ao conectar à API-Football',
            })
          )
        }
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiKey = env.APIFOOTBALL_KEY || ''
  const baseUrl = env.APIFOOTBALL_BASE_URL || 'https://v3.football.api-sports.io'
  const geminiKey = env.GEMINI_API_KEY || ''

  return {
    plugins: [react(), tailwindcss(), apiFootballProxyPlugin(apiKey, baseUrl, geminiKey)],
  }
})
