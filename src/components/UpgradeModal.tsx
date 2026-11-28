import { X, Check, Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'

interface UpgradeModalProps {
  open: boolean
  onClose: () => void
}

const PLANS = [
  {
    name: 'PRO',
    price: 'R$ 59,90',
    period: '/mês',
    description: 'Acesso completo a Props, Radar, Jogos ao Vivo e Estatísticas avançadas.',
    features: [
      'Radar de Props de Valor ilimitado',
      'Estatísticas completas + Confrontos H2H',
      'Jogos ao Vivo com métricas em tempo real',
      'Gestão de Banca integrada',
    ],
    highlighted: false,
  },
  {
    name: 'PRO + Loadfut A.I',
    price: 'R$ 99,90',
    period: '/mês',
    description: 'Tudo do plano PRO mais análises preditivas e chat com Loadfut A.I.',
    features: [
      'Tudo do plano PRO incluído',
      'Chat Loadfut A.I ilimitado',
      'Importação de print com IA na Gestão de Banca',
      'Dicas exclusivas e alertas prioritários',
    ],
    highlighted: true,
  },
]

export function UpgradeModal({ open, onClose }: UpgradeModalProps) {
  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#064E3B]/35 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-white border border-[#DCE7E0] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between mb-6">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-[#059669] mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              Loadfut Assinatura
            </div>
            <h2 className="font-diatype-condensed text-3xl font-bold uppercase text-[#0F1F17]">
              Transforme dados em vantagens
            </h2>
            <p className="text-sm text-[#52665C] mt-1">
              Escolha o plano ideal para desbloquear todas as ferramentas do LOADFUT.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#52665C] hover:text-[#0F1F17] hover:bg-[#F1F5F2] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`rounded-xl p-5 flex flex-col justify-between border ${
                plan.highlighted
                  ? 'bg-[#ECFDF5]/60 border-[#059669] shadow-[0_8px_28px_rgba(5,150,105,0.12)]'
                  : 'bg-[#F8FBF9] border-[#DCE7E0]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-diatype-condensed text-xl font-bold uppercase text-[#0F1F17]">
                    {plan.name}
                  </span>
                  {plan.highlighted && (
                    <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#059669] text-white">
                      Recomendado
                    </span>
                  )}
                </div>
                <div className="flex items-baseline gap-1 mb-2">
                  <span className="text-3xl font-extrabold text-[#0F1F17] tabular-nums">
                    {plan.price}
                  </span>
                  <span className="text-xs text-[#52665C]">{plan.period}</span>
                </div>
                <p className="text-xs text-[#52665C] mb-4">{plan.description}</p>
                <ul className="space-y-2 mb-6">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2 text-xs text-[#1E3A2F]">
                      <Check className="w-3.5 h-3.5 text-[#059669] shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                to="/auth"
                onClick={onClose}
                className={`w-full py-2.5 rounded-full text-center text-xs font-extrabold uppercase tracking-wider transition-all ${
                  plan.highlighted
                    ? 'bg-[#059669] text-white hover:bg-[#047857]'
                    : 'bg-[#E6F4EC] text-[#064E3B] hover:bg-[#D1FAE5]'
                }`}
              >
                Assinar agora →
              </Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
