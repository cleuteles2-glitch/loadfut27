import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Plus, Sparkles, Send, Radio, RefreshCw, AlertCircle } from 'lucide-react'
import {
  askLoadfutGemini,
  buildLoadfutAIContext,
  type InLiveAlert,
  type InLiveCategory,
  type LoadfutAIContext,
} from '../services/aiService'

const PROMPT_CHIPS = [
  'Analise os melhores jogos Pré-Live de amanhã (12 ligas) para Gols e Favoritos',
  'Analise os jogos ao vivo de hoje para Gols (Over 1.5 FT / HT)',
  'Quais oportunidades de Escanteios In-Live temos agora?',
  'Analise minha performance por mercado com base nos meus sinais e banca reais',
]

interface ChatMessage {
  role: 'user' | 'assistant'
  text: string
  isError?: boolean
}

function renderInlineBold(line: string): ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={i} className="font-bold text-[#0F1F17]">
          {part.slice(2, -2)}
        </strong>
      )
    }
    return <span key={i}>{part}</span>
  })
}

function FormattedReply({ text }: { text: string }) {
  const lines = text.split('\n')
  return (
    <div className="space-y-1.5">
      {lines.map((rawLine, idx) => {
        const trimmed = rawLine.trim()
        if (!trimmed) return <div key={idx} className="h-1" />
        if (trimmed.startsWith('* ') || trimmed.startsWith('- ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="text-[#059669] font-bold mt-0.5">•</span>
              <span className="flex-1">{renderInlineBold(trimmed.slice(2))}</span>
            </div>
          )
        }
        if (trimmed.startsWith('### ')) {
          return (
            <div key={idx} className="font-bold text-[#064E3B] text-sm pt-1">
              {renderInlineBold(trimmed.slice(4))}
            </div>
          )
        }
        return <p key={idx}>{renderInlineBold(trimmed)}</p>
      })}
    </div>
  )
}

export function VStatsAIPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [scanning, setScanning] = useState(true)
  const [alerts, setAlerts] = useState<InLiveAlert[]>([])
  const [contextData, setContextData] = useState<LoadfutAIContext | null>(null)
  const [activeModel, setActiveModel] = useState<string>('Gemini Flash')
  const [categoryFilter, setCategoryFilter] = useState<'Todos' | InLiveCategory>('Todos')

  const refreshScanner = useCallback(async () => {
    setScanning(true)
    const res = await buildLoadfutAIContext()
    setAlerts(res.alerts)
    setContextData(res.context)
    setScanning(false)
  }, [])

  useEffect(() => {
    let cancelled = false
    void buildLoadfutAIContext().then((res) => {
      if (cancelled) return
      setAlerts(res.alerts)
      setContextData(res.context)
      setScanning(false)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const filteredAlerts = useMemo(() => {
    if (categoryFilter === 'Todos') return alerts
    return alerts.filter((a) => a.category === categoryFilter)
  }, [alerts, categoryFilter])

  const sendPrompt = async (text: string) => {
    const trimmed = text.trim()
    if (!trimmed || sending) return

    setMessages((prev) => [...prev, { role: 'user', text: trimmed }])
    setInput('')
    setSending(true)

    const ctx = contextData ?? (await buildLoadfutAIContext()).context
    const res = await askLoadfutGemini(trimmed, ctx)
    setSending(false)

    if (res.model) {
      setActiveModel(res.model)
    }

    if (!res.ok || !res.reply) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.error || 'Não foi possível obter resposta do Gemini.',
          isError: true,
        },
      ])
      return
    }

    setMessages((prev) => [...prev, { role: 'assistant', text: res.reply! }])
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    void sendPrompt(input)
  }

  return (
    <div className="min-h-screen bg-[#F6FAF7] pb-28">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6 min-h-[75vh]">
        {/* Sidebar: Nova Conversa + Scanner In-Live (Gols & Escanteios) */}
        <aside className="rounded-2xl bg-white border border-[#DCE7E0] p-4 flex flex-col justify-between gap-4 shadow-xs">
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setMessages([])}
              className="w-full h-10 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Nova Conversa
            </button>

            {/* Scanner In-Live */}
            <div className="rounded-xl bg-[#F8FBF9] border border-[#DCE7E0] p-3 space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0F1F17]">
                  <Radio className="w-3.5 h-3.5 text-red-500" />
                  Filtro In-Live
                </span>
                <button
                  type="button"
                  onClick={() => void refreshScanner()}
                  title="Escanear jogos ao vivo"
                  className="p-1 rounded hover:bg-[#ECFDF5] text-[#059669] cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
                </button>
              </div>

              <div className="flex gap-1">
                {(['Todos', 'Gols', 'Escanteios'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`flex-1 py-1 rounded-md text-[10px] font-bold cursor-pointer ${
                      categoryFilter === cat
                        ? 'bg-[#059669] text-white'
                        : 'bg-white border border-[#DCE7E0] text-[#52665C]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {scanning ? (
                <p className="text-[11px] text-[#7A8F84] text-center py-4">
                  Escaneando jogos e estatísticas ao vivo...
                </p>
              ) : filteredAlerts.length === 0 ? (
                <p className="text-[11px] text-[#7A8F84] text-center py-4">
                  Nenhum gatilho In-Live ativo nas 12 ligas neste momento.
                </p>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {filteredAlerts.map((al) => (
                    <div
                      key={al.id}
                      className="p-2.5 rounded-lg bg-white border border-[#EBF2EE] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="px-1.5 py-0.5 rounded bg-[#ECFDF5] text-[#059669] text-[9px] font-extrabold uppercase">
                          {al.category}
                        </span>
                        <span className="text-[10px] font-bold text-red-600 tabular-nums">
                          {al.match.elapsed ?? 0}&apos;
                        </span>
                      </div>
                      <div className="text-[11px] font-bold text-[#0F1F17] leading-tight">
                        {al.match.home.name} {al.match.scoreHome ?? 0} - {al.match.scoreAway ?? 0}{' '}
                        {al.match.away.name}
                      </div>
                      <div className="text-[10px] text-[#52665C]">{al.trigger}</div>
                      {al.metrics && (
                        <div className="flex flex-wrap gap-1 pt-0.5 text-[9px] font-semibold text-[#064E3B] tabular-nums">
                          <span className="px-1.5 py-0.5 rounded bg-[#F6FAF7] border border-[#DCE7E0]">
                            No Gol: {al.metrics.shotsOnGoalHome}-{al.metrics.shotsOnGoalAway}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-[#F6FAF7] border border-[#DCE7E0]">
                            Cantos: {al.metrics.cornersHome}-{al.metrics.cornersAway}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-[#F6FAF7] border border-[#DCE7E0]">
                            Posse: {al.metrics.possessionHome}
                          </span>
                        </div>
                      )}
                      <button
                        type="button"
                        disabled={sending}
                        onClick={() =>
                          void sendPrompt(
                            `Analise esta oportunidade In-Live (${al.category}): ${al.match.home.name} vs ${al.match.away.name} (${al.match.leagueName}), placar ${al.match.scoreHome ?? 0}-${al.match.scoreAway ?? 0} aos ${al.match.elapsed ?? 0} min. Gatilho: ${al.trigger}. Mercado sugerido: ${al.suggestedMarket}.`
                          )
                        }
                        className="w-full py-1 rounded bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#059669] text-[10px] font-extrabold uppercase cursor-pointer"
                      >
                        Analisar com Gemini →
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl bg-[#ECFDF5] border border-[#10B981]/30 p-3 text-center">
            <div className="text-[11px] font-bold text-[#064E3B]">
              {activeModel} Conectado
            </div>
            <div className="text-[10px] text-[#059669] mt-0.5 tabular-nums">
              {contextData
                ? `${contextData.todayMatchesCount} hoje · ${contextData.tomorrowMatchesCount} amanhã · ${contextData.liveMatchesCount} ao vivo`
                : 'Carregando contexto real...'}
            </div>
            {contextData && (
              <div className="text-[10px] text-[#52665C] mt-0.5 tabular-nums">
                {contextData.signalHistory.total} sinais · {contextData.bankroll.totalBets} entradas na banca
              </div>
            )}
          </div>
        </aside>

        {/* Main Chat */}
        <main className="rounded-2xl bg-white border border-[#DCE7E0] p-6 sm:p-8 flex flex-col justify-between shadow-xs">
          {messages.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-6">
              <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-[#059669] mb-3">
                <Sparkles className="w-3.5 h-3.5" />
                Loadfut A.I · Gemini + Filtro In-Live
              </div>
              <h1 className="font-diatype-condensed text-4xl font-bold uppercase text-[#0F1F17]">
                Bem-vindo ao Loadfut A.I
              </h1>
              <p className="text-sm text-[#52665C] mt-2 max-w-md">
                Análises táticas em tempo real nos mercados de Gols (HT / Over 1.5 FT) e Escanteios usando exclusivamente dados reais do projeto.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-8 w-full max-w-xl">
                {PROMPT_CHIPS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={sending}
                    onClick={() => void sendPrompt(prompt)}
                    className="p-3.5 rounded-xl bg-[#F6FAF7] hover:bg-[#ECFDF5] border border-[#DCE7E0] hover:border-[#059669]/40 text-xs text-[#1E3A2F] text-left transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex-1 space-y-3 overflow-y-auto max-h-[58vh] pr-1 mb-4">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`p-3.5 rounded-xl text-xs leading-relaxed max-w-[88%] ${
                    m.role === 'user'
                      ? 'ml-auto bg-[#059669] text-white font-medium'
                      : m.isError
                        ? 'bg-red-50 border border-red-200 text-red-700 flex items-start gap-2'
                        : 'bg-[#F6FAF7] border border-[#DCE7E0] text-[#0F1F17]'
                  }`}
                >
                  {m.isError ? (
                    <>
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{m.text}</span>
                    </>
                  ) : m.role === 'assistant' ? (
                    <FormattedReply text={m.text} />
                  ) : (
                    <span>{m.text}</span>
                  )}
                </div>
              ))}
              {sending && (
                <div className="p-3.5 rounded-xl bg-[#ECFDF5] border border-[#10B981]/30 text-xs text-[#059669] font-semibold max-w-[70%]">
                  Analisando dados reais com Gemini...
                </div>
              )}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 pt-3 border-t border-[#EBF2EE]"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={sending}
              placeholder="Pergunte sobre jogos ao vivo, Over 1.5 FT, escanteios ou sua banca..."
              className="flex-1 h-10 px-4 rounded-full bg-[#F6FAF7] border border-[#DCE7E0] text-xs text-[#0F1F17] placeholder:text-[#7A8F84] focus:outline-none focus:border-[#059669]"
            />
            <button
              type="submit"
              disabled={sending}
              aria-label="Enviar mensagem"
              className="w-10 h-10 rounded-full bg-[#059669] hover:bg-[#047857] disabled:opacity-50 text-white flex items-center justify-center cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </main>
      </div>
    </div>
  )
}
