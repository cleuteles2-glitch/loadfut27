import {
  getFixturesByDate,
  getLiveFixtures,
  getMatchStatisticsOnly,
} from './apiFootball'
import {
  calculateBankrollMetrics,
  fetchServerBankroll,
  loadBankrollState,
} from './bankrollStorage'
import { fetchRadarSignals } from './signalHistory'
import type { MatchItem, TeamStatRow } from '../data/mockMatches'

export type InLiveCategory = 'Gols' | 'Escanteios'

export interface LiveMatchMetrics {
  shotsOnGoalHome: number
  shotsOnGoalAway: number
  totalShotsHome: number
  totalShotsAway: number
  cornersHome: number
  cornersAway: number
  possessionHome: string
  possessionAway: string
}

export interface InLiveAlert {
  id: string
  match: MatchItem
  category: InLiveCategory
  trigger: string
  suggestedMarket: string
  metrics?: LiveMatchMetrics
}

export interface LoadfutAIContext {
  todayDate: string
  todayMatchesCount: number
  todaySampleMatches: Array<{
    id: string
    match: string
    league: string
    status: string
    score: string
    elapsed: number | null
  }>
  tomorrowDate: string
  tomorrowMatchesCount: number
  tomorrowMatches: Array<{
    id: string
    match: string
    league: string
    kickoff: string
  }>
  liveMatchesCount: number
  inLiveAlerts: Array<{
    match: string
    league: string
    score: string
    elapsed: number | null
    category: InLiveCategory
    trigger: string
    suggestedMarket: string
    liveStats?: LiveMatchMetrics
  }>
  bankroll: {
    name: string | null
    currentBalance: number
    netProfit: number
    roiPct: number
    winRatePct: number
    totalBets: number
    recentBets: Array<{
      match: string
      market: string
      odd: number
      stake: number
      status: string
    }>
  }
  signalHistory: {
    total: number
    greens: number
    reds: number
    pending: number
    winRatePct: number
    avgOdd: number
    roiPct: number
    byMarket: Array<{
      market: string
      total: number
      greens: number
      reds: number
      winRatePct: number
    }>
    recentSignals: Array<{
      match: string
      market: string
      selection: string
      odd: number
      result: string
    }>
  }
}

function getDateIsoOffset(offsetDays = 0): string {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function parseStatNumber(val: string | undefined): number {
  if (!val) return 0
  const n = Number(String(val).replace('%', '').trim())
  return Number.isNaN(n) ? 0 : n
}

function extractLiveMetrics(stats: TeamStatRow[]): LiveMatchMetrics | undefined {
  if (!stats.length) return undefined
  const find = (name: string) =>
    stats.find((s) => s.label.toLowerCase() === name.toLowerCase())

  const sog = find('Shots on Goal')
  const tot = find('Total Shots')
  const cor = find('Corner Kicks')
  const pos = find('Ball Possession')

  if (!sog && !tot && !cor && !pos) return undefined

  return {
    shotsOnGoalHome: parseStatNumber(sog?.homeAvg),
    shotsOnGoalAway: parseStatNumber(sog?.awayAvg),
    totalShotsHome: parseStatNumber(tot?.homeAvg),
    totalShotsAway: parseStatNumber(tot?.awayAvg),
    cornersHome: parseStatNumber(cor?.homeAvg),
    cornersAway: parseStatNumber(cor?.awayAvg),
    possessionHome: pos?.homeAvg || '-',
    possessionAway: pos?.awayAvg || '-',
  }
}

export function evaluateInLiveMatches(
  liveMatches: MatchItem[],
  metricsByMatchId: Map<string, LiveMatchMetrics>
): InLiveAlert[] {
  const alerts: InLiveAlert[] = []

  for (const m of liveMatches) {
    const h = m.scoreHome ?? 0
    const a = m.scoreAway ?? 0
    const totalGoals = h + a
    const diff = Math.abs(h - a)
    const min = m.elapsed ?? 0
    const metrics = metricsByMatchId.get(m.id)
    const totalSog = metrics ? metrics.shotsOnGoalHome + metrics.shotsOnGoalAway : 0
    const totalCorners = metrics ? metrics.cornersHome + metrics.cornersAway : 0

    // Regra 1: Diferença de 1 gol -> Oportunidade de Gol / Over FT
    if (diff === 1 && min >= 10 && min <= 85) {
      alerts.push({
        id: `${m.id}-gols-diff1`,
        match: m,
        category: 'Gols',
        trigger: metrics
          ? `Placar ${h}-${a} aos ${min}' · ${totalSog} chutes no gol`
          : `Placar ${h}-${a} aos ${min}' (diferença de 1 gol)`,
        suggestedMarket: totalGoals <= 1 ? 'Over 1.5 FT / Próximo Gol' : 'Over 2.5 FT / Ambas Marcam',
        metrics,
      })
    }

    // Regra 2: 0x0 ou 1 gol até 85' -> Pressão para Over 1.5 FT
    if (totalGoals <= 1 && min >= 15 && min <= 85) {
      alerts.push({
        id: `${m.id}-gols-over15`,
        match: m,
        category: 'Gols',
        trigger: metrics
          ? `${totalGoals} gol(s) até ${min}' · ${totalSog} chutes no gol`
          : `Apenas ${totalGoals} gol(s) até ${min}'`,
        suggestedMarket: 'Over 1.5 FT / Gol na Partida',
        metrics,
      })
    }

    // Regra 3: Jogo parelho ou alta produção de cantos -> Escanteios In-Live
    if ((diff <= 1 && min >= 10 && min <= 88) || totalCorners >= 7) {
      alerts.push({
        id: `${m.id}-cantos`,
        match: m,
        category: 'Escanteios',
        trigger: metrics
          ? `${totalCorners} escanteios até ${min}' (${metrics.cornersHome}-${metrics.cornersAway})`
          : `Jogo equilibrado (${h}-${a}) aos ${min}'`,
        suggestedMarket: 'Over Escanteios In-Live',
        metrics,
      })
    }
  }

  return alerts
}

export async function buildLoadfutAIContext(): Promise<{
  context: LoadfutAIContext
  alerts: InLiveAlert[]
}> {
  const todayIso = getDateIsoOffset(0)
  const tomorrowIso = getDateIsoOffset(1)
  const [fixturesRes, tomorrowRes, liveRes, serverBk, signals] = await Promise.all([
    getFixturesByDate(todayIso),
    getFixturesByDate(tomorrowIso),
    getLiveFixtures(),
    fetchServerBankroll(),
    fetchRadarSignals(),
  ])

  const todayAll = fixturesRes.data.flatMap((g) => g.matches)
  const tomorrowAll = tomorrowRes.data.flatMap((g) => g.matches)
  const liveMatches = liveRes.data

  // Busca apenas /fixtures/statistics para até 3 jogos ao vivo (1 req/jogo, respeita 10 req/min)
  const metricsByMatchId = new Map<string, LiveMatchMetrics>()
  const liveToInspect = liveMatches.slice(0, 3)
  if (liveToInspect.length > 0) {
    const statsList = await Promise.all(liveToInspect.map((m) => getMatchStatisticsOnly(m.id)))
    statsList.forEach((stats, idx) => {
      const m = liveToInspect[idx]
      const extracted = extractLiveMetrics(stats)
      if (extracted) {
        metricsByMatchId.set(m.id, extracted)
      }
    })
  }

  const alerts = evaluateInLiveMatches(liveMatches, metricsByMatchId)

  const localBk = loadBankrollState()
  const bankrolls = serverBk.connected ? serverBk.bankrolls : localBk.bankrolls
  const bets = serverBk.connected ? serverBk.bets : localBk.bets
  const activeBk =
    bankrolls.find((b) => b.id === localBk.activeBankrollId) ?? bankrolls[0] ?? null
  const metrics = calculateBankrollMetrics(activeBk, bets)

  const settledSignals = signals.filter((s) => s.result === 'Green' || s.result === 'Red')
  const greenSignals = settledSignals.filter((s) => s.result === 'Green')
  const redSignals = settledSignals.filter((s) => s.result === 'Red')
  const sigWinRate = settledSignals.length > 0 ? (greenSignals.length / settledSignals.length) * 100 : 0
  const sigAvgOdd =
    signals.length > 0
      ? signals.reduce((acc, s) => acc + Number(s.odd || 0), 0) / signals.length
      : 0
  const sigUnitProfit =
    greenSignals.reduce((acc, s) => acc + (Number(s.odd) - 1), 0) - redSignals.length
  const sigRoi = settledSignals.length > 0 ? (sigUnitProfit / settledSignals.length) * 100 : 0

  const marketMap = new Map<string, { total: number; greens: number; reds: number }>()
  for (const s of signals) {
    const entry = marketMap.get(s.market) ?? { total: 0, greens: 0, reds: 0 }
    entry.total += 1
    if (s.result === 'Green') entry.greens += 1
    if (s.result === 'Red') entry.reds += 1
    marketMap.set(s.market, entry)
  }
  const byMarket = Array.from(marketMap.entries())
    .map(([market, st]) => {
      const dec = st.greens + st.reds
      return {
        market,
        total: st.total,
        greens: st.greens,
        reds: st.reds,
        winRatePct: dec > 0 ? Number(((st.greens / dec) * 100).toFixed(1)) : 0,
      }
    })
    .sort((a, b) => b.total - a.total)
    .slice(0, 6)

  return {
    alerts,
    context: {
      todayDate: todayIso,
      todayMatchesCount: todayAll.length,
      todaySampleMatches: todayAll.slice(0, 12).map((m) => ({
        id: m.id,
        match: `${m.home.name} vs ${m.away.name}`,
        league: m.leagueName,
        status: m.status,
        score:
          m.scoreHome !== null && m.scoreHome !== undefined
            ? `${m.scoreHome}-${m.scoreAway}`
            : m.time,
        elapsed: m.elapsed ?? null,
      })),
      tomorrowDate: tomorrowIso,
      tomorrowMatchesCount: tomorrowAll.length,
      tomorrowMatches: tomorrowAll.slice(0, 18).map((m) => ({
        id: m.id,
        match: `${m.home.name} vs ${m.away.name}`,
        league: m.leagueName,
        kickoff: m.time,
      })),
      liveMatchesCount: liveMatches.length,
      inLiveAlerts: alerts.slice(0, 10).map((al) => ({
        match: `${al.match.home.name} vs ${al.match.away.name}`,
        league: al.match.leagueName,
        score: `${al.match.scoreHome ?? 0}-${al.match.scoreAway ?? 0}`,
        elapsed: al.match.elapsed ?? null,
        category: al.category,
        trigger: al.trigger,
        suggestedMarket: al.suggestedMarket,
        liveStats: al.metrics,
      })),
      bankroll: {
        name: activeBk?.name ?? null,
        currentBalance: metrics.currentBalance,
        netProfit: metrics.netProfit,
        roiPct: Number(metrics.roiPct.toFixed(2)),
        winRatePct: Number(metrics.winRatePct.toFixed(1)),
        totalBets: metrics.totalBets,
        recentBets: bets.slice(0, 8).map((b) => ({
          match: b.matchLabel,
          market: b.market,
          odd: b.odd,
          stake: b.stake,
          status: b.status,
        })),
      },
      signalHistory: {
        total: signals.length,
        greens: greenSignals.length,
        reds: redSignals.length,
        pending: signals.filter((s) => s.result === 'Pendente').length,
        winRatePct: Number(sigWinRate.toFixed(1)),
        avgOdd: Number(sigAvgOdd.toFixed(2)),
        roiPct: Number(sigRoi.toFixed(1)),
        byMarket,
        recentSignals: signals.slice(0, 10).map((s) => ({
          match: s.matchLabel,
          market: s.market,
          selection: s.selection,
          odd: Number(s.odd),
          result: s.result,
        })),
      },
    },
  }
}

export async function askLoadfutGemini(
  prompt: string,
  context: LoadfutAIContext
): Promise<{ ok: boolean; reply?: string; model?: string; error?: string }> {
  try {
    const res = await fetch('/api/ai', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, context }),
    })
    const json = (await res.json()) as {
      ok?: boolean
      reply?: string
      model?: string
      error?: string
    }
    if (!res.ok || !json.ok) {
      return { ok: false, error: json.error || `Erro HTTP ${res.status}` }
    }
    return { ok: true, reply: json.reply || '', model: json.model }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Falha de conexão com Gemini.',
    }
  }
}
