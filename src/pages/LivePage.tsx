import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Radio, ArrowRight, RefreshCw } from 'lucide-react'
import { getLiveFixtures, isAutoRefreshAllowed } from '../services/apiFootball'
import type { MatchItem } from '../data/mockMatches'
import { TeamCrest } from '../components/TeamCrest'

export function LivePage() {
  const [matches, setMatches] = useState<MatchItem[]>([])
  const [loading, setLoading] = useState(true)
  const [source, setSource] = useState<'api' | 'cache' | 'unconfigured'>('api')

  const loadLive = useCallback(async (forceRefresh = false) => {
    setLoading(true)
    const res = await getLiveFixtures(forceRefresh)
    setMatches(res.data)
    setSource(res.source)
    setLoading(false)
  }, [])

  useEffect(() => {
    let cancelled = false
    void getLiveFixtures(false).then((res) => {
      if (cancelled) return
      setMatches(res.data)
      setSource(res.source)
      setLoading(false)
    })
    const intervalId = window.setInterval(() => {
      if (isAutoRefreshAllowed()) {
        void loadLive(true)
      }
    }, 15 * 60 * 1000)
    return () => {
      cancelled = true
      window.clearInterval(intervalId)
    }
  }, [loadLive])

  return (
    <div className="min-h-screen bg-[#F6FAF7] pb-28">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-10 space-y-6">
        <div className="border-b border-[#DCE7E0] pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="font-diatype-condensed text-5xl font-bold uppercase text-[#0F1F17]">
                Jogos ao Vivo
              </h1>
              <span className="w-3 h-3 rounded-full bg-red-500 animate-pulse" />
            </div>
            <p className="text-sm text-[#52665C] mt-1.5">
              Acompanhe os jogos acontecendo agora em tempo real
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#ECFDF5] border border-[#10B981]/30 text-xs font-bold text-[#059669]">
              <Radio className="w-3.5 h-3.5" />
              {source === 'unconfigured' ? 'API não configurada' : 'Ao Vivo · API-Football'}
            </span>
            <button
              type="button"
              onClick={() => void loadLive(true)}
              className="p-2 rounded-full bg-white border border-[#DCE7E0] text-[#059669] hover:bg-[#ECFDF5] cursor-pointer"
              title="Atualizar jogos ao vivo"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {matches.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#DCE7E0] p-14 text-center shadow-xs space-y-4">
            <p className="text-sm font-medium text-[#52665C]">
              Nenhum jogo ao vivo no momento
            </p>
            <Link
              to="/partidas"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#059669] text-white text-xs font-extrabold uppercase tracking-wider hover:bg-[#047857] transition-colors"
            >
              Ver Agenda de Hoje
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
          <div className="space-y-2.5">
            {matches.map((match) => (
              <Link
                key={match.id}
                to={`/match/${match.id}`}
                className="flex items-center justify-between px-5 py-4 rounded-xl bg-white border border-[#DCE7E0] hover:border-[#059669]/60 transition-all shadow-xs"
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <TeamCrest
                    name={match.home.name}
                    short={match.home.short}
                    color={match.home.color}
                    logoUrl={match.home.logoUrl}
                  />
                  <span className="text-sm font-bold text-[#0F1F17] truncate">
                    {match.home.name}
                  </span>
                </div>

                <div className="px-4 text-center shrink-0">
                  <div className="text-xl font-extrabold text-[#059669] tabular-nums">
                    {match.scoreHome ?? 0} - {match.scoreAway ?? 0}
                  </div>
                  <div className="text-[10px] font-bold text-red-600 tabular-nums">
                    {match.elapsed ? `${match.elapsed}'` : 'AO VIVO'}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 flex-1 min-w-0">
                  <span className="text-sm font-bold text-[#0F1F17] truncate text-right">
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
        )}
      </div>
    </div>
  )
}
