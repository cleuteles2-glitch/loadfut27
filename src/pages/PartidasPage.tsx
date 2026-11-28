import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Calendar,
  List,
  LayoutGrid,
  Settings,
  Search,
  TrendingUp,
  Trophy,
  ChevronDown,
  MapPin,
  X,
  Check,
  Globe,
  RefreshCw,
  Database,
} from 'lucide-react'
import type { LeagueGroup } from '../data/mockMatches'
import { TeamCrest } from '../components/TeamCrest'
import {
  formatCacheAge,
  getFixturesByDate,
  isAutoRefreshAllowed,
  type ApiQuotaInfo,
} from '../services/apiFootball'

const BASE_DATE = new Date()

function toIsoDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function formatLongDatePt(date: Date): string {
  return date.toLocaleDateString('pt-BR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function formatShortChipPt(date: Date): string {
  const day = date.getDate()
  const month = date
    .toLocaleDateString('pt-BR', { month: 'short' })
    .replace('.', '')
  return `${day} ${month}`
}

export function PartidasPage() {
  const [dayOffset, setDayOffset] = useState(0)
  const [viewMode, setViewMode] = useState<'lista' | 'mosaico'>('lista')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCountry, setSelectedCountry] = useState('Todos')
  const [collapsedLeagues, setCollapsedLeagues] = useState<Record<string, boolean>>({})
  const [leagueGroups, setLeagueGroups] = useState<LeagueGroup[]>([])
  const [enabledLeagues, setEnabledLeagues] = useState<Record<string, boolean>>({})
  const [leaguesModalOpen, setLeaguesModalOpen] = useState(false)
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [loadedIso, setLoadedIso] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [dataSource, setDataSource] = useState<'api' | 'cache' | 'unconfigured'>('api')
  const [cachedAt, setCachedAt] = useState<string | undefined>(undefined)
  const [quota, setQuota] = useState<ApiQuotaInfo | undefined>(undefined)
  const [apiError, setApiError] = useState<string | undefined>(undefined)

  const carouselRef = useRef<HTMLDivElement>(null)

  const activeDate = useMemo(() => {
    const d = new Date(BASE_DATE)
    d.setDate(BASE_DATE.getDate() + dayOffset)
    return d
  }, [dayOffset])

  const isoDate = toIsoDate(activeDate)
  const loading = refreshing || loadedIso !== isoDate

  const loadFixtures = useCallback(
    async (forceRefresh = false) => {
      setRefreshing(true)
      const result = await getFixturesByDate(isoDate, forceRefresh)
      setLeagueGroups(result.data)
      setDataSource(result.source)
      setCachedAt(result.cachedAt)
      setQuota(result.quota)
      setApiError(result.error)
      setEnabledLeagues((prev) => {
        const next: Record<string, boolean> = {}
        for (const g of result.data) {
          next[g.id] = prev[g.id] ?? true
        }
        return next
      })
      setLoadedIso(isoDate)
      setRefreshing(false)
    },
    [isoDate]
  )

  useEffect(() => {
    let cancelled = false
    void getFixturesByDate(isoDate, false).then((result) => {
      if (cancelled) return
      setLeagueGroups(result.data)
      setDataSource(result.source)
      setCachedAt(result.cachedAt)
      setQuota(result.quota)
      setApiError(result.error)
      setEnabledLeagues((prev) => {
        const next: Record<string, boolean> = {}
        for (const g of result.data) {
          next[g.id] = prev[g.id] ?? true
        }
        return next
      })
      setLoadedIso(isoDate)
    })
    const intervalId = window.setInterval(() => {
      if (isAutoRefreshAllowed()) {
        void loadFixtures(true)
      }
    }, 60 * 60 * 1000)
    return () => {
      cancelled = true
      window.clearInterval(intervalId)
    }
  }, [isoDate, loadFixtures])

  const headingTitle =
    dayOffset === 0
      ? 'Hoje'
      : dayOffset === 1
        ? 'Amanhã'
        : dayOffset === -1
          ? 'Ontem'
          : formatShortChipPt(activeDate)

  const countryList = useMemo(() => {
    const unique = Array.from(new Set(leagueGroups.map((g) => g.country))).sort()
    return [
      { id: 'Todos', label: 'Todos', flag: '🌐' },
      ...unique.map((c) => ({ id: c, label: c, flag: '⚽' })),
    ]
  }, [leagueGroups])

  const filteredLeagues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return leagueGroups
      .filter((group) => enabledLeagues[group.id] ?? true)
      .filter((group) => selectedCountry === 'Todos' || group.country === selectedCountry)
      .map((group) => {
        if (!q) return group
        const matches = group.matches.filter(
          (m) =>
            m.home.name.toLowerCase().includes(q) ||
            m.away.name.toLowerCase().includes(q) ||
            group.name.toLowerCase().includes(q) ||
            group.country.toLowerCase().includes(q)
        )
        return { ...group, matches }
      })
      .filter((group) => group.matches.length > 0)
  }, [leagueGroups, enabledLeagues, selectedCountry, searchQuery])

  const totalMatches = useMemo(
    () => filteredLeagues.reduce((acc, g) => acc + g.matches.length, 0),
    [filteredLeagues]
  )

  const toggleLeagueAccordion = (id: string) => {
    setCollapsedLeagues((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const scrollCarousel = (dir: 'left' | 'right') => {
    if (!carouselRef.current) return
    carouselRef.current.scrollBy({
      left: dir === 'left' ? -240 : 240,
      behavior: 'smooth',
    })
  }

  const allLeaguesSelected =
    leagueGroups.length > 0 && leagueGroups.every((g) => enabledLeagues[g.id] ?? true)

  return (
    <div className="relative min-h-screen pb-28 bg-[#F6FAF7]">
      {/* Top Atmospheric Banner Glow */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-[360px] md:h-[440px] z-0 overflow-hidden">
        <div className="partidas-atmosphere w-full h-full scale-110 opacity-90" />
        <div className="absolute inset-0 bg-gradient-to-b from-white/10 via-[#F6FAF7]/50 to-[#F6FAF7]" />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 pt-8 sm:pt-10">
        {/* Page Header */}
        <header className="pb-6 border-b border-[#DCE7E0] flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.25em] text-[#059669] mb-2">
              <Sparkles className="w-3.5 h-3.5 text-[#059669]" />
              <span>Loadfut · Dados Reais</span>
            </div>
            <h1 className="font-diatype-condensed text-5xl lg:text-7xl font-bold uppercase tracking-tight text-[#0F1F17] leading-none">
              {headingTitle}
            </h1>
            <p className="text-sm text-[#52665C] mt-2">{formatLongDatePt(activeDate)}</p>
          </div>

          {/* Right Controls */}
          <div className="flex flex-wrap items-center gap-2 relative">
            {/* Data Source + Refresh Pill */}
            <button
              type="button"
              onClick={() => void loadFixtures(true)}
              title="Atualizar dados reais (auto-refresh a cada 15 min)"
              className="h-9 px-3 rounded-[8px] bg-white border border-[#DCE7E0] text-[11px] font-semibold text-[#52665C] hover:text-[#059669] hover:border-[#059669]/40 inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
            >
              <Database className="w-3.5 h-3.5 text-[#059669]" />
              <span>
                {dataSource === 'api'
                  ? 'API-Football (Ao Vivo)'
                  : dataSource === 'cache'
                    ? `API-Football (Cache${formatCacheAge(cachedAt) ? ` · ${formatCacheAge(cachedAt)}` : ''})`
                    : 'API não configurada'}
              </span>
              {quota?.remaining !== null && quota?.remaining !== undefined && (
                <span className="px-1.5 py-0.5 rounded bg-[#ECFDF5] text-[#059669] font-bold tabular-nums">
                  {quota.remaining}/{quota.limit ?? 100}
                </span>
              )}
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin text-[#059669]' : ''}`} />
            </button>

            {/* Date Stepper */}
            <div className="inline-flex items-center bg-white border border-[#DCE7E0] rounded-[8px] h-9 px-1 shadow-xs">
              <button
                type="button"
                onClick={() => setDayOffset((d) => d - 1)}
                aria-label="Dia anterior"
                className="p-1.5 text-[#52665C] hover:text-[#0F1F17] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setCalendarOpen((o) => !o)}
                className="inline-flex items-center gap-1.5 px-2.5 text-xs font-semibold text-[#0F1F17] hover:text-[#059669] cursor-pointer tabular-nums"
              >
                <Calendar className="w-3.5 h-3.5 text-[#059669]" />
                <span>{formatShortChipPt(activeDate)}</span>
              </button>
              <button
                type="button"
                onClick={() => setDayOffset((d) => d + 1)}
                aria-label="Próximo dia"
                className="p-1.5 text-[#52665C] hover:text-[#0F1F17] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {calendarOpen && (
              <div className="absolute right-0 top-11 z-30 w-64 rounded-xl bg-white border border-[#DCE7E0] p-3 shadow-xl">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#52665C]">
                    Selecionar Data
                  </span>
                  <button
                    type="button"
                    onClick={() => setCalendarOpen(false)}
                    className="text-[#7A8F84] hover:text-[#0F1F17] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[-2, -1, 0, 1, 2, 3].map((offset) => {
                    const d = new Date(BASE_DATE)
                    d.setDate(BASE_DATE.getDate() + offset)
                    const active = offset === dayOffset
                    return (
                      <button
                        key={offset}
                        type="button"
                        onClick={() => {
                          setDayOffset(offset)
                          setCalendarOpen(false)
                        }}
                        className={`py-1.5 px-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#059669] text-white font-bold'
                            : 'bg-[#F6FAF7] text-[#52665C] hover:bg-[#ECFDF5] hover:text-[#059669]'
                        }`}
                      >
                        {formatShortChipPt(d)}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Hoje & Amanhã quick-reset */}
            <button
              type="button"
              disabled={dayOffset === 0}
              onClick={() => setDayOffset(0)}
              className="h-9 px-3 rounded-[8px] bg-white border border-[#DCE7E0] text-xs font-semibold text-[#0F1F17] hover:bg-[#ECFDF5] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer shadow-xs"
            >
              Hoje
            </button>
            <button
              type="button"
              disabled={dayOffset === 1}
              onClick={() => setDayOffset(1)}
              className="h-9 px-3 rounded-[8px] bg-white border border-[#DCE7E0] text-xs font-semibold text-[#059669] hover:bg-[#ECFDF5] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer shadow-xs"
            >
              Amanhã
            </button>

            {/* View Mode Toggle */}
            <div className="inline-flex items-center bg-white border border-[#DCE7E0] rounded-[8px] h-9 p-0.5 shadow-xs">
              <button
                type="button"
                onClick={() => setViewMode('lista')}
                aria-label="Visualização em Lista"
                className={`h-8 px-2.5 rounded-[6px] inline-flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === 'lista'
                    ? 'bg-[#ECFDF5] text-[#059669]'
                    : 'text-[#52665C] hover:text-[#0F1F17]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Lista</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('mosaico')}
                aria-label="Visualização em Mosaico"
                className={`h-8 px-2.5 rounded-[6px] inline-flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === 'mosaico'
                    ? 'bg-[#ECFDF5] text-[#059669]'
                    : 'text-[#52665C] hover:text-[#0F1F17]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Mosaico</span>
              </button>
            </div>

            {/* Ligas Config Button */}
            <button
              type="button"
              onClick={() => setLeaguesModalOpen(true)}
              className="h-9 px-3 rounded-[8px] bg-white border border-[#DCE7E0] text-xs font-semibold text-[#0F1F17] hover:bg-[#ECFDF5] inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
            >
              <Settings className="w-3.5 h-3.5 text-[#059669]" />
              <span>Ligas</span>
            </button>
          </div>
        </header>

        {apiError && (
          <div className="mt-4 px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
            {apiError}
          </div>
        )}

        {/* Summary Badges & Search Bar */}
        <div className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-[#DCE7E0] text-xs font-semibold text-[#0F1F17] tabular-nums shadow-xs">
              <TrendingUp className="w-3.5 h-3.5 text-[#059669]" />
              <span>{totalMatches} Jogos</span>
            </div>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-[#DCE7E0] text-xs font-semibold text-[#0F1F17] tabular-nums shadow-xs">
              <Trophy className="w-3.5 h-3.5 text-[#10B981]" />
              <span>{filteredLeagues.length} Ligas</span>
            </div>
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-[#7A8F84] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Procurar partida, time ou liga…"
              className="w-full h-10 pl-9 pr-8 rounded-[8px] bg-white border border-[#DCE7E0] text-sm text-[#0F1F17] placeholder:text-[#8CA095] focus:outline-none focus:border-[#059669] transition-colors shadow-xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7A8F84] hover:text-[#0F1F17] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Country / Continent Carousel */}
        <div className="relative flex items-center gap-2 mb-7">
          <button
            type="button"
            onClick={() => scrollCarousel('left')}
            aria-label="Rolar para esquerda"
            className="w-8 h-8 rounded-full bg-white border border-[#DCE7E0] flex items-center justify-center text-[#52665C] hover:text-[#059669] hover:border-[#059669]/40 shrink-0 cursor-pointer shadow-xs"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div
            ref={carouselRef}
            className="flex items-center gap-2.5 overflow-x-auto no-scrollbar py-1 flex-1"
          >
            {countryList.map((c) => {
              const active = selectedCountry === c.id
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCountry(c.id)}
                  className={`shrink-0 px-4 py-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                    active
                      ? 'bg-[#059669] border-[#059669] text-white shadow-[0_6px_18px_rgba(5,150,105,0.22)]'
                      : 'bg-white border-[#DCE7E0] text-[#52665C] hover:text-[#0F1F17] hover:border-[#10B981]/50'
                  }`}
                >
                  <span className="text-base leading-none">
                    {c.id === 'Todos' ? (
                      <Globe className={`w-4 h-4 ${active ? 'text-white' : 'text-[#059669]'}`} />
                    ) : (
                      c.flag
                    )}
                  </span>
                  <span className="text-xs font-semibold whitespace-nowrap">{c.label}</span>
                </button>
              )
            })}
          </div>

          <button
            type="button"
            onClick={() => scrollCarousel('right')}
            aria-label="Rolar para direita"
            className="w-8 h-8 rounded-full bg-white border border-[#DCE7E0] flex items-center justify-center text-[#52665C] hover:text-[#059669] hover:border-[#059669]/40 shrink-0 cursor-pointer shadow-xs"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Match Feed */}
        {loading && filteredLeagues.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#DCE7E0] p-12 text-center shadow-sm">
            <p className="text-sm text-[#52665C]">Carregando partidas reais da API-Football...</p>
          </div>
        ) : filteredLeagues.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#DCE7E0] p-12 text-center shadow-sm">
            <p className="text-sm text-[#52665C]">
              Nenhuma partida real encontrada para esta data ou filtro.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {filteredLeagues.map((group) => {
              const isCollapsed = !!collapsedLeagues[group.id]
              return (
                <section key={group.id} className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => toggleLeagueAccordion(group.id)}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#ECFDF5]/60 border border-[#DCE7E0] transition-colors cursor-pointer shadow-xs"
                  >
                    <div className="flex items-center gap-3">
                      {group.logoUrl ? (
                        <img
                          src={group.logoUrl}
                          alt={group.name}
                          className="w-7 h-7 rounded-lg object-contain bg-white border border-[#DCE7E0] p-0.5 shrink-0"
                        />
                      ) : (
                        <span
                          className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold text-white shrink-0"
                          style={{ backgroundColor: group.badgeColor }}
                        >
                          <Trophy className="w-3.5 h-3.5 text-white" />
                        </span>
                      )}
                      <div className="text-left">
                        <div className="font-diatype-condensed text-base font-bold uppercase tracking-wide text-[#0F1F17] leading-tight">
                          {group.name}
                        </div>
                        <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#7A8F84]">
                          {group.country}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#ECFDF5] border border-[#10B981]/25 text-[11px] font-bold text-[#059669] tabular-nums">
                        {group.matches.length}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#7A8F84] transition-transform duration-200 ${
                          isCollapsed ? '-rotate-90' : ''
                        }`}
                      />
                    </div>
                  </button>

                  {!isCollapsed &&
                    (viewMode === 'lista' ? (
                      <div className="space-y-2">
                        {group.matches.map((match) => (
                          <Link
                            key={match.id}
                            to={`/match/${match.id}`}
                            className="group relative flex items-center justify-between px-4 sm:px-6 py-3.5 rounded-xl bg-white border border-[#DCE7E0] hover:border-[#059669]/60 hover:shadow-[0_6px_20px_rgba(5,150,105,0.08)] transition-all overflow-hidden"
                          >
                            <div className="relative z-10 flex items-center gap-3 flex-1 min-w-0">
                              <TeamCrest
                                name={match.home.name}
                                short={match.home.short}
                                color={match.home.color}
                                logoUrl={match.home.logoUrl}
                              />
                              <span className="text-xs sm:text-sm font-bold uppercase tracking-wide text-[#0F1F17] truncate">
                                {match.home.name}
                              </span>
                            </div>

                            <div className="relative z-10 flex flex-col items-center justify-center px-3 sm:px-6 shrink-0 text-center">
                              <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#7A8F84] max-w-[140px] truncate">
                                {match.round}
                              </span>
                              <span className="text-lg sm:text-xl font-extrabold text-[#059669] tabular-nums leading-tight my-0.5">
                                {match.status !== 'Agendado' &&
                                match.scoreHome !== null &&
                                match.scoreHome !== undefined
                                  ? `${match.scoreHome} - ${match.scoreAway}`
                                  : match.time}
                              </span>
                              <span className="text-[10px] font-medium text-[#7A8F84] tabular-nums">
                                {match.status === 'Ao Vivo' && match.elapsed
                                  ? `${match.elapsed}'`
                                  : match.date}
                              </span>
                            </div>

                            <div className="relative z-10 flex items-center justify-end gap-3 flex-1 min-w-0">
                              <span className="text-xs sm:text-sm font-bold uppercase tracking-wide text-[#0F1F17] truncate text-right">
                                {match.away.name}
                              </span>
                              <TeamCrest
                                name={match.away.name}
                                short={match.away.short}
                                color={match.away.color}
                                logoUrl={match.away.logoUrl}
                              />
                            </div>
                          </Link>
                        ))}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {group.matches.map((match) => (
                          <Link
                            key={match.id}
                            to={`/match/${match.id}`}
                            className="group relative rounded-2xl bg-white border border-[#DCE7E0] hover:border-[#059669]/60 hover:shadow-[0_10px_28px_rgba(5,150,105,0.1)] p-5 transition-all overflow-hidden flex flex-col justify-between gap-4"
                          >
                            <div className="relative z-10 flex items-center justify-between">
                              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#52665C]">
                                <Trophy className="w-3 h-3 text-[#059669]" />
                                {match.leagueName}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-[#ECFDF5] border border-[#10B981]/25 text-[10px] font-semibold text-[#059669]">
                                {match.status}
                              </span>
                            </div>

                            <div className="relative z-10 grid grid-cols-[1fr_auto_1fr] items-center gap-3 py-1">
                              <div className="flex flex-col items-center text-center gap-2">
                                <TeamCrest
                                  name={match.home.name}
                                  short={match.home.short}
                                  color={match.home.color}
                                  logoUrl={match.home.logoUrl}
                                  size="md"
                                />
                                <span className="text-xs font-bold uppercase tracking-wide text-[#0F1F17] line-clamp-1">
                                  {match.home.name}
                                </span>
                              </div>

                              <div className="flex flex-col items-center text-center px-2">
                                <span className="text-xl font-extrabold text-[#059669] tabular-nums">
                                  {match.status !== 'Agendado' &&
                                  match.scoreHome !== null &&
                                  match.scoreHome !== undefined
                                    ? `${match.scoreHome} - ${match.scoreAway}`
                                    : match.time}
                                </span>
                                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#7A8F84] mt-0.5">
                                  VS
                                </span>
                              </div>

                              <div className="flex flex-col items-center text-center gap-2">
                                <TeamCrest
                                  name={match.away.name}
                                  short={match.away.short}
                                  color={match.away.color}
                                  logoUrl={match.away.logoUrl}
                                  size="md"
                                />
                                <span className="text-xs font-bold uppercase tracking-wide text-[#0F1F17] line-clamp-1">
                                  {match.away.name}
                                </span>
                              </div>
                            </div>

                            <div className="relative z-10 pt-2.5 border-t border-[#EBF2EE] flex items-center justify-center gap-1.5 text-[11px] text-[#7A8F84]">
                              <MapPin className="w-3 h-3 text-[#059669]/70" />
                              <span className="truncate">{match.stadium}</span>
                            </div>
                          </Link>
                        ))}
                      </div>
                    ))}
                </section>
              )
            })}
          </div>
        )}
      </div>

      {/* Configurar Ligas Modal */}
      {leaguesModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#064E3B]/35 backdrop-blur-sm"
          onClick={() => setLeaguesModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-[#DCE7E0] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between mb-2">
              <div>
                <h2 className="font-diatype-condensed text-2xl font-bold uppercase text-[#0F1F17]">
                  Configurar Ligas
                </h2>
                <p className="text-xs text-[#52665C] mt-1">
                  Selecione as ligas que deseja visualizar na página de partidas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLeaguesModalOpen(false)}
                className="p-1.5 rounded-lg text-[#7A8F84] hover:text-[#0F1F17] hover:bg-[#F6FAF7] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 my-4">
              <button
                type="button"
                onClick={() =>
                  setEnabledLeagues(Object.fromEntries(leagueGroups.map((g) => [g.id, true])))
                }
                className="flex-1 h-8 rounded-lg bg-[#ECFDF5] hover:bg-[#D1FAE5] text-xs font-semibold text-[#059669] cursor-pointer"
              >
                Selecionar Todas
              </button>
              <button
                type="button"
                onClick={() =>
                  setEnabledLeagues(Object.fromEntries(leagueGroups.map((g) => [g.id, false])))
                }
                className="flex-1 h-8 rounded-lg bg-[#F6FAF7] hover:bg-[#EBF2EE] text-xs font-semibold text-[#52665C] cursor-pointer"
              >
                Desmarcar Todas
              </button>
            </div>

            <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
              {leagueGroups.map((group) => {
                const checked = enabledLeagues[group.id] ?? true
                return (
                  <button
                    key={group.id}
                    type="button"
                    onClick={() =>
                      setEnabledLeagues((prev) => ({
                        ...prev,
                        [group.id]: !(prev[group.id] ?? true),
                      }))
                    }
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#F8FBF9] hover:bg-[#ECFDF5]/60 border border-[#EBF2EE] transition-colors cursor-pointer"
                  >
                    <div className="text-left">
                      <div className="text-xs font-bold text-[#0F1F17]">{group.name}</div>
                      <div className="text-[10px] text-[#7A8F84]">{group.country}</div>
                    </div>
                    <span
                      className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors ${
                        checked
                          ? 'bg-[#059669] border-[#059669] text-white'
                          : 'border-[#CBD5E1] bg-white text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </span>
                  </button>
                )
              })}
            </div>

            <button
              type="button"
              onClick={() => setLeaguesModalOpen(false)}
              className="mt-5 w-full h-10 rounded-full bg-[#059669] text-white text-xs font-extrabold uppercase tracking-wider hover:bg-[#047857] cursor-pointer"
            >
              {allLeaguesSelected ? 'Aplicar Filtros' : 'Salvar Seleção'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
