import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Bell,
  Trophy,
  User,
  Calendar,
  MapPin,
  Clock,
  Info,
  Sparkles,
} from 'lucide-react'
import type { MatchItem, TeamStatRow } from '../data/mockMatches'
import { LoadfutLogo } from '../components/LoadfutLogo'
import { TeamCrest } from '../components/TeamCrest'
import {
  getLeagueStandings,
  getMatchDetails,
  getMatchEvents,
  getMatchH2H,
  getMatchPredictions,
  type RealMatchEvent,
  type RealOddMarket,
  type RealPlayerStat,
  type RealPrediction,
  type RealStandingRow,
} from '../services/apiFootball'

const MATCH_TABS = [
  { id: 'visao-geral', label: 'Visão Geral' },
  { id: 'estatisticas', label: 'Estatísticas' },
  { id: 'props', label: 'Odds & Props' },
  { id: 'escalacao', label: 'Jogadores' },
  { id: 'confrontos', label: 'Confrontos' },
  { id: 'classificacao', label: 'Classificação' },
  { id: 'loadfut-ia', label: 'LOADFUT IA' },
  { id: 'dica', label: 'Dica LOADFUT' },
] as const

type TabId = (typeof MATCH_TABS)[number]['id']

export function MatchDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const matchId = id ?? ''

  const [match, setMatch] = useState<MatchItem | null>(null)
  const [teamStats, setTeamStats] = useState<TeamStatRow[]>([])
  const [odds, setOdds] = useState<RealOddMarket[]>([])
  const [players, setPlayers] = useState<RealPlayerStat[]>([])
  const [events, setEvents] = useState<RealMatchEvent[]>([])
  const [h2hMatches, setH2hMatches] = useState<MatchItem[] | null>(null)
  const [h2hError, setH2hError] = useState<string | undefined>(undefined)
  const [standings, setStandings] = useState<RealStandingRow[] | null>(null)
  const [standingsError, setStandingsError] = useState<string | undefined>(undefined)
  const [prediction, setPrediction] = useState<RealPrediction | null | undefined>(undefined)
  const [predictionError, setPredictionError] = useState<string | undefined>(undefined)

  const [loadedMatchId, setLoadedMatchId] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | undefined>(undefined)
  const [activeTab, setActiveTab] = useState<TabId>('visao-geral')
  const [bellNotified, setBellNotified] = useState(false)

  const loading = loadedMatchId !== matchId
  const tabLoading = Boolean(
    match &&
      ((activeTab === 'confrontos' && h2hMatches === null && match.home.id && match.away.id) ||
        (activeTab === 'classificacao' && standings === null && match.season) ||
        (activeTab === 'loadfut-ia' && prediction === undefined))
  )

  useEffect(() => {
    let cancelled = false

    void Promise.all([getMatchDetails(matchId), getMatchEvents(matchId)]).then(
      ([res, evRes]) => {
        if (cancelled) return
        setMatch(res.data.match)
        setTeamStats(res.data.stats)
        setOdds(res.data.odds)
        setPlayers(res.data.players)
        setEvents(evRes.data)
        setH2hMatches(null)
        setH2hError(undefined)
        setStandings(null)
        setStandingsError(undefined)
        setPrediction(undefined)
        setPredictionError(undefined)
        setErrorMsg(res.error)
        setLoadedMatchId(matchId)
      }
    )
    return () => {
      cancelled = true
    }
  }, [matchId])

  // Lazy-load heavy tabs on demand to protect the 100/day quota
  useEffect(() => {
    if (!match) return
    let cancelled = false

    if (activeTab === 'confrontos' && h2hMatches === null && match.home.id && match.away.id) {
      void getMatchH2H(match.home.id, match.away.id).then((res) => {
        if (cancelled) return
        setH2hMatches(res.data)
        setH2hError(res.error)
      })
    } else if (activeTab === 'classificacao' && standings === null && match.season) {
      void getLeagueStandings(match.leagueId, match.season).then((res) => {
        if (cancelled) return
        setStandings(res.data)
        setStandingsError(res.error)
      })
    } else if (activeTab === 'loadfut-ia' && prediction === undefined) {
      void getMatchPredictions(matchId).then((res) => {
        if (cancelled) return
        setPrediction(res.data)
        setPredictionError(res.error)
      })
    }

    return () => {
      cancelled = true
    }
  }, [activeTab, match, matchId, h2hMatches, standings, prediction])

  const currentTabMeta = MATCH_TABS.find((t) => t.id === activeTab)

  return (
    <div className="min-h-screen pb-28 bg-[#F6FAF7]">
      {/* Contextual Top Bar */}
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-xl border-b border-[#DCE7E0]">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/partidas')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F6FAF7] border border-[#DCE7E0] hover:bg-[#ECFDF5] text-xs font-semibold text-[#0F1F17] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#059669]" />
            <span>Voltar</span>
          </button>

          <Link to="/partidas">
            <LoadfutLogo size="sm" withText />
          </Link>

          <Link
            to="/auth"
            className="w-8 h-8 rounded-full flex items-center justify-center bg-[#ECFDF5] text-[#059669]"
            style={{ boxShadow: '0 0 0 2px #059669' }}
            title="Entrar"
          >
            <User className="w-4 h-4" />
          </Link>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 pt-6 space-y-6">
        {loading ? (
          <div className="rounded-2xl bg-white border border-[#DCE7E0] p-12 text-center shadow-xs">
            <p className="text-sm text-[#52665C]">
              Carregando dados reais da partida, eventos, odds e jogadores...
            </p>
          </div>
        ) : !match ? (
          <div className="rounded-2xl bg-white border border-[#DCE7E0] p-12 text-center shadow-xs space-y-3">
            <p className="text-sm font-semibold text-[#0F1F17]">
              {errorMsg || 'Partida real não encontrada.'}
            </p>
            <Link
              to="/partidas"
              className="inline-flex items-center px-4 py-2 rounded-full bg-[#059669] text-white text-xs font-bold uppercase tracking-wider"
            >
              Voltar para Partidas
            </Link>
          </div>
        ) : (
          <>
            {/* Match Hero Card */}
            <div className="relative rounded-2xl bg-white border border-[#DCE7E0] p-5 sm:p-7 overflow-hidden shadow-[0_8px_28px_rgba(6,78,59,0.06)]">
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 text-xs text-[#52665C] mb-6">
                <span className="tabular-nums font-medium">{match.date}</span>

                <div className="flex flex-wrap items-center justify-center gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F1F17]">
                    <Trophy className="w-3.5 h-3.5 text-[#059669]" />
                    {match.leagueName}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-[#059669] text-[10px] font-bold uppercase tracking-wider">
                    {match.round}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="hidden sm:inline">{match.stadium}</span>
                  <button
                    type="button"
                    onClick={() => setBellNotified((v) => !v)}
                    aria-label="Ativar notificações da partida"
                    className={`p-1.5 rounded-full border transition-colors cursor-pointer ${
                      bellNotified
                        ? 'bg-[#059669] border-[#059669] text-white'
                        : 'bg-[#F6FAF7] border-[#DCE7E0] text-[#52665C] hover:text-[#059669]'
                    }`}
                  >
                    <Bell className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="relative z-10 grid grid-cols-[1fr_auto_1fr] items-center gap-4 sm:gap-8 py-2">
                <div className="flex flex-col items-center text-center gap-3">
                  <TeamCrest
                    name={match.home.name}
                    short={match.home.short}
                    color={match.home.color}
                    logoUrl={match.home.logoUrl}
                    size="lg"
                  />
                  <span className="font-diatype-condensed text-lg sm:text-2xl font-bold uppercase text-[#0F1F17] tracking-wide">
                    {match.home.name}
                  </span>
                </div>

                <div className="flex flex-col items-center justify-center gap-2">
                  <div className="px-5 py-2.5 rounded-xl bg-[#F6FAF7] border border-[#DCE7E0] text-2xl sm:text-3xl font-extrabold text-[#059669] tabular-nums">
                    {match.status !== 'Agendado' &&
                    match.scoreHome !== null &&
                    match.scoreHome !== undefined
                      ? `${match.scoreHome} - ${match.scoreAway}`
                      : match.time}
                  </div>
                  <span className="px-3 py-0.5 rounded-full bg-[#ECFDF5] text-[10px] font-bold uppercase tracking-wider text-[#059669]">
                    {match.status === 'Ao Vivo' && match.elapsed
                      ? `${match.status} · ${match.elapsed}'`
                      : match.status}
                  </span>
                </div>

                <div className="flex flex-col items-center text-center gap-3">
                  <TeamCrest
                    name={match.away.name}
                    short={match.away.short}
                    color={match.away.color}
                    logoUrl={match.away.logoUrl}
                    size="lg"
                  />
                  <span className="font-diatype-condensed text-lg sm:text-2xl font-bold uppercase text-[#0F1F17] tracking-wide">
                    {match.away.name}
                  </span>
                </div>
              </div>
            </div>

            {/* 11 Horizontal Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 border-b border-[#DCE7E0]">
              {MATCH_TABS.map((tab) => {
                const active = activeTab === tab.id
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#059669] text-white font-bold shadow-xs'
                        : 'text-[#52665C] hover:text-[#0F1F17] hover:bg-white'
                    }`}
                  >
                    <span>{tab.label}</span>
                  </button>
                )
              })}
            </div>

            {/* Tab Content (Real-Only) */}
            {activeTab === 'visao-geral' ? (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="lg:col-span-2 space-y-5">
                  {/* Real Odds Preview */}
                  <div className="rounded-2xl bg-white border border-[#DCE7E0] p-5 shadow-xs space-y-4">
                    <div className="flex items-center justify-between">
                      <h2 className="font-diatype-condensed text-xl font-bold uppercase text-[#0F1F17]">
                        ODDS REAIS DA PARTIDA
                      </h2>
                      {odds.length > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#059669] text-[10px] font-bold uppercase">
                          {odds[0].bookmaker}
                        </span>
                      )}
                    </div>

                    {odds.length === 0 ? (
                      <p className="text-xs text-[#7A8F84] py-4">
                        Odds reais ainda não disponíveis para esta partida na API-Football.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {odds.slice(0, 3).map((market) => (
                          <div
                            key={market.betName}
                            className="p-3.5 rounded-xl bg-[#F8FBF9] border border-[#EBF2EE] space-y-2"
                          >
                            <div className="text-xs font-bold text-[#0F1F17]">
                              {market.betName}
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {market.values.map((v) => (
                                <span
                                  key={v.value}
                                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-[#DCE7E0] text-xs"
                                >
                                  <span className="text-[#52665C] font-medium">{v.value}</span>
                                  <span className="font-extrabold text-[#059669] tabular-nums">
                                    {v.odd}
                                  </span>
                                </span>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Summary of stats & players */}
                  <div className="rounded-2xl bg-white border border-[#DCE7E0] p-5 shadow-xs">
                    <h2 className="font-diatype-condensed text-xl font-bold uppercase text-[#0F1F17] mb-2">
                      RESUMO ESTATÍSTICO REAL
                    </h2>
                    <p className="text-xs text-[#52665C]">
                      {teamStats.length > 0
                        ? `${teamStats.length} estatísticas da partida e ${players.length} jogadores com métricas reais disponíveis nas abas "Estatísticas" e "Jogadores".`
                        : 'Estatísticas da partida e de jogadores serão carregadas automaticamente após o início do jogo.'}
                    </p>
                  </div>
                </div>

                <div className="space-y-5">
                  <div className="rounded-2xl bg-white border border-[#DCE7E0] p-5 shadow-xs">
                    <h2 className="font-diatype-condensed text-xl font-bold uppercase text-[#0F1F17] mb-4">
                      INFORMAÇÕES
                    </h2>
                    <ul className="space-y-3 text-xs text-[#1E3A2F]">
                      <li className="flex items-center gap-2.5">
                        <Calendar className="w-4 h-4 text-[#059669]" />
                        <span className="tabular-nums">
                          {match.date} · {match.time}
                        </span>
                      </li>
                      <li className="flex items-center gap-2.5">
                        <Trophy className="w-4 h-4 text-[#10B981]" />
                        <span>{match.leagueName}</span>
                      </li>
                      <li className="flex items-center gap-2.5">
                        <Info className="w-4 h-4 text-[#7A8F84]" />
                        <span>{match.round}</span>
                      </li>
                      <li className="flex items-center gap-2.5">
                        <MapPin className="w-4 h-4 text-[#7A8F84]" />
                        <span>
                          {match.stadium}, {match.city}
                        </span>
                      </li>
                      <li className="flex items-center gap-2.5">
                        <Clock className="w-4 h-4 text-[#7A8F84]" />
                        <span className="tabular-nums">Início {match.time}</span>
                      </li>
                    </ul>
                  </div>

                  {/* Real Match Events */}
                  <div className="rounded-2xl bg-white border border-[#DCE7E0] p-5 shadow-xs">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F1F17] mb-3">
                      Eventos da Partida ({events.length})
                    </h3>
                    {events.length === 0 ? (
                      <p className="text-xs text-[#7A8F84] py-3 text-center">
                        Nenhum evento registrado para esta partida
                      </p>
                    ) : (
                      <ul className="space-y-2 text-xs">
                        {events.map((ev, i) => (
                          <li
                            key={`${ev.elapsed}-${ev.playerName}-${i}`}
                            className="flex items-start justify-between gap-2 p-2.5 rounded-lg bg-[#F8FBF9] border border-[#EBF2EE]"
                          >
                            <div>
                              <span className="font-bold text-[#0F1F17]">{ev.playerName}</span>
                              <div className="text-[11px] text-[#52665C]">
                                {ev.detail} · {ev.teamName}
                              </div>
                            </div>
                            <span className="px-2 py-0.5 rounded bg-[#ECFDF5] text-[#059669] font-bold tabular-nums shrink-0">
                              {ev.elapsed}
                              {ev.extra ? `+${ev.extra}` : ''}&apos;
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            ) : activeTab === 'estatisticas' ? (
              <div className="rounded-2xl bg-white border border-[#DCE7E0] p-5 space-y-4 shadow-xs">
                <div>
                  <h2 className="font-diatype-condensed text-2xl font-bold uppercase text-[#0F1F17]">
                    Estatísticas Reais da Partida
                  </h2>
                  <p className="text-xs text-[#52665C]">
                    {match.home.name} vs {match.away.name}
                  </p>
                </div>

                {teamStats.length === 0 ? (
                  <p className="text-xs text-[#7A8F84] py-6 text-center">
                    Estatísticas reais ainda não disponíveis para esta partida na API-Football.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#DCE7E0] text-[11px] font-bold uppercase tracking-wider text-[#7A8F84]">
                          <th className="py-2.5 pr-4">Estatística</th>
                          <th className="py-2.5 px-3 text-right">{match.home.name}</th>
                          <th className="py-2.5 pl-3 text-right">{match.away.name}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EBF2EE] text-xs tabular-nums">
                        {teamStats.map((row) => (
                          <tr key={row.label} className="hover:bg-[#F8FBF9]">
                            <td className="py-3 pr-4 font-semibold text-[#0F1F17]">{row.label}</td>
                            <td className="py-3 px-3 text-right font-bold text-[#059669]">
                              {row.homeAvg}
                            </td>
                            <td className="py-3 pl-3 text-right font-bold text-[#0F1F17]">
                              {row.awayAvg}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : activeTab === 'props' ? (
              <div className="rounded-2xl bg-white border border-[#DCE7E0] p-5 space-y-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <h2 className="font-diatype-condensed text-2xl font-bold uppercase text-[#0F1F17]">
                    Mercados & Odds Reais (/odds)
                  </h2>
                  {odds.length > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#059669] text-[10px] font-bold uppercase">
                      {odds[0].bookmaker}
                    </span>
                  )}
                </div>

                {odds.length === 0 ? (
                  <p className="text-xs text-[#7A8F84] py-8 text-center">
                    Nenhuma odd real retornada pela API-Football para esta partida.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {odds.map((market) => (
                      <div
                        key={market.betName}
                        className="p-4 rounded-xl bg-[#F8FBF9] border border-[#EBF2EE] space-y-2.5"
                      >
                        <div className="text-xs font-bold uppercase tracking-wide text-[#0F1F17]">
                          {market.betName}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {market.values.map((v) => (
                            <div
                              key={v.value}
                              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-[#DCE7E0] text-xs"
                            >
                              <span className="text-[#52665C]">{v.value}</span>
                              <span className="font-extrabold text-[#059669] tabular-nums">
                                {v.odd}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : activeTab === 'escalacao' ? (
              <div className="rounded-2xl bg-white border border-[#DCE7E0] p-5 space-y-4 shadow-xs">
                <div>
                  <h2 className="font-diatype-condensed text-2xl font-bold uppercase text-[#0F1F17]">
                    Estatísticas Reais de Jogadores (/fixtures/players)
                  </h2>
                  <p className="text-xs text-[#52665C]">
                    {players.length > 0
                      ? `${players.length} jogadores com métricas registradas`
                      : 'Estatísticas individuais ficam disponíveis após o início da partida.'}
                  </p>
                </div>

                {players.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#DCE7E0] text-[11px] font-bold uppercase tracking-wider text-[#7A8F84]">
                          <th className="py-2.5 pr-4">Jogador</th>
                          <th className="py-2.5 px-2">Time</th>
                          <th className="py-2.5 px-2 text-right">Min</th>
                          <th className="py-2.5 px-2 text-right">Nota</th>
                          <th className="py-2.5 px-2 text-right">Chutes</th>
                          <th className="py-2.5 px-2 text-right">No Gol</th>
                          <th className="py-2.5 px-2 text-right">Desarmes</th>
                          <th className="py-2.5 pl-2 text-right">Passes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EBF2EE] tabular-nums">
                        {players.map((p) => (
                          <tr key={p.id} className="hover:bg-[#F8FBF9]">
                            <td className="py-2.5 pr-4 font-semibold text-[#0F1F17] flex items-center gap-2">
                              {p.playerPhoto && (
                                <img
                                  src={p.playerPhoto}
                                  alt={p.playerName}
                                  className="w-6 h-6 rounded-full object-cover border border-[#DCE7E0]"
                                />
                              )}
                              <span>{p.playerName}</span>
                            </td>
                            <td className="py-2.5 px-2 text-[#52665C]">{p.teamName}</td>
                            <td className="py-2.5 px-2 text-right">{p.minutes}&apos;</td>
                            <td className="py-2.5 px-2 text-right font-bold text-[#059669]">
                              {p.rating}
                            </td>
                            <td className="py-2.5 px-2 text-right">{p.shotsTotal}</td>
                            <td className="py-2.5 px-2 text-right">{p.shotsOn}</td>
                            <td className="py-2.5 px-2 text-right">{p.tackles}</td>
                            <td className="py-2.5 pl-2 text-right">{p.passes}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : activeTab === 'confrontos' ? (
              <div className="rounded-2xl bg-white border border-[#DCE7E0] p-5 space-y-4 shadow-xs">
                <h2 className="font-diatype-condensed text-2xl font-bold uppercase text-[#0F1F17]">
                  Confrontos Diretos (H2H)
                </h2>
                {tabLoading ? (
                  <p className="text-xs text-[#52665C] py-6 text-center">
                    Carregando histórico real de confrontos...
                  </p>
                ) : !h2hMatches || h2hMatches.length === 0 ? (
                  <p className="text-xs text-[#7A8F84] py-6 text-center">
                    {h2hError ?? 'Nenhum confronto direto anterior encontrado na API-Football.'}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {h2hMatches.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between p-3.5 rounded-xl bg-[#F8FBF9] border border-[#EBF2EE] text-xs"
                      >
                        <div className="text-[#7A8F84] tabular-nums w-16 shrink-0">{m.date}</div>
                        <div className="flex-1 font-bold text-[#0F1F17] text-right pr-3 truncate">
                          {m.home.name}
                        </div>
                        <div className="px-3 py-1 rounded-lg bg-white border border-[#DCE7E0] font-extrabold text-[#059669] tabular-nums shrink-0">
                          {m.scoreHome ?? 0} - {m.scoreAway ?? 0}
                        </div>
                        <div className="flex-1 font-bold text-[#0F1F17] pl-3 truncate">
                          {m.away.name}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : activeTab === 'classificacao' ? (
              <div className="rounded-2xl bg-white border border-[#DCE7E0] p-5 space-y-4 shadow-xs">
                <h2 className="font-diatype-condensed text-2xl font-bold uppercase text-[#0F1F17]">
                  Classificação Real · {match.leagueName}
                </h2>
                {tabLoading ? (
                  <p className="text-xs text-[#52665C] py-6 text-center">
                    Carregando tabela oficial da liga...
                  </p>
                ) : !standings || standings.length === 0 ? (
                  <div className="py-6 px-4 text-center space-y-1.5">
                    <p className="text-xs font-semibold text-[#52665C]">
                      {standingsError ?? 'Tabela de classificação não disponível para esta competição.'}
                    </p>
                    {standingsError && (
                      <p className="text-[11px] text-[#7A8F84]">
                        Temporada consultada: {match.season} · Liga #{match.leagueId}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#DCE7E0] text-[11px] font-bold uppercase tracking-wider text-[#7A8F84]">
                          <th className="py-2.5 pr-2">#</th>
                          <th className="py-2.5 px-2">Time</th>
                          <th className="py-2.5 px-2 text-right">J</th>
                          <th className="py-2.5 px-2 text-right">V</th>
                          <th className="py-2.5 px-2 text-right">E</th>
                          <th className="py-2.5 px-2 text-right">D</th>
                          <th className="py-2.5 px-2 text-right">SG</th>
                          <th className="py-2.5 pl-2 text-right">Pts</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EBF2EE] tabular-nums">
                        {standings.map((r) => {
                          const isMatchTeam =
                            r.teamId === match.home.id || r.teamId === match.away.id
                          return (
                            <tr
                              key={r.teamId}
                              className={isMatchTeam ? 'bg-[#ECFDF5]' : 'hover:bg-[#F8FBF9]'}
                            >
                              <td className="py-2.5 pr-2 font-bold text-[#059669]">{r.rank}</td>
                              <td className="py-2.5 px-2 flex items-center gap-2 font-semibold text-[#0F1F17]">
                                <img
                                  src={r.teamLogo}
                                  alt={r.teamName}
                                  className="w-5 h-5 object-contain"
                                />
                                <span>{r.teamName}</span>
                              </td>
                              <td className="py-2.5 px-2 text-right">{r.played}</td>
                              <td className="py-2.5 px-2 text-right">{r.win}</td>
                              <td className="py-2.5 px-2 text-right">{r.draw}</td>
                              <td className="py-2.5 px-2 text-right">{r.lose}</td>
                              <td className="py-2.5 px-2 text-right">{r.goalsDiff}</td>
                              <td className="py-2.5 pl-2 text-right font-extrabold text-[#059669]">
                                {r.points}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : activeTab === 'loadfut-ia' ? (
              <div className="rounded-2xl bg-white border border-[#DCE7E0] p-6 space-y-5 shadow-xs">
                <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-[#059669]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Análise Preditiva Real · API-Football (/predictions)</span>
                </div>
                {tabLoading ? (
                  <p className="text-xs text-[#52665C] py-6 text-center">
                    Carregando probabilidades e comparativo real...
                  </p>
                ) : !prediction ? (
                  <p className="text-xs text-[#7A8F84] py-6 text-center">
                    {predictionError ?? 'Previsões não disponíveis para esta partida na API-Football.'}
                  </p>
                ) : (
                  <div className="space-y-5">
                    <div className="p-4 rounded-xl bg-[#ECFDF5] border border-[#10B981]/30">
                      <div className="text-[11px] font-bold uppercase text-[#059669]">
                        Recomendação Algorítmica
                      </div>
                      <div className="text-base font-extrabold text-[#064E3B] mt-1">
                        {prediction.advice}
                      </div>
                      <div className="text-xs text-[#047857] mt-1">
                        Favorito: {prediction.winnerName}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3 text-center">
                      <div className="p-3 rounded-xl bg-[#F8FBF9] border border-[#EBF2EE]">
                        <div className="text-[11px] text-[#52665C]">{match.home.name}</div>
                        <div className="text-xl font-extrabold text-[#059669] tabular-nums mt-1">
                          {prediction.percentHome}
                        </div>
                      </div>
                      <div className="p-3 rounded-xl bg-[#F8FBF9] border border-[#EBF2EE]">
                        <div className="text-[11px] text-[#52665C]">Empate</div>
                        <div className="text-xl font-extrabold text-[#0F1F17] tabular-nums mt-1">
                          {prediction.percentDraw}
                        </div>
                      </div>
                      <div className="p-3 rounded-xl bg-[#F8FBF9] border border-[#EBF2EE]">
                        <div className="text-[11px] text-[#52665C]">{match.away.name}</div>
                        <div className="text-xl font-extrabold text-[#059669] tabular-nums mt-1">
                          {prediction.percentAway}
                        </div>
                      </div>
                    </div>

                    {prediction.comparison.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[#52665C]">
                          Comparativo dos Times
                        </h3>
                        <div className="divide-y divide-[#EBF2EE] rounded-xl border border-[#EBF2EE] overflow-hidden">
                          {prediction.comparison.map((row) => (
                            <div
                              key={row.label}
                              className="flex items-center justify-between px-4 py-2.5 bg-white text-xs tabular-nums"
                            >
                              <span className="font-bold text-[#059669] w-14">{row.home}</span>
                              <span className="font-semibold text-[#0F1F17]">{row.label}</span>
                              <span className="font-bold text-[#0F1F17] w-14 text-right">
                                {row.away}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-2xl bg-white border border-[#DCE7E0] p-10 text-center shadow-xs">
                <h2 className="font-diatype-condensed text-xl font-bold uppercase text-[#0F1F17] mb-1">
                  {currentTabMeta?.label}
                </h2>
                <p className="text-xs text-[#52665C]">
                  Seção aguardando integração com dados reais da API-Football.
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
