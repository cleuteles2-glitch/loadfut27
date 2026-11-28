import type { LeagueGroup, MatchItem, TeamStatRow } from '../data/mockMatches'
import { getCoreLeaguePriority, isCoreLeague } from '../data/coreLeagues'

export interface ApiQuotaInfo {
  remaining: number | null
  limit: number | null
}

export interface ApiFootballEnvelope<T> {
  configured: boolean
  cached: boolean
  cachedAt?: string
  results?: number
  response: T
  quota?: ApiQuotaInfo
  errors?: Record<string, string> | string[]
  message?: string
}

export interface DataFetchResult<T> {
  data: T
  source: 'api' | 'cache' | 'unconfigured'
  configured: boolean
  cachedAt?: string
  quota?: ApiQuotaInfo
  error?: string
}

export interface ApiUsageSummary {
  ok: boolean
  driver?: string
  today: {
    total: number
    cacheHits: number
    upstreamCalls: number
    hitRate: number
    avgDurationMs: number
  }
  topEndpoints: Array<{
    endpoint: string
    total: number
    cacheHits: number
    upstreamCalls: number
  }>
}

export async function fetchApiUsageStats(): Promise<ApiUsageSummary | null> {
  try {
    const res = await fetch('/api/usage', { credentials: 'include' })
    const contentType = res.headers.get('content-type') || ''
    if (!res.ok || !contentType.includes('application/json')) {
      return null
    }
    const json = (await res.json()) as ApiUsageSummary
    return json.ok ? json : null
  } catch {
    return null
  }
}

function extractApiError(errors?: Record<string, string> | string[]): string | undefined {
  if (!errors) return undefined
  const raw = Array.isArray(errors) ? errors.join(', ') : Object.values(errors).join(', ')
  const trimmed = raw.trim()
  if (!trimmed) return undefined
  if (trimmed.toLowerCase().includes('free plans do not have access to this season')) {
    return 'O plano gratuito da API-Football não libera dados desta temporada (acesso limitado a 2022–2024 no plano Free).'
  }
  return trimmed
}

export function formatCacheAge(cachedAt?: string): string | null {
  if (!cachedAt) return null
  const ts = Date.parse(cachedAt)
  if (Number.isNaN(ts)) return null
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60_000))
  if (diffMin < 1) return 'agora'
  if (diffMin < 60) return `há ${diffMin}m`
  const diffHours = Math.floor(diffMin / 60)
  if (diffHours < 24) return `há ${diffHours}h`
  return `há ${Math.floor(diffHours / 24)}d`
}

export interface RealOddMarket {
  bookmaker: string
  betName: string
  values: Array<{ value: string; odd: string }>
}

export interface RealPlayerStat {
  id: number
  playerName: string
  playerPhoto?: string
  teamName: string
  position: string
  minutes: number
  rating: string
  shotsTotal: number
  shotsOn: number
  goals: number
  assists: number
  tackles: number
  passes: number
  yellowCards: number
}

export interface RadarRealOpportunity {
  id: string
  matchId: string
  matchLabel: string
  leagueName: string
  kickoff: string
  bookmaker: string
  market: string
  selection: string
  odd: string
}

export interface RealMatchEvent {
  elapsed: number
  extra?: number | null
  teamName: string
  playerName: string
  assistName?: string | null
  type: string
  detail: string
}

export interface RealStandingRow {
  rank: number
  teamId: number
  teamName: string
  teamLogo: string
  played: number
  win: number
  draw: number
  lose: number
  goalsDiff: number
  points: number
  form: string
}

export interface RealPrediction {
  winnerName: string
  advice: string
  percentHome: string
  percentDraw: string
  percentAway: string
  comparison: Array<{
    label: string
    home: string
    away: string
  }>
}

interface RawFixtureItem {
  fixture: {
    id: number
    date: string
    status: { short: string; long: string; elapsed: number | null }
    venue: { name: string | null; city: string | null }
  }
  league: {
    id: number
    name: string
    country: string
    logo: string
    season: number
    round: string
  }
  teams: {
    home: { id: number; name: string; logo: string }
    away: { id: number; name: string; logo: string }
  }
  goals: {
    home: number | null
    away: number | null
  }
}

interface RawTeamStats {
  team: { id: number; name: string }
  statistics: Array<{ type: string; value: number | string | null }>
}

interface RawOddsEntry {
  bookmakers: Array<{
    id: number
    name: string
    bets: Array<{
      id: number
      name: string
      values: Array<{ value: string | number; odd: string }>
    }>
  }>
}

interface RawFixturePlayersTeam {
  team: { id: number; name: string }
  players: Array<{
    player: { id: number; name: string; photo?: string }
    statistics: Array<{
      games?: { minutes?: number | null; position?: string | null; rating?: string | null }
      shots?: { total?: number | null; on?: number | null }
      goals?: { total?: number | null; assists?: number | null }
      tackles?: { total?: number | null }
      passes?: { total?: number | null }
      cards?: { yellow?: number | null }
    }>
  }>
}

const CACHE_PREFIX = 'loadfut_apifb_v1_'
const memoryCache = new Map<string, { expiresAt: number; data: unknown; quota?: ApiQuotaInfo }>()
const inFlight = new Map<string, Promise<unknown>>()

function readLocalCache<T>(key: string): { data: T; quota?: ApiQuotaInfo } | null {
  const now = Date.now()
  const mem = memoryCache.get(key)
  if (mem && mem.expiresAt > now) {
    return { data: mem.data as T, quota: mem.quota }
  }
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${key}`)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { expiresAt: number; data: T; quota?: ApiQuotaInfo }
    if (parsed.expiresAt > now) {
      memoryCache.set(key, parsed)
      return { data: parsed.data, quota: parsed.quota }
    }
    localStorage.removeItem(`${CACHE_PREFIX}${key}`)
  } catch {
    // ignore storage errors
  }
  return null
}

function writeLocalCache<T>(key: string, data: T, ttlMs: number, quota?: ApiQuotaInfo) {
  const entry = { expiresAt: Date.now() + ttlMs, data, quota }
  memoryCache.set(key, entry)
  try {
    localStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify(entry))
  } catch {
    // ignore quota exceeded
  }
}

export function clearApiFootballCache() {
  memoryCache.clear()
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(CACHE_PREFIX))
      .forEach((k) => localStorage.removeItem(k))
  } catch {
    // ignore
  }
}

async function fetchFromProxy<T>(
  path: string,
  ttlMs: number,
  forceRefresh = false
): Promise<ApiFootballEnvelope<T>> {
  if (!forceRefresh) {
    const cached = readLocalCache<ApiFootballEnvelope<T>>(path)
    if (cached) {
      return { ...cached.data, cached: true }
    }
  }

  const reqKey = `${path}:${forceRefresh ? 'refresh' : 'normal'}`
  const existing = inFlight.get(reqKey)
  if (existing) {
    return existing as Promise<ApiFootballEnvelope<T>>
  }

  const promise = (async () => {
    const sep = path.includes('?') ? '&' : '?'
    const url = `/api/football${path}${forceRefresh ? `${sep}_refresh=1` : ''}`
    const res = await fetch(url)
    const json = (await res.json()) as ApiFootballEnvelope<T>

    if (res.ok && json.configured && (!json.errors || Object.keys(json.errors).length === 0)) {
      const normalized: ApiFootballEnvelope<T> = {
        ...json,
        cachedAt: json.cachedAt ?? new Date().toISOString(),
      }
      writeLocalCache(path, normalized, ttlMs, json.quota)
      return normalized
    }
    return json
  })()

  inFlight.set(reqKey, promise)
  try {
    return await promise
  } finally {
    inFlight.delete(reqKey)
  }
}

function mapStatus(short: string): 'Agendado' | 'Ao Vivo' | 'Encerrado' {
  if (['1H', 'HT', '2H', 'ET', 'BT', 'P', 'LIVE'].includes(short)) return 'Ao Vivo'
  if (['FT', 'AET', 'PEN'].includes(short)) return 'Encerrado'
  return 'Agendado'
}

function mapFixtureToMatch(raw: RawFixtureItem): MatchItem {
  const kickoff = new Date(raw.fixture.date)
  const time = kickoff.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  const date = kickoff.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })

  return {
    id: String(raw.fixture.id),
    leagueId: String(raw.league.id),
    leagueName: raw.league.name,
    season: raw.league.season,
    country: raw.league.country,
    round: raw.league.round || 'RODADA',
    date,
    time,
    stadium: raw.fixture.venue?.name || 'Estádio a definir',
    city: raw.fixture.venue?.city || raw.league.country,
    status: mapStatus(raw.fixture.status.short),
    home: {
      id: raw.teams.home.id,
      name: raw.teams.home.name,
      short: raw.teams.home.name.slice(0, 3).toUpperCase(),
      color: '#059669',
      logoUrl: raw.teams.home.logo,
    },
    away: {
      id: raw.teams.away.id,
      name: raw.teams.away.name,
      short: raw.teams.away.name.slice(0, 3).toUpperCase(),
      color: '#0F172A',
      logoUrl: raw.teams.away.logo,
    },
    scoreHome: raw.goals.home,
    scoreAway: raw.goals.away,
    elapsed: raw.fixture.status.elapsed,
  }
}

function groupFixturesByLeague(rawList: RawFixtureItem[]): LeagueGroup[] {
  const map = new Map<string, LeagueGroup>()
  for (const item of rawList) {
    if (!isCoreLeague(item.league.id)) continue
    const key = String(item.league.id)
    if (!map.has(key)) {
      map.set(key, {
        id: key,
        name: item.league.name,
        country: item.league.country,
        badgeColor: '#059669',
        logoUrl: item.league.logo,
        matches: [],
      })
    }
    map.get(key)!.matches.push(mapFixtureToMatch(item))
  }
  return Array.from(map.values()).sort(
    (a, b) => getCoreLeaguePriority(a.id) - getCoreLeaguePriority(b.id)
  )
}

export function isAutoRefreshAllowed(): boolean {
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
    return false
  }
  try {
    const hourStr = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Sao_Paulo',
      hour: 'numeric',
      hour12: false,
    }).format(new Date())
    const hour = Number(hourStr)
    return !Number.isNaN(hour) && hour >= 8 && hour < 23
  } catch {
    return true
  }
}

export async function getFixturesByDate(
  isoDate: string,
  forceRefresh = false
): Promise<DataFetchResult<LeagueGroup[]>> {
  try {
    const env = await fetchFromProxy<RawFixtureItem[]>(
      `/fixtures?date=${isoDate}&timezone=America/Sao_Paulo`,
      8 * 60 * 60 * 1000,
      forceRefresh
    )

    if (!env.configured) {
      return {
        data: [],
        source: 'unconfigured',
        configured: false,
        error: 'Chave da API-Football não configurada.',
      }
    }

    if (env.errors && Object.keys(env.errors).length > 0) {
      const msg = Array.isArray(env.errors)
        ? env.errors.join(', ')
        : Object.values(env.errors).join(', ')
      return { data: [], source: 'api', configured: true, error: msg, quota: env.quota }
    }

    const grouped = groupFixturesByLeague(env.response || [])
    return {
      data: grouped,
      source: env.cached ? 'cache' : 'api',
      configured: true,
      cachedAt: env.cachedAt,
      quota: env.quota,
    }
  } catch (err) {
    return {
      data: [],
      source: 'api',
      configured: true,
      error: err instanceof Error ? err.message : 'Falha ao buscar partidas reais.',
    }
  }
}

export async function getLiveFixtures(
  forceRefresh = false
): Promise<DataFetchResult<MatchItem[]>> {
  try {
    const env = await fetchFromProxy<RawFixtureItem[]>(
      '/fixtures?live=all&timezone=America/Sao_Paulo',
      15 * 60 * 1000,
      forceRefresh
    )

    if (!env.configured) {
      return { data: [], source: 'unconfigured', configured: false }
    }

    return {
      data: (env.response || [])
        .filter((item) => isCoreLeague(item.league.id))
        .map(mapFixtureToMatch),
      source: env.cached ? 'cache' : 'api',
      configured: true,
      quota: env.quota,
    }
  } catch (err) {
    return {
      data: [],
      source: 'api',
      configured: true,
      error: err instanceof Error ? err.message : 'Falha ao buscar jogos ao vivo.',
    }
  }
}

const MARKET_TRANSLATIONS: Record<string, string> = {
  'Match Winner': 'Vencedor da Partida (1x2)',
  'Home/Away': 'Casa / Fora (Empate Anula)',
  'Second Half Winner': 'Vencedor do 2º Tempo',
  'First Half Winner': 'Vencedor do 1º Tempo',
  'Goals Over/Under': 'Total de Gols (Mais/Menos)',
  'Goals Over/Under First Half': 'Total de Gols - 1º Tempo',
  'Goals Over/Under - Second Half': 'Total de Gols - 2º Tempo',
  'Both Teams Score': 'Ambas Marcam',
  'Double Chance': 'Dupla Chance',
  'Exact Score': 'Placar Exato',
  'Highest Scoring Half': 'Tempo com Mais Gols',
  'Asian Handicap': 'Handicap Asiático',
  'Corners Over Under': 'Escanteios (Mais/Menos)',
}

function translateMarketName(name: string): string {
  return MARKET_TRANSLATIONS[name] ?? name
}

function translateOddSelection(raw: string): string {
  const exactMap: Record<string, string> = {
    Home: 'Casa',
    Draw: 'Empate',
    Away: 'Fora',
    Yes: 'Sim',
    No: 'Não',
    'Home/Draw': 'Casa/Empate',
    'Home/Away': 'Casa/Fora',
    'Draw/Away': 'Empate/Fora',
    '1st Half': '1º Tempo',
    '2nd Half': '2º Tempo',
    Tie: 'Empate',
  }
  if (exactMap[raw]) return exactMap[raw]
  if (raw.startsWith('Over ')) return raw.replace('Over ', 'Mais de ')
  if (raw.startsWith('Under ')) return raw.replace('Under ', 'Menos de ')
  return raw
}

function mapOddsMarkets(rawList: RawOddsEntry[] | undefined): RealOddMarket[] {
  if (!rawList?.length) return []
  const bookmakers = rawList[0]?.bookmakers
  if (!bookmakers?.length) return []
  const primary = bookmakers[0]
  return (primary.bets || []).slice(0, 8).map((bet) => ({
    bookmaker: primary.name,
    betName: translateMarketName(bet.name),
    values: (bet.values || []).slice(0, 6).map((v) => ({
      value: translateOddSelection(String(v.value)),
      odd: String(v.odd),
    })),
  }))
}

function mapPlayerStats(rawTeams: RawFixturePlayersTeam[] | undefined): RealPlayerStat[] {
  if (!rawTeams?.length) return []
  const list: RealPlayerStat[] = []
  for (const teamBlock of rawTeams) {
    for (const p of teamBlock.players || []) {
      const st = p.statistics?.[0]
      const mins = st?.games?.minutes ?? 0
      if (!mins && !st?.shots?.total && !st?.tackles?.total) continue
      list.push({
        id: p.player.id,
        playerName: p.player.name,
        playerPhoto: p.player.photo,
        teamName: teamBlock.team.name,
        position: st?.games?.position || '-',
        minutes: mins || 0,
        rating: st?.games?.rating ? Number(st.games.rating).toFixed(1) : '-',
        shotsTotal: st?.shots?.total ?? 0,
        shotsOn: st?.shots?.on ?? 0,
        goals: st?.goals?.total ?? 0,
        assists: st?.goals?.assists ?? 0,
        tackles: st?.tackles?.total ?? 0,
        passes: st?.passes?.total ?? 0,
        yellowCards: st?.cards?.yellow ?? 0,
      })
    }
  }
  return list.sort((a, b) => b.minutes - a.minutes)
}

export async function getMatchStatisticsOnly(
  id: string,
  forceRefresh = false
): Promise<TeamStatRow[]> {
  if (!/^\d+$/.test(id)) return []
  try {
    const statsEnv = await fetchFromProxy<RawTeamStats[]>(
      `/fixtures/statistics?fixture=${id}`,
      15 * 60 * 1000,
      forceRefresh
    )
    if (!statsEnv.response || statsEnv.response.length < 2) return []
    const homeStats = statsEnv.response[0].statistics
    const awayStats = statsEnv.response[1].statistics
    return homeStats.map((item, idx) => ({
      label: item.type,
      homeAvg: String(item.value ?? '0'),
      homeTrend: '',
      awayAvg: String(awayStats[idx]?.value ?? '0'),
      awayTrend: '',
      cv: '',
    }))
  } catch {
    return []
  }
}

export async function getMatchDetails(
  id: string,
  forceRefresh = false
): Promise<
  DataFetchResult<{
    match: MatchItem | null
    stats: TeamStatRow[]
    odds: RealOddMarket[]
    players: RealPlayerStat[]
  }>
> {
  if (!/^\d+$/.test(id)) {
    return {
      data: { match: null, stats: [], odds: [], players: [] },
      source: 'unconfigured',
      configured: false,
      error: 'ID de partida inválido.',
    }
  }

  try {
    const fixtureEnv = await fetchFromProxy<RawFixtureItem[]>(
      `/fixtures?id=${id}&timezone=America/Sao_Paulo`,
      8 * 60 * 60 * 1000,
      forceRefresh
    )

    if (!fixtureEnv.configured || !fixtureEnv.response?.length) {
      return {
        data: { match: null, stats: [], odds: [], players: [] },
        source: fixtureEnv.configured ? 'api' : 'unconfigured',
        configured: fixtureEnv.configured,
        quota: fixtureEnv.quota,
        error: 'Partida não encontrada na API-Football.',
      }
    }

    const match = mapFixtureToMatch(fixtureEnv.response[0])

    const [statsEnv, oddsEnv, playersEnv] = await Promise.all([
      fetchFromProxy<RawTeamStats[]>(`/fixtures/statistics?fixture=${id}`, 8 * 60 * 60 * 1000, forceRefresh),
      fetchFromProxy<RawOddsEntry[]>(`/odds?fixture=${id}`, 8 * 60 * 60 * 1000, forceRefresh),
      fetchFromProxy<RawFixturePlayersTeam[]>(`/fixtures/players?fixture=${id}`, 8 * 60 * 60 * 1000, forceRefresh),
    ])

    let stats: TeamStatRow[] = []
    if (statsEnv.response && statsEnv.response.length >= 2) {
      const homeStats = statsEnv.response[0].statistics
      const awayStats = statsEnv.response[1].statistics
      stats = homeStats.map((item, idx) => ({
        label: item.type,
        homeAvg: String(item.value ?? '0'),
        homeTrend: '',
        awayAvg: String(awayStats[idx]?.value ?? '0'),
        awayTrend: '',
        cv: '',
      }))
    }

    const odds = mapOddsMarkets(oddsEnv.response)
    const players = mapPlayerStats(playersEnv.response)

    return {
      data: { match, stats, odds, players },
      source: fixtureEnv.cached ? 'cache' : 'api',
      configured: true,
      quota: playersEnv.quota ?? oddsEnv.quota ?? statsEnv.quota ?? fixtureEnv.quota,
    }
  } catch (err) {
    return {
      data: { match: null, stats: [], odds: [], players: [] },
      source: 'api',
      configured: true,
      error: err instanceof Error ? err.message : 'Erro ao carregar partida real.',
    }
  }
}

export async function getRadarOpportunities(
  isoDate: string,
  maxFixtures = 3,
  forceRefresh = false
): Promise<DataFetchResult<RadarRealOpportunity[]>> {
  const fixturesRes = await getFixturesByDate(isoDate, forceRefresh)
  if (!fixturesRes.configured) {
    return { data: [], source: 'unconfigured', configured: false, error: fixturesRes.error }
  }

  const allMatches = fixturesRes.data.flatMap((g) => g.matches).slice(0, maxFixtures)
  if (allMatches.length === 0) {
    return { data: [], source: fixturesRes.source, configured: true, quota: fixturesRes.quota }
  }

  const oddsResults = await Promise.all(
    allMatches.map(async (m) => {
      const env = await fetchFromProxy<RawOddsEntry[]>(
        `/odds?fixture=${m.id}`,
        8 * 60 * 60 * 1000,
        forceRefresh
      )
      return {
        match: m,
        markets: mapOddsMarkets(env.response),
        quota: env.quota,
        cached: env.cached,
        cachedAt: env.cachedAt,
      }
    })
  )

  const opportunities: RadarRealOpportunity[] = []
  let lastQuota = fixturesRes.quota
  let anyLive = fixturesRes.source === 'api'

  for (const item of oddsResults) {
    if (item.quota) lastQuota = item.quota
    if (!item.cached) anyLive = true
    for (const market of item.markets.slice(0, 4)) {
      for (const val of market.values.slice(0, 3)) {
        opportunities.push({
          id: `${item.match.id}-${market.betName}-${val.value}`,
          matchId: item.match.id,
          matchLabel: `${item.match.home.name} vs ${item.match.away.name}`,
          leagueName: item.match.leagueName,
          kickoff: item.match.time,
          bookmaker: market.bookmaker,
          market: market.betName,
          selection: val.value,
          odd: val.odd,
        })
      }
    }
  }

  return {
    data: opportunities,
    source: anyLive ? 'api' : 'cache',
    configured: true,
    cachedAt: oddsResults.find((r) => r.cachedAt)?.cachedAt ?? fixturesRes.cachedAt,
    quota: lastQuota,
  }
}

export async function getMatchEvents(
  fixtureId: string,
  forceRefresh = false
): Promise<DataFetchResult<RealMatchEvent[]>> {
  if (!/^\d+$/.test(fixtureId)) {
    return { data: [], source: 'unconfigured', configured: false }
  }
  try {
    interface RawEvent {
      time: { elapsed: number; extra?: number | null }
      team: { name: string }
      player: { name: string }
      assist?: { name?: string | null }
      type: string
      detail: string
    }
    const env = await fetchFromProxy<RawEvent[]>(
      `/fixtures/events?fixture=${fixtureId}`,
      15 * 60 * 1000,
      forceRefresh
    )
    if (!env.configured) return { data: [], source: 'unconfigured', configured: false }
    const events: RealMatchEvent[] = (env.response || []).map((e) => ({
      elapsed: e.time.elapsed,
      extra: e.time.extra,
      teamName: e.team.name,
      playerName: e.player.name,
      assistName: e.assist?.name ?? null,
      type: e.type,
      detail: e.detail,
    }))
    return {
      data: events,
      source: env.cached ? 'cache' : 'api',
      configured: true,
      quota: env.quota,
    }
  } catch {
    return { data: [], source: 'api', configured: true }
  }
}

export async function getMatchH2H(
  homeId: number,
  awayId: number,
  forceRefresh = false
): Promise<DataFetchResult<MatchItem[]>> {
  try {
    const env = await fetchFromProxy<RawFixtureItem[]>(
      `/fixtures/headtohead?h2h=${homeId}-${awayId}&last=10`,
      24 * 60 * 60 * 1000,
      forceRefresh
    )
    if (!env.configured) return { data: [], source: 'unconfigured', configured: false }
    const apiErr = extractApiError(env.errors)
    if (apiErr) {
      return { data: [], source: 'api', configured: true, quota: env.quota, error: apiErr }
    }
    const matches = (env.response || []).map(mapFixtureToMatch)
    return {
      data: matches,
      source: env.cached ? 'cache' : 'api',
      configured: true,
      quota: env.quota,
    }
  } catch {
    return { data: [], source: 'api', configured: true }
  }
}

export async function getLeagueStandings(
  leagueId: string,
  season: number,
  forceRefresh = false
): Promise<DataFetchResult<RealStandingRow[]>> {
  try {
    interface RawStandingEntry {
      rank: number
      team: { id: number; name: string; logo: string }
      points: number
      goalsDiff: number
      form: string | null
      all: { played: number; win: number; draw: number; lose: number }
    }
    interface RawStandingsResp {
      league: { standings: RawStandingEntry[][] }
    }
    const env = await fetchFromProxy<RawStandingsResp[]>(
      `/standings?league=${leagueId}&season=${season}`,
      12 * 60 * 60 * 1000,
      forceRefresh
    )
    if (!env.configured) return { data: [], source: 'unconfigured', configured: false }
    const apiErr = extractApiError(env.errors)
    if (apiErr) {
      return { data: [], source: 'api', configured: true, quota: env.quota, error: apiErr }
    }
    const table = env.response?.[0]?.league?.standings?.[0] || []
    const rows: RealStandingRow[] = table.map((r) => ({
      rank: r.rank,
      teamId: r.team.id,
      teamName: r.team.name,
      teamLogo: r.team.logo,
      played: r.all.played,
      win: r.all.win,
      draw: r.all.draw,
      lose: r.all.lose,
      goalsDiff: r.goalsDiff,
      points: r.points,
      form: r.form || '',
    }))
    return {
      data: rows,
      source: env.cached ? 'cache' : 'api',
      configured: true,
      quota: env.quota,
    }
  } catch {
    return { data: [], source: 'api', configured: true }
  }
}

export async function getMatchPredictions(
  fixtureId: string,
  forceRefresh = false
): Promise<DataFetchResult<RealPrediction | null>> {
  if (!/^\d+$/.test(fixtureId)) {
    return { data: null, source: 'unconfigured', configured: false }
  }
  try {
    interface RawPredResp {
      predictions?: {
        winner?: { name?: string | null }
        advice?: string | null
        percent?: { home?: string; draw?: string; away?: string }
      }
      comparison?: Record<string, { home?: string; away?: string }>
    }
    const env = await fetchFromProxy<RawPredResp[]>(
      `/predictions?fixture=${fixtureId}`,
      24 * 60 * 60 * 1000,
      forceRefresh
    )
    if (!env.configured) return { data: null, source: 'unconfigured', configured: false }
    const apiErr = extractApiError(env.errors)
    if (apiErr) {
      return { data: null, source: 'api', configured: true, quota: env.quota, error: apiErr }
    }
    const first = env.response?.[0]
    if (!first?.predictions) {
      return { data: null, source: env.cached ? 'cache' : 'api', configured: true, quota: env.quota }
    }
    const compLabels: Array<[string, string]> = [
      ['form', 'Forma Recente'],
      ['att', 'Poder Ofensivo'],
      ['def', 'Solidez Defensiva'],
      ['poisson_distribution', 'Modelo Poisson'],
      ['h2h', 'Histórico H2H'],
      ['goals', 'Saldo de Gols'],
      ['total', 'Índice Geral'],
    ]
    const comparison = compLabels
      .filter(([key]) => first.comparison?.[key])
      .map(([key, label]) => ({
        label,
        home: first.comparison?.[key]?.home || '-',
        away: first.comparison?.[key]?.away || '-',
      }))

    return {
      data: {
        winnerName: first.predictions.winner?.name || 'Sem favorito definido',
        advice: first.predictions.advice || 'Sem recomendação disponível',
        percentHome: first.predictions.percent?.home || '-',
        percentDraw: first.predictions.percent?.draw || '-',
        percentAway: first.predictions.percent?.away || '-',
        comparison,
      },
      source: env.cached ? 'cache' : 'api',
      configured: true,
      quota: env.quota,
    }
  } catch {
    return { data: null, source: 'api', configured: true }
  }
}
