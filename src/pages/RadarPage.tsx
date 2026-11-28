import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { RefreshCw, Database, Calendar, TrendingUp, X, History, BookmarkPlus, CheckCircle2 } from 'lucide-react'
import {
  formatCacheAge,
  getRadarOpportunities,
  type ApiQuotaInfo,
  type RadarRealOpportunity,
} from '../services/apiFootball'
import { fetchServerBankroll, postServerBankroll, loadBankrollState } from '../services/bankrollStorage'
import {
  fetchRadarSignals,
  recordRadarSignal,
  updateRadarSignalResult,
  type RadarSignalRecord,
  type SignalResult,
} from '../services/signalHistory'

function getIsoWithOffset(offsetDays: number): string {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function getShortLabel(offsetDays: number): string {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  const formatted = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
  if (offsetDays === 0) return `Hoje (${formatted})`
  if (offsetDays === 1) return `Amanhã (${formatted})`
  return formatted
}

type PreLiveQuickFilter = 'TODOS' | 'FAVORITOS' | 'GOLS' | 'AMBAS'

interface BetDraft {
  fixtureId: string
  leagueName: string
  bookmaker: string
  matchLabel: string
  market: string
  selection: string
  odd: string
}

export function RadarPage() {
  const [dayOffset, setDayOffset] = useState<number>(1)
  const [items, setItems] = useState<RadarRealOpportunity[]>([])
  const [loadedKey, setLoadedKey] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [source, setSource] = useState<'api' | 'cache' | 'unconfigured'>('api')
  const [cachedAt, setCachedAt] = useState<string | undefined>(undefined)
  const [quota, setQuota] = useState<ApiQuotaInfo | undefined>(undefined)
  const [maxFixtures, setMaxFixtures] = useState(3)
  const [activeMarket, setActiveMarket] = useState('TODOS')
  const [quickFilter, setQuickFilter] = useState<PreLiveQuickFilter>('TODOS')
  const [search, setSearch] = useState('')
  const [activeView, setActiveView] = useState<'oportunidades' | 'historico'>('oportunidades')
  const [signals, setSignals] = useState<RadarSignalRecord[]>([])
  const [signalFilter, setSignalFilter] = useState<'Todos' | SignalResult>('Todos')
  const [savedSignalIds, setSavedSignalIds] = useState<Record<string, boolean>>({})

  // Modal de aposta inline
  const [betDraft, setBetDraft] = useState<BetDraft | null>(null)
  const [betStake, setBetStake] = useState('50')
  const [betSaving, setBetSaving] = useState(false)
  const [betSuccess, setBetSuccess] = useState(false)
  const stakeRef = useRef<HTMLInputElement>(null)

  const selectedIso = useMemo(() => getIsoWithOffset(dayOffset), [dayOffset])
  const currentKey = `${selectedIso}:${maxFixtures}`
  const loading = refreshing || loadedKey !== currentKey

  const loadRadar = useCallback(
    async (forceRefresh = false) => {
      setRefreshing(true)
      const res = await getRadarOpportunities(selectedIso, maxFixtures, forceRefresh)
      setItems(res.data)
      setSource(res.source)
      setCachedAt(res.cachedAt)
      setQuota(res.quota)
      setLoadedKey(currentKey)
      setRefreshing(false)
    },
    [selectedIso, maxFixtures, currentKey]
  )

  useEffect(() => {
    let cancelled = false
    void getRadarOpportunities(selectedIso, maxFixtures, false).then((res) => {
      if (cancelled) return
      setItems(res.data)
      setSource(res.source)
      setCachedAt(res.cachedAt)
      setQuota(res.quota)
      setLoadedKey(currentKey)
    })
    return () => {
      cancelled = true
    }
  }, [selectedIso, maxFixtures, currentKey])

  useEffect(() => {
    let cancelled = false
    void fetchRadarSignals().then((list) => {
      if (!cancelled) setSignals(list)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const handleSaveSignalOnly = async (row: RadarRealOpportunity) => {
    const created = await recordRadarSignal({
      fixtureId: row.matchId,
      matchLabel: row.matchLabel,
      leagueName: row.leagueName,
      market: row.market,
      selection: row.selection,
      odd: Number(row.odd),
      bookmaker: row.bookmaker,
    })
    setSignals((prev) => [created, ...prev])
    setSavedSignalIds((prev) => ({ ...prev, [row.id]: true }))
  }

  const handleSignalResult = async (id: string, result: SignalResult) => {
    setSignals((prev) => prev.map((s) => (s.id === id ? { ...s, result } : s)))
    await updateRadarSignalResult(id, result)
    if (id.startsWith('bet-')) {
      const serverState = await fetchServerBankroll()
      if (serverState.connected) {
        await postServerBankroll({ action: 'update_bet_status', id, status: result })
      }
    }
  }

  // Abrir modal de aposta pré-preenchido
  const openBet = (row: RadarRealOpportunity) => {
    setBetDraft({
      fixtureId: row.matchId,
      leagueName: row.leagueName,
      bookmaker: row.bookmaker,
      matchLabel: row.matchLabel,
      market: row.market,
      selection: row.selection,
      odd: String(row.odd),
    })
    setBetStake('50')
    setBetSuccess(false)
    setTimeout(() => stakeRef.current?.focus(), 80)
  }

  // Salvar aposta via bankroll storage
  const handleBet = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!betDraft) return
    setBetSaving(true)
    const state = loadBankrollState()
    const activeBankroll =
      state.bankrolls.find((b) => b.id === state.activeBankrollId) ??
      state.bankrolls[0] ??
      null
    const id = `bet-${Date.now()}`
    const created = {
      id,
      bankrollId: activeBankroll?.id ?? 'default',
      matchLabel: betDraft.matchLabel,
      market: `${betDraft.market} · ${betDraft.selection}`,
      odd: Number(betDraft.odd),
      stake: Number(betStake.replace(',', '.')),
      status: 'Pendente' as const,
      createdAt: new Date().toISOString(),
    }
    // tenta sync MySQL, senão grava em localStorage
    const serverState = await fetchServerBankroll()
    if (serverState.connected) {
      await postServerBankroll({ action: 'create_bet', ...created })
    } else {
      const ls = loadBankrollState()
      ls.bets = [created, ...ls.bets]
      localStorage.setItem('loadfut_bankroll', JSON.stringify(ls))
    }
    const savedSignal = await recordRadarSignal({
      id: created.id,
      fixtureId: betDraft.fixtureId,
      matchLabel: betDraft.matchLabel,
      leagueName: betDraft.leagueName,
      market: betDraft.market,
      selection: betDraft.selection,
      odd: Number(betDraft.odd),
      bookmaker: betDraft.bookmaker,
    })
    setSignals((prev) => [savedSignal, ...prev])
    setBetSaving(false)
    setBetSuccess(true)
    setTimeout(() => setBetDraft(null), 1400)
  }

  const markets = useMemo(() => {
    const unique = Array.from(new Set(items.map((i) => i.market)))
    return ['TODOS', ...unique]
  }, [items])

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase()
    return items
      .filter((i) => activeMarket === 'TODOS' || i.market === activeMarket)
      .filter((i) => {
        if (quickFilter === 'FAVORITOS') {
          const oddNum = Number(i.odd)
          return i.market.includes('Vencedor da Partida') && !Number.isNaN(oddNum) && oddNum <= 1.85
        }
        if (quickFilter === 'GOLS') {
          return i.market.toLowerCase().includes('total de gols')
        }
        if (quickFilter === 'AMBAS') {
          return i.market.toLowerCase().includes('ambas marcam')
        }
        return true
      })
      .filter(
        (i) =>
          !q ||
          i.matchLabel.toLowerCase().includes(q) ||
          i.leagueName.toLowerCase().includes(q) ||
          i.market.toLowerCase().includes(q) ||
          i.selection.toLowerCase().includes(q)
      )
  }, [items, activeMarket, quickFilter, search])

  const signalStats = useMemo(() => {
    const settled = signals.filter((s) => s.result === 'Green' || s.result === 'Red')
    const greens = settled.filter((s) => s.result === 'Green')
    const reds = settled.filter((s) => s.result === 'Red')
    const winRate = settled.length > 0 ? (greens.length / settled.length) * 100 : 0
    const avgOdd =
      signals.length > 0
        ? signals.reduce((acc, s) => acc + Number(s.odd || 0), 0) / signals.length
        : 0
    const unitProfit =
      greens.reduce((acc, s) => acc + (Number(s.odd) - 1), 0) - reds.length
    const roi = settled.length > 0 ? (unitProfit / settled.length) * 100 : 0
    return { total: signals.length, settled: settled.length, greens: greens.length, winRate, avgOdd, roi }
  }, [signals])

  const filteredSignals = useMemo(() => {
    if (signalFilter === 'Todos') return signals
    return signals.filter((s) => s.result === signalFilter)
  }, [signals, signalFilter])

  return (
    <div className="min-h-screen bg-[#F6FAF7] pb-28">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#DCE7E0] pb-4">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#059669]">
              Loadfut · Radar Pré-Live & Odds Reais (12 Ligas)
            </span>
            <h1 className="font-diatype-condensed text-5xl font-bold uppercase text-[#0F1F17]">
              Radar
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Alternador Oportunidades vs Histórico */}
            <div className="inline-flex items-center bg-white border border-[#DCE7E0] rounded-[8px] h-9 p-0.5 shadow-xs">
              <button
                type="button"
                onClick={() => setActiveView('oportunidades')}
                className={`h-8 px-3 rounded-[6px] text-xs font-semibold transition-colors cursor-pointer ${
                  activeView === 'oportunidades'
                    ? 'bg-[#059669] text-white'
                    : 'text-[#52665C] hover:text-[#0F1F17]'
                }`}
              >
                Oportunidades
              </button>
              <button
                type="button"
                onClick={() => setActiveView('historico')}
                className={`h-8 px-3 rounded-[6px] inline-flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  activeView === 'historico'
                    ? 'bg-[#059669] text-white'
                    : 'text-[#52665C] hover:text-[#0F1F17]'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>Histórico ({signals.length})</span>
              </button>
            </div>
            {/* Seletor de Data Pré-Live */}
            <div className="inline-flex items-center bg-white border border-[#DCE7E0] rounded-[8px] h-9 p-0.5 shadow-xs">
              {[0, 1, 2].map((offset) => (
                <button
                  key={offset}
                  type="button"
                  onClick={() => {
                    setDayOffset(offset)
                    setActiveMarket('TODOS')
                  }}
                  className={`h-8 px-2.5 rounded-[6px] inline-flex items-center gap-1 text-xs font-semibold transition-colors cursor-pointer ${
                    dayOffset === offset
                      ? 'bg-[#059669] text-white'
                      : 'text-[#52665C] hover:text-[#0F1F17]'
                  }`}
                >
                  {offset === 1 && <Calendar className="w-3 h-3" />}
                  <span>{getShortLabel(offset)}</span>
                </button>
              ))}
            </div>

            <span className="h-9 px-3 rounded-[8px] bg-white border border-[#DCE7E0] text-[11px] font-semibold text-[#52665C] inline-flex items-center gap-1.5 shadow-xs">
              <Database className="w-3.5 h-3.5 text-[#059669]" />
              <span>
                {source === 'api'
                  ? 'API-Football (Ao Vivo)'
                  : source === 'cache'
                    ? `API-Football (Cache${formatCacheAge(cachedAt) ? ` · ${formatCacheAge(cachedAt)}` : ''})`
                    : 'API não configurada'}
              </span>
              {quota?.remaining !== null && quota?.remaining !== undefined && (
                <span className="px-1.5 py-0.5 rounded bg-[#ECFDF5] text-[#059669] font-bold tabular-nums">
                  {Math.max(0, quota.remaining)}/{quota.limit ?? 100}
                </span>
              )}
            </span>

            <button
              type="button"
              onClick={() => setMaxFixtures((n) => Math.min(n + 3, 12))}
              disabled={maxFixtures >= 12}
              className="h-9 px-3 rounded-[8px] bg-white border border-[#DCE7E0] text-xs font-semibold text-[#0F1F17] hover:bg-[#ECFDF5] disabled:opacity-45 cursor-pointer shadow-xs"
            >
              Analisar +3 Jogos ({maxFixtures})
            </button>

            <button
              type="button"
              onClick={() => void loadRadar(true)}
              className="h-9 px-3 rounded-[8px] bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Atualizar</span>
            </button>
          </div>
        </div>

        {activeView === 'historico' ? (
          <div className="space-y-5">
            {/* KPIs de Validação Histórica */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-2xl bg-white border border-[#DCE7E0] p-4 shadow-xs">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#52665C]">
                  Sinais Registrados
                </div>
                <div className="text-2xl font-extrabold text-[#0F1F17] mt-1 tabular-nums">
                  {signalStats.total}
                </div>
                <div className="text-[11px] text-[#7A8F84]">
                  {signalStats.settled} finalizados
                </div>
              </div>
              <div className="rounded-2xl bg-white border border-[#DCE7E0] p-4 shadow-xs">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#52665C]">
                  Taxa de Acerto
                </div>
                <div className="text-2xl font-extrabold text-[#059669] mt-1 tabular-nums">
                  {signalStats.winRate.toFixed(1)}%
                </div>
                <div className="text-[11px] text-[#7A8F84]">
                  {signalStats.greens} Greens
                </div>
              </div>
              <div className="rounded-2xl bg-white border border-[#DCE7E0] p-4 shadow-xs">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#52665C]">
                  Odd Média
                </div>
                <div className="text-2xl font-extrabold text-[#0F1F17] mt-1 tabular-nums">
                  {signalStats.avgOdd > 0 ? `@ ${signalStats.avgOdd.toFixed(2)}` : '—'}
                </div>
                <div className="text-[11px] text-[#7A8F84]">
                  Média das entradas
                </div>
              </div>
              <div className="rounded-2xl bg-white border border-[#DCE7E0] p-4 shadow-xs">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#52665C]">
                  ROI Simulado (1u)
                </div>
                <div
                  className={`text-2xl font-extrabold mt-1 tabular-nums ${
                    signalStats.roi >= 0 ? 'text-[#059669]' : 'text-red-600'
                  }`}
                >
                  {signalStats.roi >= 0 ? '+' : ''}
                  {signalStats.roi.toFixed(1)}%
                </div>
                <div className="text-[11px] text-[#7A8F84]">
                  Validação dos critérios
                </div>
              </div>
            </div>

            {/* Filtros de Resultado */}
            <div className="flex flex-wrap items-center gap-2">
              {(['Todos', 'Pendente', 'Green', 'Red', 'Void'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setSignalFilter(status)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                    signalFilter === status
                      ? 'bg-[#ECFDF5] border-[#059669] text-[#059669]'
                      : 'bg-white border-[#DCE7E0] text-[#52665C] hover:text-[#0F1F17]'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>

            {/* Tabela de Sinais */}
            <div className="rounded-2xl bg-white border border-[#DCE7E0] overflow-x-auto shadow-xs">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F6FAF7] border-b border-[#DCE7E0] text-[#52665C] uppercase">
                  <tr>
                    <th className="py-3 px-4">Partida</th>
                    <th className="py-3 px-4">Liga</th>
                    <th className="py-3 px-4">Mercado · Seleção</th>
                    <th className="py-3 px-4">Casa</th>
                    <th className="py-3 px-4 text-right">Odd</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Validar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EBF2EE] text-[#0F1F17] tabular-nums">
                  {filteredSignals.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 px-4 text-center text-[#52665C]">
                        Nenhum sinal registrado ainda. Salve sinais ou registre apostas na aba Oportunidades.
                      </td>
                    </tr>
                  ) : (
                    filteredSignals.map((sig) => (
                      <tr key={sig.id} className="hover:bg-[#F8FBF9]">
                        <td className="py-3 px-4">
                          {sig.fixtureId ? (
                            <Link
                              to={`/match/${sig.fixtureId}`}
                              className="font-bold text-[#0F1F17] hover:text-[#059669]"
                            >
                              {sig.matchLabel}
                            </Link>
                          ) : (
                            <span className="font-bold text-[#0F1F17]">{sig.matchLabel}</span>
                          )}
                          <div className="text-[10px] text-[#7A8F84]">
                            {new Date(sig.createdAt).toLocaleDateString('pt-BR')}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-[#52665C]">{sig.leagueName}</td>
                        <td className="py-3 px-4">
                          <span className="font-semibold">{sig.market}</span>{' '}
                          <span className="px-2 py-0.5 rounded bg-[#ECFDF5] text-[#059669] font-semibold">
                            {sig.selection}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-[#7A8F84]">{sig.bookmaker}</td>
                        <td className="py-3 px-4 text-right font-extrabold text-[#059669]">
                          {Number(sig.odd).toFixed(2)}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              sig.result === 'Green'
                                ? 'bg-emerald-100 text-emerald-700'
                                : sig.result === 'Red'
                                  ? 'bg-red-100 text-red-700'
                                  : sig.result === 'Void'
                                    ? 'bg-slate-100 text-slate-600'
                                    : 'bg-amber-100 text-amber-700'
                            }`}
                          >
                            {sig.result}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            {(['Green', 'Red', 'Void'] as const).map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => void handleSignalResult(sig.id, st)}
                                className={`px-2 py-1 rounded text-[10px] font-bold border cursor-pointer transition-colors ${
                                  sig.result === st
                                    ? 'bg-[#059669] text-white border-[#059669]'
                                    : 'bg-white text-[#52665C] border-[#DCE7E0] hover:border-[#059669]'
                                }`}
                              >
                                {st}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <>
        {/* Pré-Live Quick Strategy Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ['TODOS', 'Todas as Odds'],
              ['FAVORITOS', 'Favoritos Pré-Live (Odd ≤ 1.85)'],
              ['GOLS', 'Gols (Over / Under)'],
              ['AMBAS', 'Ambas Marcam'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setQuickFilter(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                quickFilter === id
                  ? 'bg-[#ECFDF5] border-[#059669] text-[#059669]'
                  : 'bg-white border-[#DCE7E0] text-[#52665C] hover:text-[#0F1F17]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Market Pills & Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {markets.map((m) => {
              const active = activeMarket === m
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setActiveMarket(m)}
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-white text-[#52665C] border-[#DCE7E0] hover:text-[#0F1F17]'
                  }`}
                >
                  {m}
                </button>
              )
            })}
          </div>

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar por time ou mercado..."
            className="h-9 px-3.5 rounded-[8px] bg-white border border-[#DCE7E0] text-xs text-[#0F1F17] placeholder:text-[#8CA095] focus:outline-none focus:border-[#059669] w-full sm:w-64"
          />
        </div>

        {/* Real Odds Table */}
        <div className="rounded-2xl bg-white border border-[#DCE7E0] overflow-x-auto shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F6FAF7] border-b border-[#DCE7E0] text-[#52665C] uppercase">
              <tr>
                <th className="py-3 px-4">Partida</th>
                <th className="py-3 px-4">Liga</th>
                <th className="py-3 px-4">Mercado</th>
                <th className="py-3 px-4">Seleção</th>
                <th className="py-3 px-4">Casa</th>
                <th className="py-3 px-4 text-right">Odd Real</th>
                <th className="py-3 px-4 text-right"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBF2EE] text-[#0F1F17] tabular-nums">
              {loading && filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-4 text-center text-[#52665C]">
                    Buscando odds reais Pré-Live para {getShortLabel(dayOffset)}...
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-4 text-center text-[#52665C]">
                    Nenhuma odd real encontrada para {getShortLabel(dayOffset)} com estes filtros.
                  </td>
                </tr>
              ) : (
                filteredItems.map((row) => (
                  <tr key={row.id} className="hover:bg-[#F8FBF9]">
                    <td className="py-3 px-4">
                      <Link
                        to={`/match/${row.matchId}`}
                        className="font-bold text-[#0F1F17] hover:text-[#059669]"
                      >
                        {row.matchLabel}
                      </Link>
                      <div className="text-[10px] text-[#7A8F84]">{row.kickoff}</div>
                    </td>
                    <td className="py-3 px-4 text-[#52665C]">{row.leagueName}</td>
                    <td className="py-3 px-4 font-semibold">{row.market}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded bg-[#ECFDF5] text-[#059669] font-semibold">
                        {row.selection}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[#7A8F84]">{row.bookmaker}</td>
                    <td className="py-3 px-4 text-right font-extrabold text-[#059669]">
                      {row.odd}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleSaveSignalOnly(row)}
                          disabled={Boolean(savedSignalIds[row.id])}
                          title="Salvar sinal para validação histórica"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-[#DCE7E0] hover:border-[#059669] text-[#52665C] hover:text-[#059669] disabled:opacity-60 text-[11px] font-semibold cursor-pointer transition-colors"
                        >
                          {savedSignalIds[row.id] ? (
                            <CheckCircle2 className="w-3 h-3 text-[#059669]" />
                          ) : (
                            <BookmarkPlus className="w-3 h-3" />
                          )}
                          <span>{savedSignalIds[row.id] ? 'Salvo' : 'Sinal'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openBet(row)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-[11px] font-bold cursor-pointer transition-colors"
                        >
                          <TrendingUp className="w-3 h-3" />
                          Apostar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
          </>
        )}
      </div>

      {/* Modal Registrar Aposta inline */}
      {betDraft && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#064E3B]/35 backdrop-blur-sm"
          onClick={() => setBetDraft(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white border border-[#DCE7E0] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-diatype-condensed text-xl font-bold uppercase text-[#0F1F17]">
                Registrar Aposta
              </h2>
              <button
                type="button"
                onClick={() => setBetDraft(null)}
                className="p-1 text-[#7A8F84] hover:text-[#0F1F17] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Resumo da odd */}
            <div className="mb-4 p-3 rounded-xl bg-[#F8FBF9] border border-[#EBF2EE] space-y-1">
              <div className="font-bold text-[#0F1F17] text-sm">{betDraft.matchLabel}</div>
              <div className="text-[11px] text-[#52665C]">
                {betDraft.market} ·{' '}
                <span className="font-semibold text-[#059669]">{betDraft.selection}</span>
              </div>
              <div className="text-lg font-extrabold text-[#059669] tabular-nums">
                @ {betDraft.odd}
              </div>
            </div>

            {betSuccess ? (
              <div className="py-4 text-center">
                <div className="text-2xl mb-1">✅</div>
                <div className="text-sm font-bold text-[#059669]">Aposta registrada!</div>
              </div>
            ) : (
              <form onSubmit={(e) => void handleBet(e)} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#1E3A2F] mb-1">
                    Valor da aposta (R$)
                  </label>
                  <input
                    ref={stakeRef}
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={betStake}
                    onChange={(e) => setBetStake(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-[#F8FBF9] border border-[#DCE7E0] text-sm text-[#0F1F17] focus:outline-none focus:border-[#059669]"
                  />
                </div>
                <div className="text-[11px] text-[#52665C]">
                  Retorno potencial:{' '}
                  <span className="font-extrabold text-[#059669] tabular-nums">
                    R${' '}
                    {(Number(betStake.replace(',', '.') || 0) * Number(betDraft.odd)).toFixed(2)}
                  </span>
                </div>
                <button
                  type="submit"
                  disabled={betSaving}
                  className="w-full h-10 rounded-full bg-[#059669] text-white text-xs font-extrabold uppercase tracking-wider hover:bg-[#047857] disabled:opacity-60 cursor-pointer"
                >
                  {betSaving ? 'Salvando...' : 'Confirmar Aposta'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
