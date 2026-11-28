import { useState, type ReactNode } from 'react'
import { Lock } from 'lucide-react'
import { UpgradeModal } from './UpgradeModal'

interface PaywallOverlayProps {
  children: ReactNode
  title?: string
  description?: string
  ctaLabel?: string
}

export function PaywallOverlay({
  children,
  title = 'Página exclusiva para assinantes',
  description = 'Este recurso faz parte dos planos pagos do Loadfut. Assine para ter acesso completo.',
  ctaLabel = 'Assinar agora →',
}: PaywallOverlayProps) {
  const [modalOpen, setModalOpen] = useState(false)

  return (
    <div className="relative min-h-[calc(100vh-4rem)] w-full">
      {/* Blurred underlying content */}
      <div className="vstats-fm-pagelock-backdrop">{children}</div>

      {/* Centered frosted paywall card */}
      <div className="fixed inset-0 z-30 flex items-center justify-center p-4 pointer-events-none">
        <div className="vstats-fm-pagelock w-full max-w-[420px] p-7 text-center pointer-events-auto">
          <div className="mx-auto mb-4 w-12 h-12 rounded-xl bg-[#ECFDF5] border border-[#10B981]/35 flex items-center justify-center text-[#059669] shadow-[0_4px_16px_rgba(5,150,105,0.12)]">
            <Lock className="w-5 h-5" />
          </div>
          <h2 className="font-diatype-condensed text-2xl font-bold uppercase text-[#0F1F17] tracking-tight">
            {title}
          </h2>
          <p className="text-sm text-[#52665C] mt-2 leading-relaxed">{description}</p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="mt-6 w-full h-11 rounded-full bg-[#059669] text-white text-xs font-extrabold uppercase tracking-wider hover:bg-[#047857] transition-all shadow-[0_8px_20px_rgba(5,150,105,0.25)] cursor-pointer"
          >
            {ctaLabel}
          </button>
        </div>
      </div>

      <UpgradeModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  )
}
