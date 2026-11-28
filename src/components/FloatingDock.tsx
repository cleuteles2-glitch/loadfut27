import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  Trophy,
  Radar,
  Radio,
  Wallet,
  MessageSquareText,
  Plus,
  User,
} from 'lucide-react'
import { LoadfutLogo } from './LoadfutLogo'
import {
  AUTH_CHANGED_EVENT,
  fetchAuthSession,
  getStoredAuthUser,
  type AuthUser,
} from '../services/authService'

const DOCK_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/partidas', label: 'Partidas', icon: Trophy },
  { to: '/radar', label: 'Radar', icon: Radar },
  { to: '/live', label: 'Live', icon: Radio },
  { to: '/gestao-banca', label: 'Gestão de Banca', icon: Wallet },
  { to: '/loadfut-ai', label: 'Chat', icon: MessageSquareText },
]

export function FloatingDock() {
  const { pathname } = useLocation()
  const [expanded, setExpanded] = useState(false)
  const [user, setUser] = useState<AuthUser | null>(() => getStoredAuthUser())

  useEffect(() => {
    void fetchAuthSession().then((res) => setUser(res.user))
    const onAuthChange = (ev: Event) => {
      const detail = (ev as CustomEvent<AuthUser | null>).detail
      setUser(detail ?? null)
    }
    window.addEventListener(AUTH_CHANGED_EVENT, onAuthChange)
    return () => window.removeEventListener(AUTH_CHANGED_EVENT, onAuthChange)
  }, [pathname])

  const firstName = user?.name.split(' ')[0] || ''
  const initials = user
    ? user.name
        .split(' ')
        .map((p) => p[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : ''

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 px-2 w-max max-w-[95vw]">
      <nav
        aria-label="Navegação principal"
        className={`kling-dock flex items-center justify-center ${
          expanded
            ? 'is-expanded flex-wrap sm:flex-nowrap gap-1.5 sm:gap-2 px-3 py-2.5 sm:py-0 sm:px-4'
            : 'gap-0.5 sm:gap-2 px-2.5 sm:px-3.5'
        }`}
      >
        {/* Brand Logo */}
        <Link
          to="/partidas"
          className="flex flex-col items-center justify-center px-1 sm:px-1.5 py-1 rounded-full hover:bg-[#059669]/10 transition-colors shrink-0"
          title="Loadfut · Partidas"
        >
          <LoadfutLogo size="sm" />
          {expanded && (
            <span className="text-[9px] font-bold uppercase tracking-wider text-[#0F1F17]/80 mt-0.5">
              Loadfut
            </span>
          )}
        </Link>

        <div className="w-px h-6 bg-[#0F1F17]/10 mx-0.5 shrink-0 hidden sm:block" />

        {/* Profile Ring */}
        <Link
          to="/auth"
          className="flex flex-col items-center justify-center px-1 sm:px-1.5 py-1 rounded-full group shrink-0"
          title={user ? `Conta: ${user.name}` : 'Entrar'}
        >
          <span
            className="w-7 h-7 rounded-full flex items-center justify-center bg-[#ECFDF5] text-[#059669] text-[10px] font-extrabold transition-transform group-hover:scale-105"
            style={{ boxShadow: '0 0 0 2px #059669' }}
          >
            {user ? initials : <User className="w-3.5 h-3.5" />}
          </span>
          {expanded && (
            <span className="text-[9px] font-bold uppercase tracking-wider text-[#059669] mt-1">
              {user ? firstName : 'ENTRAR'}
            </span>
          )}
        </Link>

        {/* Main Navigation Icons */}
        {DOCK_ITEMS.map((item) => {
          const Icon = item.icon
          const isActive =
            pathname === item.to ||
            (item.to === '/partidas' && pathname.startsWith('/match/'))

          return (
            <Link
              key={item.to}
              to={item.to}
              className={`relative flex flex-col items-center justify-center px-1.5 sm:px-2 py-1.5 rounded-full transition-colors shrink-0 ${
                isActive
                  ? 'text-[#059669] bg-[#059669]/10'
                  : 'text-[#52665C] hover:text-[#0F1F17] hover:bg-[#059669]/5'
              }`}
              title={item.label}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-[#059669]' : ''}`} />
              {expanded ? (
                <span
                  className={`text-[9px] font-bold uppercase tracking-wider mt-1 whitespace-nowrap ${
                    isActive ? 'text-[#059669]' : 'text-[#52665C]'
                  }`}
                >
                  {item.label}
                </span>
              ) : (
                isActive && (
                  <span className="w-1 h-1 rounded-full bg-[#059669] mt-0.5 shadow-[0_0_6px_rgba(5,150,105,0.5)]" />
                )
              )}
            </Link>
          )
        })}

        {/* Mais (+) toggle */}
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-label="Mais páginas"
          aria-expanded={expanded}
          className={`flex flex-col items-center justify-center px-1.5 sm:px-2 py-1.5 rounded-full transition-colors cursor-pointer shrink-0 ${
            expanded
              ? 'text-[#059669] bg-[#059669]/10'
              : 'text-[#52665C] hover:text-[#0F1F17] hover:bg-[#059669]/5'
          }`}
        >
          <Plus className={`w-4 h-4 transition-transform duration-200 ${expanded ? 'rotate-45' : ''}`} />
          {expanded && (
            <span className="text-[9px] font-bold uppercase tracking-wider text-[#52665C] mt-1">
              Menos
            </span>
          )}
        </button>

        <div className="w-px h-6 bg-[#0F1F17]/10 mx-0.5 shrink-0 hidden sm:block" />

        {/* ENTRAR / CONTA CTA Pill */}
        <Link
          to="/auth"
          className="hidden sm:inline-flex items-center justify-center px-3.5 h-8 rounded-full bg-[#059669] text-white text-[11px] font-extrabold uppercase tracking-wider hover:bg-[#047857] transition-all shadow-[0_4px_14px_rgba(5,150,105,0.3)] whitespace-nowrap shrink-0"
        >
          {user ? firstName : 'ENTRAR'}
        </Link>
      </nav>
    </div>
  )
}
