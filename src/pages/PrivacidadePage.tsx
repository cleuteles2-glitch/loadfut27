import { Link } from 'react-router-dom'
import { ArrowLeft, ShieldCheck } from 'lucide-react'
import { LoadfutLogo } from '../components/LoadfutLogo'

export function PrivacidadePage() {
  return (
    <div className="min-h-screen bg-[#F6FAF7] pb-28">
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-xl border-b border-[#DCE7E0]">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link
            to="/auth"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F6FAF7] border border-[#DCE7E0] hover:bg-[#ECFDF5] text-xs font-semibold text-[#0F1F17] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#059669]" />
            <span>Voltar</span>
          </Link>
          <LoadfutLogo size="sm" withText />
          <div className="w-16" />
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-10">
        <div className="rounded-2xl bg-white border border-[#DCE7E0] p-6 sm:p-8 shadow-xs space-y-5">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#059669]">
            <ShieldCheck className="w-4 h-4" />
            <span>Transparência & Privacidade</span>
          </div>

          <h1 className="font-diatype-condensed text-4xl font-bold uppercase text-[#0F1F17]">
            Política de Privacidade · Loadfut
          </h1>

          <p className="text-sm text-[#52665C] leading-relaxed">
            O Loadfut respeita a sua privacidade. Nesta fase inicial de acesso aberto, você pode navegar pelas partidas, estatísticas, radar, jogos ao vivo e ferramentas de análise sem necessidade de cadastro ou envio de dados pessoais.
          </p>

          <div className="space-y-3 text-xs text-[#1E3A2F] leading-relaxed">
            <h2 className="text-sm font-bold text-[#0F1F17]">1. Armazenamento Local e Cache</h2>
            <p>
              Utilizamos apenas armazenamento local do navegador (localStorage) para cache de partidas e estatísticas esportivas, reduzindo o consumo de requisições e acelerando o carregamento das telas.
            </p>

            <h2 className="text-sm font-bold text-[#0F1F17]">2. Proteção de Credenciais</h2>
            <p>
              Todas as consultas à API-Football são intermediadas pelo servidor/proxy do Loadfut, mantendo chaves de acesso protegidas e fora do navegador do usuário.
            </p>

            <h2 className="text-sm font-bold text-[#0F1F17]">3. Contato</h2>
            <p>
              Em caso de dúvidas sobre esta política, entre em contato com a equipe Loadfut através dos canais oficiais do projeto.
            </p>
          </div>
        </div>
      </main>
    </div>
  )
}
