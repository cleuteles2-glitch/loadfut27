import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Plus,
  TrendingUp,
  Wallet,
  Target,
  Trash2,
  CheckCircle2,
  XCircle,
  MinusCircle,
  X,
  Database,
} from 'lucide-react'
import {
  calculateBankrollMetrics,
  fetchServerBankroll,
  formatBRL,
  getBetProfit,
  loadBankrollState,
  postServerBankroll,
  saveBankrollState,
  type Bankroll,
  type BankrollState,
  type BetEntry,
  type BetStatus,
} from '../services/bankrollStorage'
import { recordRadarSignal, updateRadarSignalResult } from '../services/signalHistory'

const SUBTABS = ['Dashboard', 'Bancas', 'Apostas'] as const
type SubTab = (typeof SUBTABS)[number]

export function GestaoBancaPage() {
  const [state, setState] = useState<BankrollState>(() => loadBankrollState())
  const [mysqlConnected, setMysqlConnected] = useState(false)
  const [activeTab, setActiveTab] = useState<SubTab>('Dashboard')

  const [bankrollModalOpen, setBankrollModalOpen] = useState(false)
  const [newBankrollName, setNewBankrollName] = useState('')
  const [newBankrollCapital, setNewBankrollCapital] = useState('')

  const [betModalOpen, setBetModalOpen] = useState(false)
  const [matchLabel, setMatchLabel] = useState('')
  const [market, setMarket] = useState('')
  const [odd, setOdd] = useState('1.80')
  const [stake, setStake] = useState('50')

  useEffect(() => {
    let cancelled = false
    void fetchServerBankroll().then((res) => {
      if (cancelled || !res.connected) return
      setMysqlConnected(true)
      setState((prev) => ({
        activeBankrollId:
          res.bankrolls.find((b) => b.id === prev.activeBankrollId)?.id ??
          res.bankrolls[0]?.id ??
          null,
        bankrolls: res.bankrolls,
        bets: res.bets,
      }))
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    saveBankrollState(state)
  }, [state])

  const activeBankroll = useMemo(
    () =>
      state.bankrolls.find((b) => b.id === state.activeBankrollId) ??
      state.bankrolls[0] ??
      null,
    [state]
  )

  const activeBets = useMemo(
    () =>
      activeBankroll
        ? state.bets.filter((b) => b.bankrollId === activeBankroll.id)
        : [],
    [state.bets, activeBankroll]
  )

  const metrics = useMemo(
    () => calculateBankrollMetrics(activeBankroll, state.bets),
    [activeBankroll, state.bets]
  )

  const handleCreateBankroll = async (e: FormEvent) => {
    e.preventDefault()
    const capital = Number(newBankrollCapital.replace(',', '.'))
    if (!newBankrollName.trim() || Number.isNaN(capital) || capital <= 0) return

    const created: Bankroll = {
      id: `bk-${Date.now()}`,
      name: newBankrollName.trim(),
      initialCapital: capital,
      createdAt: new Date().toISOString(),
    }

    setState((prev) => ({
      ...prev,
      activeBankrollId: created.id,
      bankrolls: [created, ...prev.bankrolls],
    }))
    setNewBankrollName('')
    setNewBankrollCapital('')
    setBankrollModalOpen(false)

    if (mysqlConnected) {
      const synced = await postServerBankroll({
        action: 'create_bankroll',
        id: created.id,
        name: created.name,
        initialCapital: created.initialCapital,
      })
      if (synced) {
        setState({
          activeBankrollId: created.id,
          bankrolls: synced.bankrolls,
          bets: synced.bets,
        })
      }
    }
  }

  const handleCreateBet = async (e: FormEvent) => {
    e.preventDefault()
    if (!activeBankroll) {
      setBetModalOpen(false)
      setBankrollModalOpen(true)
      return
    }
    const oddNum = Number(odd.replace(',', '.'))
    const stakeNum = Number(stake.replace(',', '.'))
    if (
      !matchLabel.trim() ||
      !market.trim() ||
      Number.isNaN(oddNum) ||
      Number.isNaN(stakeNum) ||
      oddNum <= 1 ||
      stakeNum <= 0
    ) {
      return
    }

    const created: BetEntry = {
      id: `bet-${Date.now()}`,
      bankrollId: activeBankroll.id,
      matchLabel: matchLabel.trim(),
      market: market.trim(),
      odd: oddNum,
      stake: stakeNum,
      status: 'Pendente',
      createdAt: new Date().toISOString(),
    }

    setState((prev) => ({
      ...prev,
      bets: [created, ...prev.bets],
    }))
    setMatchLabel('')
    setMarket('')
    setOdd('1.80')
    setStake('50')
    setBetModalOpen(false)
    setActiveTab('Apostas')

    if (mysqlConnected) {
      const synced = await postServerBankroll({
        action: 'create_bet',
        ...created,
      })
      if (synced) {
        setState((prev) => ({
          ...prev,
          bankrolls: synced.bankrolls,
          bets: synced.bets,
        }))
      }
    }
    void recordRadarSignal({
      id: created.id,
      fixtureId: '',
      matchLabel: created.matchLabel,
      leagueName: activeBankroll.name,
      market: created.market,
      selection: 'Manual',
      odd: created.odd,
      bookmaker: activeBankroll.name,
    })
  }

  const updateBetStatus = async (betId: string, status: BetStatus) => {
    setState((prev) => ({
      ...prev,
      bets: prev.bets.map((b) => (b.id === betId ? { ...b, status } : b)),
    }))
    if (mysqlConnected) {
      const synced = await postServerBankroll({
        action: 'update_bet_status',
        id: betId,
        status,
      })
      if (synced) {
        setState((prev) => ({
          ...prev,
          bankrolls: synced.bankrolls,
          bets: synced.bets,
        }))
      }
    }
    void updateRadarSignalResult(betId, status)
  }

  const deleteBet = async (betId: string) => {
    setState((prev) => ({
      ...prev,
      bets: prev.bets.filter((b) => b.id !== betId),
    }))
    if (mysqlConnected) {
      const synced = await postServerBankroll({
        action: 'delete_bet',
        id: betId,
      })
      if (synced) {
        setState((prev) => ({
          ...prev,
          bankrolls: synced.bankrolls,
          bets: synced.bets,
        }))
      }
    }
  }

  const deleteBankroll = async (bankrollId: string) => {
    setState((prev) => {
      const remaining = prev.bankrolls.filter((b) => b.id !== bankrollId)
      return {
        activeBankrollId:
          prev.activeBankrollId === bankrollId ? (remaining[0]?.id ?? null) : prev.activeBankrollId,
        bankrolls: remaining,
        bets: prev.bets.filter((b) => b.bankrollId !== bankrollId),
      }
    })
    if (mysqlConnected) {
      const synced = await postServerBankroll({
        action: 'delete_bankroll',
        id: bankrollId,
      })
      if (synced) {
        setState((prev) => ({
          activeBankrollId:
            prev.activeBankrollId === bankrollId
              ? (synced.bankrolls[0]?.id ?? null)
              : prev.activeBankrollId,
          bankrolls: synced.bankrolls,
          bets: synced.bets,
        }))
      }
    }
  }

  return (
    <div className="min-h-screen bg-[#F6FAF7] pb-28">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#DCE7E0] pb-6">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.25em] text-[#059669]">
              <Database className="w-3 h-3" />
              {mysqlConnected ? 'Gestão · MySQL Conectado' : 'Gestão · Salvo localmente'}
            </span>
            <h1 className="font-diatype-condensed text-5xl font-bold uppercase text-[#0F1F17] mt-1">
              Gestão de Banca
            </h1>
            <p className="text-sm text-[#52665C] mt-1">
              {activeBankroll
                ? `Banca ativa: ${activeBankroll.name} (Inicial: ${formatBRL(activeBankroll.initialCapital)})`
                : 'Crie sua primeira banca para registrar entradas reais'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setBankrollModalOpen(true)}
              className="px-3.5 py-2 rounded-lg bg-white border border-[#DCE7E0] text-xs font-semibold text-[#0F1F17] hover:bg-[#ECFDF5] cursor-pointer"
            >
              + Nova Banca
            </button>
            <button
              type="button"
              onClick={() => (activeBankroll ? setBetModalOpen(true) : setBankrollModalOpen(true))}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#059669] text-xs font-extrabold text-white hover:bg-[#047857] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Nova Aposta
            </button>
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="flex flex-wrap gap-2">
          {SUBTABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setActiveTab(t)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === t
                  ? 'bg-[#059669] text-white font-bold shadow-xs'
                  : 'bg-white border border-[#DCE7E0] text-[#52665C] hover:text-[#0F1F17]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* 3 Live KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-white border border-[#DCE7E0] p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#52665C]">Banca Atual</span>
              <Wallet className="w-4 h-4 text-[#059669]" />
            </div>
            <div className="text-3xl font-extrabold text-[#0F1F17] tabular-nums">
              {formatBRL(metrics.currentBalance)}
            </div>
            <div
              className={`text-xs font-semibold tabular-nums ${
                metrics.netProfit >= 0 ? 'text-[#059669]' : 'text-red-600'
              }`}
            >
              {activeBankroll
                ? `Resultado: ${metrics.netProfit >= 0 ? '+' : ''}${formatBRL(metrics.netProfit)}`
                : 'Nenhuma banca cadastrada'}
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[#DCE7E0] p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#52665C]">ROI Acumulado</span>
              <TrendingUp className="w-4 h-4 text-[#059669]" />
            </div>
            <div
              className={`text-3xl font-extrabold tabular-nums ${
                metrics.roiPct >= 0 ? 'text-[#059669]' : 'text-red-600'
              }`}
            >
              {metrics.roiPct > 0 ? '+' : ''}
              {metrics.roiPct.toFixed(1)}%
            </div>
            <div className="text-xs text-[#7A8F84] tabular-nums">
              {metrics.totalBets} entradas registradas
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[#DCE7E0] p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#52665C]">Taxa de Acerto</span>
              <Target className="w-4 h-4 text-[#059669]" />
            </div>
            <div className="text-3xl font-extrabold text-[#0F1F17] tabular-nums">
              {metrics.winRatePct.toFixed(0)}%
            </div>
            <div className="text-xs text-[#7A8F84] tabular-nums">
              {metrics.greens} Green · {metrics.reds} Red
            </div>
          </div>
        </div>

        {/* Tab Views */}
        {activeTab === 'Bancas' ? (
          <div className="rounded-2xl bg-white border border-[#DCE7E0] p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-diatype-condensed text-2xl font-bold uppercase text-[#0F1F17]">
                Minhas Bancas ({state.bankrolls.length})
              </h2>
              <button
                type="button"
                onClick={() => setBankrollModalOpen(true)}
                className="px-3.5 py-1.5 rounded-lg bg-[#059669] text-white text-xs font-bold cursor-pointer"
              >
                + Criar Banca
              </button>
            </div>

            {state.bankrolls.length === 0 ? (
              <p className="text-xs text-[#7A8F84] py-8 text-center">
                Nenhuma banca criada ainda. Clique em &quot;+ Criar Banca&quot; para começar.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {state.bankrolls.map((bk) => {
                  const isActive = bk.id === activeBankroll?.id
                  const bkMetrics = calculateBankrollMetrics(bk, state.bets)
                  return (
                    <div
                      key={bk.id}
                      className={`p-4 rounded-xl border flex items-center justify-between ${
                        isActive
                          ? 'bg-[#ECFDF5] border-[#059669]'
                          : 'bg-[#F8FBF9] border-[#EBF2EE]'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-bold text-[#0F1F17]">{bk.name}</div>
                        <div className="text-xs text-[#52665C] tabular-nums mt-0.5">
                          Inicial: {formatBRL(bk.initialCapital)} · Atual:{' '}
                          <span className="font-bold text-[#059669]">
                            {formatBRL(bkMetrics.currentBalance)}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {!isActive && (
                          <button
                            type="button"
                            onClick={() => setState((p) => ({ ...p, activeBankrollId: bk.id }))}
                            className="px-3 py-1 rounded-lg bg-white border border-[#DCE7E0] text-xs font-semibold text-[#059669] cursor-pointer"
                          >
                            Selecionar
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void deleteBankroll(bk.id)}
                          aria-label="Excluir banca"
                          className="p-1.5 rounded-lg text-[#7A8F84] hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-2xl bg-white border border-[#DCE7E0] p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-diatype-condensed text-2xl font-bold uppercase text-[#0F1F17]">
                Entradas Registradas ({activeBets.length})
              </h2>
              <button
                type="button"
                onClick={() => (activeBankroll ? setBetModalOpen(true) : setBankrollModalOpen(true))}
                className="px-3.5 py-1.5 rounded-lg bg-[#059669] text-white text-xs font-bold cursor-pointer"
              >
                + Nova Aposta
              </button>
            </div>

            {activeBets.length === 0 ? (
              <p className="text-xs text-[#7A8F84] py-8 text-center">
                {activeBankroll
                  ? 'Nenhuma aposta registrada nesta banca ainda. Clique em "+ Nova Aposta".'
                  : 'Crie uma banca primeiro para começar a registrar suas apostas.'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#DCE7E0] text-[11px] font-bold uppercase tracking-wider text-[#7A8F84]">
                      <th className="py-2.5 pr-4">Partida</th>
                      <th className="py-2.5 px-2">Mercado</th>
                      <th className="py-2.5 px-2 text-right">Odd</th>
                      <th className="py-2.5 px-2 text-right">Valor</th>
                      <th className="py-2.5 px-2 text-right">Retorno</th>
                      <th className="py-2.5 px-2">Status</th>
                      <th className="py-2.5 pl-2 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EBF2EE] tabular-nums">
                    {activeBets.map((bet) => {
                      const profit = getBetProfit(bet)
                      return (
                        <tr key={bet.id} className="hover:bg-[#F8FBF9]">
                          <td className="py-3 pr-4 font-bold text-[#0F1F17]">{bet.matchLabel}</td>
                          <td className="py-3 px-2 text-[#52665C]">{bet.market}</td>
                          <td className="py-3 px-2 text-right font-semibold">{bet.odd.toFixed(2)}</td>
                          <td className="py-3 px-2 text-right">{formatBRL(bet.stake)}</td>
                          <td
                            className={`py-3 px-2 text-right font-bold ${
                              profit > 0
                                ? 'text-[#059669]'
                                : profit < 0
                                  ? 'text-red-600'
                                  : 'text-[#7A8F84]'
                            }`}
                          >
                            {profit > 0 ? '+' : ''}
                            {formatBRL(profit)}
                          </td>
                          <td className="py-3 px-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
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
                          </td>
                          <td className="py-3 pl-2">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => void updateBetStatus(bet.id, 'Green')}
                                title="Marcar Green"
                                className="p-1 rounded hover:bg-[#ECFDF5] text-[#059669] cursor-pointer"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void updateBetStatus(bet.id, 'Red')}
                                title="Marcar Red"
                                className="p-1 rounded hover:bg-red-50 text-red-600 cursor-pointer"
                              >
                                <XCircle className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void updateBetStatus(bet.id, 'Void')}
                                title="Marcar Void"
                                className="p-1 rounded hover:bg-slate-100 text-slate-500 cursor-pointer"
                              >
                                <MinusCircle className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void deleteBet(bet.id)}
                                title="Excluir aposta"
                                className="p-1 rounded hover:bg-red-50 text-[#7A8F84] hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal Nova Banca */}
      {bankrollModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#064E3B]/35 backdrop-blur-sm"
          onClick={() => setBankrollModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-[#DCE7E0] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-diatype-condensed text-2xl font-bold uppercase text-[#0F1F17]">
                Criar Nova Banca
              </h2>
              <button
                type="button"
                onClick={() => setBankrollModalOpen(false)}
                className="p-1 text-[#7A8F84] hover:text-[#0F1F17] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreateBankroll(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#1E3A2F] mb-1">
                  Nome da Banca
                </label>
                <input
                  type="text"
                  required
                  value={newBankrollName}
                  onChange={(e) => setNewBankrollName(e.target.value)}
                  placeholder="Ex: Banca Principal"
                  className="w-full h-10 px-3 rounded-lg bg-[#F8FBF9] border border-[#DCE7E0] text-sm text-[#0F1F17] focus:outline-none focus:border-[#059669]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E3A2F] mb-1">
                  Valor Inicial (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  value={newBankrollCapital}
                  onChange={(e) => setNewBankrollCapital(e.target.value)}
                  placeholder="Ex: 1000"
                  className="w-full h-10 px-3 rounded-lg bg-[#F8FBF9] border border-[#DCE7E0] text-sm text-[#0F1F17] focus:outline-none focus:border-[#059669]"
                />
              </div>

              <button
                type="submit"
                className="w-full h-10 rounded-full bg-[#059669] text-white text-xs font-extrabold uppercase tracking-wider hover:bg-[#047857] cursor-pointer"
              >
                Salvar Banca
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Nova Aposta */}
      {betModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#064E3B]/35 backdrop-blur-sm"
          onClick={() => setBetModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-[#DCE7E0] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-diatype-condensed text-2xl font-bold uppercase text-[#0F1F17]">
                Registrar Nova Aposta
              </h2>
              <button
                type="button"
                onClick={() => setBetModalOpen(false)}
                className="p-1 text-[#7A8F84] hover:text-[#0F1F17] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreateBet(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#1E3A2F] mb-1">
                  Partida / Evento
                </label>
                <input
                  type="text"
                  required
                  value={matchLabel}
                  onChange={(e) => setMatchLabel(e.target.value)}
                  placeholder="Ex: Beşiktaş vs Hapoel Beer Sheva"
                  className="w-full h-10 px-3 rounded-lg bg-[#F8FBF9] border border-[#DCE7E0] text-sm text-[#0F1F17] focus:outline-none focus:border-[#059669]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1E3A2F] mb-1">
                  Mercado / Seleção
                </label>
                <input
                  type="text"
                  required
                  value={market}
                  onChange={(e) => setMarket(e.target.value)}
                  placeholder="Ex: Vitória Beşiktaş"
                  className="w-full h-10 px-3 rounded-lg bg-[#F8FBF9] border border-[#DCE7E0] text-sm text-[#0F1F17] focus:outline-none focus:border-[#059669]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#1E3A2F] mb-1">
                    Odd
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1.01"
                    required
                    value={odd}
                    onChange={(e) => setOdd(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-[#F8FBF9] border border-[#DCE7E0] text-sm text-[#0F1F17] focus:outline-none focus:border-[#059669]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#1E3A2F] mb-1">
                    Valor (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={stake}
                    onChange={(e) => setStake(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-[#F8FBF9] border border-[#DCE7E0] text-sm text-[#0F1F17] focus:outline-none focus:border-[#059669]"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full h-10 rounded-full bg-[#059669] text-white text-xs font-extrabold uppercase tracking-wider hover:bg-[#047857] cursor-pointer"
              >
                Registrar Aposta
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
