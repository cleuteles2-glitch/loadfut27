import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { TrendingUp, Trophy, Wallet, Activity, ArrowRight, Sparkles, Database } from 'lucide-react'
import { fetchApiUsageStats, getFixturesByDate, type ApiUsageSummary } from '../services/apiFootball'
import type { MatchItem } from '../data/mockMatches'
import {
  calculateBankrollMetrics,
  fetchServerBankroll,
  formatBRL,
  getBetProfit,
  loadBankrollState,
  type BankrollState,
} from '../services/bankrollStorage'

function getTodayIso(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function DashboardPage() {
  const [matchesCount, setMatchesCount] = useState<number>(0)
  const [leaguesCount, setLeaguesCount] = useState<number>(0)
  const [featuredMatches, setFeaturedMatches] = useState<MatchItem[]>([])
  const [sourceLabel, setSourceLabel] = useState<string>('Carregando...')
  const [bankrollState, setBankrollState] = useState<BankrollState>(() => loadBankrollState())
  const [mysqlConnected, setMysqlConnected] = useState(false)
  const [usageStats, setUsageStats] = useState<ApiUsageSummary | null>(null)

  useEffect(() => {
    let cancelled = false

    void Promise.all([
      getFixturesByDate(getTodayIso()),
      fetchServerBankroll(),
      fetchApiUsageStats(),
    ]).then(([fixRes, bkRes, usageRes]) => {
      if (cancelled) return
      const all = fixRes.data.flatMap((g) => g.matches)
      setMatchesCount(all.length)
      setLeaguesCount(fixRes.data.length)
      setFeaturedMatches(all.slice(0, 5))
      setSourceLabel(
        fixRes.source === 'cache'
          ? 'API-Football (Cache)'
          : fixRes.source === 'api'
            ? 'API-Football (Ao Vivo)'
            : 'API não configurada'
      )

      if (bkRes.connected) {
        setMysqlConnected(true)
        setBankrollState((prev) => ({
          activeBankrollId:
            bkRes.bankrolls.find((b) => b.id === prev.activeBankrollId)?.id ??
            bkRes.bankrolls[0]?.id ??
            null,
          bankrolls: bkRes.bankrolls,
          bets: bkRes.bets,
        }))
      }
      if (usageRes) {
        setUsageStats(usageRes)
      }
    })

    return () => {
      cancelled = true
    }
  }, [])

  const activeBankroll = useMemo(
    () =>
      bankrollState.bankrolls.find((b) => b.id === bankrollState.activeBankrollId) ??
      bankrollState.bankrolls[0] ??
      null,
    [bankrollState]
  )

  const recentBets = useMemo(
    () =>
      activeBankroll
        ? bankrollState.bets.filter((b) => b.bankrollId === activeBankroll.id).slice(0, 5)
        : [],
    [bankrollState.bets, activeBankroll]
  )

  const metrics = useMemo(
    () => calculateBankrollMetrics(activeBankroll, bankrollState.bets),
    [activeBankroll, bankrollState.bets]
  )

  const kpis = [
    {
      label: 'Jogos Reais Hoje',
      value: String(matchesCount),
      delta: `${leaguesCount} ligas ativas`,
      icon: Trophy,
    },
    {
      label: 'Banca Atual',
      value: formatBRL(metrics.currentBalance),
      delta: activeBankroll
        ? `${activeBankroll.name} (${metrics.netProfit >= 0 ? '+' : ''}${formatBRL(metrics.netProfit)})`
        : 'Nenhuma banca cadastrada',
      icon: Wallet,
    },
    {
      label: 'ROI & Assertividade',
      value: `${metrics.roiPct > 0 ? '+' : ''}${metrics.roiPct.toFixed(1)}%`,
      delta: `${metrics.totalBets} entradas · ${metrics.winRatePct.toFixed(0)}% acerto`,
      icon: TrendingUp,
    },
    {
      label: 'Fonte & Banco',
      value: sourceLabel,
      delta: mysqlConnected ? 'MySQL Conectado (HostGator)' : 'Cache + LocalStorage',
      icon: Activity,
    },
  ]

  return (
    <div className="min-h-screen bg-[#F6FAF7] pb-28">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 sm:pt-10 space-y-6">
        {/* Hero Banner */}
        <div className="rounded-[24px] bg-gradient-to-br from-[#064E3B] via-[#059669] to-[#10B981] text-white p-7 sm:p-9 shadow-[0_16px_40px_rgba(5,150,105,0.2)] flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.25em] text-[#D1FAE5] mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Loadfut · Central Unificada</span>
            </div>
            <h1 className="font-diatype-condensed text-4xl sm:text-5xl font-bold uppercase leading-none">
              Dashboard Loadfut
            </h1>
            <p className="text-sm text-[#ECFDF5]/85 mt-2 max-w-xl">
              Jogos reais das 12 ligas integrados aos indicadores ao vivo da sua Gestão de Banca.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link
              to="/gestao-banca"
              className="inline-flex items-center gap-2 px-4 py-3 rounded-full bg-white/15 border border-white/25 text-white text-xs font-extrabold uppercase tracking-wider hover:bg-white/25 transition-colors"
            >
              Gestão de Banca
            </Link>
            <Link
              to="/partidas"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-white text-[#064E3B] text-xs font-extrabold uppercase tracking-wider hover:bg-[#ECFDF5] transition-colors shadow-sm"
            >
              Ver Partidas
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* 4 Unified KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {kpis.map((kpi) => {
            const Icon = kpi.icon
            return (
              <div
                key={kpi.label}
                className="rounded-2xl bg-white border border-[#DCE7E0] p-5 flex flex-col justify-between shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#52665C]">{kpi.label}</span>
                  <span className="w-8 h-8 rounded-lg bg-[#ECFDF5] text-[#059669] flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </span>
                </div>
                <div className="mt-4">
                  <div className="text-xl font-extrabold text-[#0F1F17] tabular-nums truncate">
                    {kpi.value}
                  </div>
                  <div className="text-[11px] font-medium text-[#059669] mt-1 truncate">
                    {kpi.delta}
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {/* Bottom 2-Column Unified Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left: Recent Real Bankroll Bets */}
          <div className="lg:col-span-2 rounded-2xl bg-white border border-[#DCE7E0] p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-diatype-condensed text-xl font-bold uppercase text-[#0F1F17]">
                Últimas Entradas da Banca
              </h2>
              <Link to="/gestao-banca" className="text-xs font-bold text-[#059669] hover:underline">
                Gerenciar Banca →
              </Link>
            </div>

            {recentBets.length === 0 ? (
              <div className="rounded-xl bg-[#F8FBF9] border border-[#EBF2EE] p-8 text-center space-y-3">
                <p className="text-xs text-[#52665C]">
                  Nenhuma entrada registrada ainda. Crie sua banca e registre suas apostas reais para acompanhar aqui.
                </p>
                <Link
                  to="/gestao-banca"
                  className="inline-flex items-center px-4 py-2 rounded-full bg-[#059669] text-white text-xs font-bold uppercase tracking-wider"
                >
                  Abrir Gestão de Banca
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentBets.map((bet) => {
                  const profit = getBetProfit(bet)
                  return (
                    <div
                      key={bet.id}
                      className="flex items-center justify-between p-3.5 rounded-xl bg-[#F8FBF9] border border-[#EBF2EE] text-xs"
                    >
                      <div>
                        <div className="font-bold text-[#0F1F17]">{bet.matchLabel}</div>
                        <div className="text-[11px] text-[#52665C] mt-0.5">
                          {bet.market} · Odd {bet.odd.toFixed(2)} · {formatBRL(bet.stake)}
                        </div>
                      </div>
                      <div className="text-right tabular-nums">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            bet.status === 'Green'
                              ? 'bg-[#ECFDF5] text-[#059669]'
                              : bet.status === 'Red'
                                ? 'bg-red-50 text-red-600'
                                : bet.status === 'Void'
                                  ? 'bg-slate-100 text-slate-600'
                                  : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {bet.status}
                        </span>
                        <div
                          className={`font-bold mt-1 ${
                            profit > 0
                              ? 'text-[#059669]'
                              : profit < 0
                                ? 'text-red-600'
                                : 'text-[#7A8F84]'
                          }`}
                        >
                          {profit > 0 ? '+' : ''}
                          {formatBRL(profit)}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Right: Featured Real Matches Today */}
          <div className="rounded-2xl bg-white border border-[#DCE7E0] p-5 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-diatype-condensed text-xl font-bold uppercase text-[#0F1F17]">
                  Jogos de Hoje
                </h2>
                <Link to="/partidas" className="text-xs font-bold text-[#059669] hover:underline">
                  Ver todos →
                </Link>
              </div>
              {featuredMatches.length === 0 ? (
                <p className="text-xs text-[#7A8F84] py-6 text-center">
                  Nenhum jogo encontrado para hoje.
                </p>
              ) : (
                <div className="space-y-2">
                  {featuredMatches.map((m) => (
                    <Link
                      key={m.id}
                      to={`/match/${m.id}`}
                      className="flex items-center justify-between p-3 rounded-xl bg-[#F8FBF9] hover:bg-[#ECFDF5] border border-[#EBF2EE] transition-colors text-xs"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="font-bold text-[#0F1F17] truncate">
                          {m.home.name} vs {m.away.name}
                        </div>
                        <div className="text-[10px] text-[#7A8F84] truncate">{m.leagueName}</div>
                      </div>
                      <span className="font-extrabold text-[#059669] tabular-nums shrink-0">
                        {m.status !== 'Agendado' &&
                        m.scoreHome !== null &&
                        m.scoreHome !== undefined
                          ? `${m.scoreHome} - ${m.scoreAway}`
                          : m.time}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Auditoria de Consumo da API & Economia de Cache */}
        {usageStats && (
          <div className="rounded-2xl bg-white border border-[#DCE7E0] p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-[#059669]" />
                <h2 className="font-diatype-condensed text-xl font-bold uppercase text-[#0F1F17]">
                  Auditoria de Consumo &amp; Cache (Hoje)
                </h2>
              </div>
              <span className="text-[11px] font-semibold text-[#52665C]">
                Taxa de economia em cache:{' '}
                <strong className="text-[#059669] tabular-nums">{usageStats.today.hitRate}%</strong>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="rounded-xl bg-[#F8FBF9] border border-[#EBF2EE] p-3">
                <div className="text-[10px] font-bold uppercase text-[#7A8F84]">Consultas Hoje</div>
                <div className="text-lg font-extrabold text-[#0F1F17] tabular-nums mt-0.5">
                  {usageStats.today.total}
                </div>
              </div>
              <div className="rounded-xl bg-[#F8FBF9] border border-[#EBF2EE] p-3">
                <div className="text-[10px] font-bold uppercase text-[#7A8F84]">Servidas do Cache</div>
                <div className="text-lg font-extrabold text-[#059669] tabular-nums mt-0.5">
                  {usageStats.today.cacheHits}
                </div>
              </div>
              <div className="rounded-xl bg-[#F8FBF9] border border-[#EBF2EE] p-3">
                <div className="text-[10px] font-bold uppercase text-[#7A8F84]">Chamadas API Real</div>
                <div className="text-lg font-extrabold text-[#0F1F17] tabular-nums mt-0.5">
                  {usageStats.today.upstreamCalls}
                </div>
              </div>
              <div className="rounded-xl bg-[#F8FBF9] border border-[#EBF2EE] p-3">
                <div className="text-[10px] font-bold uppercase text-[#7A8F84]">Latência Média</div>
                <div className="text-lg font-extrabold text-[#0F1F17] tabular-nums mt-0.5">
                  {usageStats.today.avgDurationMs} ms
                </div>
              </div>
            </div>

            {usageStats.topEndpoints.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {usageStats.topEndpoints.map((ep) => (
                  <span
                    key={ep.endpoint}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F6FAF7] border border-[#DCE7E0] text-[11px] text-[#0F1F17] tabular-nums"
                  >
                    <span className="font-mono font-semibold text-[#059669]">{ep.endpoint}</span>
                    <span className="text-[#52665C]">
                      {ep.total}x ({ep.cacheHits} cache / {ep.upstreamCalls} API)
                    </span>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
