import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, AlertCircle, LogOut, Wallet } from 'lucide-react'
import { LoadfutLogo } from '../components/LoadfutLogo'
import {
  fetchAuthSession,
  loginUser,
  logoutUser,
  registerUser,
  type AuthUser,
} from '../services/authService'

export function AuthPage() {
  const navigate = useNavigate()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    void fetchAuthSession().then((res) => {
      setCurrentUser(res.user)
    })
  }, [])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setSubmittedMsg(null)

    if (mode === 'register') {
      if (password !== confirmPassword) {
        setErrorMsg('As senhas não conferem.')
        return
      }
      if (password.length < 6) {
        setErrorMsg('A senha deve ter no mínimo 6 caracteres.')
        return
      }
    }

    setSubmitting(true)
    const res =
      mode === 'login'
        ? await loginUser(email, password)
        : await registerUser(name, email, password)
    setSubmitting(false)

    if (!res.ok || !res.user) {
      setErrorMsg(res.error || 'Não foi possível autenticar.')
      return
    }

    setCurrentUser(res.user)
    setSubmittedMsg(
      mode === 'login'
        ? `Bem-vindo de volta, ${res.user.name}!`
        : `Conta criada com sucesso! Bem-vindo, ${res.user.name}!`
    )
    setTimeout(() => {
      navigate('/gestao-banca')
    }, 900)
  }

  const handleLogout = async () => {
    await logoutUser()
    setCurrentUser(null)
    setSubmittedMsg('Sessão encerrada.')
  }

  return (
    <div className="min-h-screen bg-[#F6FAF7] flex flex-col justify-between pb-24">
      {/* Top Textured Geometric Green & White Loadfut Banner */}
      <div className="relative h-48 sm:h-56 w-full overflow-hidden border-b border-[#059669]/20">
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 25% 25%, rgba(16,185,129,0.55) 0%, transparent 45%), radial-gradient(circle at 75% 65%, rgba(52,211,153,0.4) 0%, transparent 50%), linear-gradient(135deg, #064E3B 0%, #059669 55%, #047857 100%)',
          }}
        />
        <svg
          className="absolute inset-0 w-full h-full opacity-20"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            <pattern id="loadfut-grid-green" width="48" height="48" patternUnits="userSpaceOnUse">
              <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#FFFFFF" strokeWidth="0.7" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#loadfut-grid-green)" />
        </svg>

        <div className="relative z-10 max-w-5xl mx-auto px-4 pt-5 flex items-center justify-between">
          <Link
            to="/partidas"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-xs font-semibold text-white hover:bg-white/25 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar
          </Link>
          <LoadfutLogo size="md" withText inverted />
        </div>
      </div>

      {/* Auth Card */}
      <div className="px-4 -mt-12 relative z-20 flex-1 flex items-start justify-center">
        <div className="w-full max-w-md rounded-2xl bg-white border border-[#DCE7E0] p-6 sm:p-8 shadow-[0_20px_50px_rgba(6,78,59,0.12)]">
          <div className="flex flex-col items-center text-center mb-6">
            <LoadfutLogo size="lg" />
            <h1 className="font-diatype-condensed text-3xl font-bold uppercase text-[#0F1F17] mt-3">
              {currentUser ? 'Sua Conta Loadfut' : 'Acesse sua conta'}
            </h1>
            <p className="text-xs text-[#52665C] mt-1">
              Sua central Loadfut de inteligência e gestão esportiva
            </p>
          </div>

          {currentUser ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#ECFDF5] border border-[#10B981]/30 text-center">
                <div className="text-xs font-bold uppercase text-[#059669]">Sessão Ativa</div>
                <div className="text-base font-extrabold text-[#0F1F17] mt-1">
                  {currentUser.name}
                </div>
                <div className="text-xs text-[#52665C]">{currentUser.email}</div>
              </div>

              <Link
                to="/gestao-banca"
                className="w-full h-11 rounded-full bg-[#059669] text-white text-xs font-extrabold uppercase tracking-wider hover:bg-[#047857] transition-all flex items-center justify-center gap-2"
              >
                <Wallet className="w-4 h-4" />
                Ir para Minha Gestão de Banca
              </Link>

              <button
                type="button"
                onClick={() => void handleLogout()}
                className="w-full h-10 rounded-full bg-[#F6FAF7] border border-[#DCE7E0] text-[#52665C] hover:text-red-600 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Sair da Conta
              </button>
            </div>
          ) : (
            <>
              {/* Pill Tab Switcher */}
              <div className="grid grid-cols-2 p-1 rounded-full bg-[#F1F7F3] border border-[#DCE7E0] mb-6">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login')
                    setSubmittedMsg(null)
                    setErrorMsg(null)
                  }}
                  className={`h-9 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    mode === 'login'
                      ? 'bg-[#059669] text-white font-extrabold shadow-sm'
                      : 'text-[#52665C] hover:text-[#0F1F17]'
                  }`}
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register')
                    setSubmittedMsg(null)
                    setErrorMsg(null)
                  }}
                  className={`h-9 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    mode === 'register'
                      ? 'bg-[#059669] text-white font-extrabold shadow-sm'
                      : 'text-[#52665C] hover:text-[#0F1F17]'
                  }`}
                >
                  Criar Conta
                </button>
              </div>

              {errorMsg && (
                <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {submittedMsg && (
                <div className="mb-4 p-3 rounded-xl bg-[#ECFDF5] border border-[#10B981]/40 text-[#047857] text-xs font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{submittedMsg}</span>
                </div>
              )}

              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
                {mode === 'register' && (
                  <div>
                    <label className="block text-xs font-semibold text-[#1E3A2F] mb-1.5">
                      Nome Completo
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Seu nome completo"
                      className="w-full h-10 px-3.5 rounded-[8px] bg-[#F8FBF9] border border-[#DCE7E0] text-sm text-[#0F1F17] placeholder:text-[#8CA095] focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#1E3A2F] mb-1.5">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="seu@email.com"
                    className="w-full h-10 px-3.5 rounded-[8px] bg-[#F8FBF9] border border-[#DCE7E0] text-sm text-[#0F1F17] placeholder:text-[#8CA095] focus:outline-none focus:border-[#059669]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1E3A2F] mb-1.5">
                    Senha
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-10 px-3.5 rounded-[8px] bg-[#F8FBF9] border border-[#DCE7E0] text-sm text-[#0F1F17] placeholder:text-[#8CA095] focus:outline-none focus:border-[#059669]"
                  />
                </div>

                {mode === 'register' && (
                  <div>
                    <label className="block text-xs font-semibold text-[#1E3A2F] mb-1.5">
                      Confirmar Senha
                    </label>
                    <input
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full h-10 px-3.5 rounded-[8px] bg-[#F8FBF9] border border-[#DCE7E0] text-sm text-[#0F1F17] placeholder:text-[#8CA095] focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-11 rounded-full bg-[#059669] text-white text-xs font-extrabold uppercase tracking-wider hover:bg-[#047857] disabled:opacity-60 transition-all shadow-[0_8px_20px_rgba(5,150,105,0.25)] cursor-pointer"
                >
                  {submitting
                    ? 'Processando...'
                    : mode === 'login'
                      ? 'Entrar'
                      : 'Criar Conta'}
                </button>
              </form>
            </>
          )}

          <div className="mt-6 pt-5 border-t border-[#EBF2EE] text-center space-y-2">
            <p className="text-[11px] text-[#52665C]">
              Ao criar uma conta, suas bancas e apostas ficam salvas de forma privada no servidor
            </p>
            <div className="flex items-center justify-center gap-3 text-[11px]">
              <Link to="/privacidade.html" className="text-[#52665C] hover:text-[#059669] underline">
                Política de Privacidade
              </Link>
              <span className="text-[#DCE7E0]">·</span>
              <span className="font-bold text-[#7A8F84] tracking-wider">LOADFUT V.1</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
