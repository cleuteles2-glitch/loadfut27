import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-[#F6FAF7]">
      <h1 className="font-diatype-condensed text-6xl font-bold text-[#0F1F17] mb-2">404</h1>
      <p className="text-sm text-[#52665C] mb-6">Página não encontrada</p>
      <Link
        to="/partidas"
        className="px-5 py-2.5 rounded-full bg-[#059669] text-white text-xs font-extrabold uppercase tracking-wider hover:bg-[#047857]"
      >
        Voltar ao Início
      </Link>
    </div>
  )
}
