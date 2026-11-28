# LOADFUT — Inteligência & Dados no Futebol

Aplicação web para análise de partidas de futebol pré-live e in-live, radar de sinais, gestão de banca e assistente tático com IA (Gemini).

## Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide Icons
- **Desenvolvimento local:** Proxy integrado no `vite.config.ts` para `/api/*` com cache em memória
- **Produção (PHP + MySQL):** Endpoints em `public/api/` (`auth.php`, `football.php`, `ai.php`, `bankroll.php`, `signals.php`, `usage.php`) com cache persistente (`api_cache`) e log de uso (`api_usage_log`)

## Funcionalidades

- **Partidas (`/partidas`) & Detalhes (`/match/:id`):** agenda, estatísticas, histórico e probabilidades via API-Football
- **Ao Vivo (`/live`) & Radar (`/radar`):** monitoramento de jogos em andamento e registro de sinais
- **Gestão de Banca (`/gestao-banca`):** controle de bancas, entradas (`Green`, `Red`, `Void`, `Pendente`) e métricas de ROI
- **Loadfut A.I. (`/loadfut-ai`):** análise tática com Google Gemini baseada nos dados reais carregados no sistema
- **Dashboard (`/dashboard`) & Autenticação (`/auth`):** visão consolidada e contas com sessão via cookie `HttpOnly`

## Rodando localmente

1. Instale as dependências:
   ```bash
   npm install
   ```
2. Copie `.env.example` para `.env.local` e configure `APIFOOTBALL_KEY` (e `GEMINI_API_KEY` para usar o Loadfut A.I. em dev):
   ```bash
   cp .env.example .env.local
   ```
3. Inicie o servidor de desenvolvimento:
   ```bash
   npm run dev
   ```

### Scripts úteis

- `npm run dev` — servidor de desenvolvimento Vite
- `npm run lint` — verificação estática com `oxlint`
- `npm run build` — checagem de tipos (`tsc -b`) e build de produção em `dist/`

## Deploy em produção (PHP + MySQL)

1. Execute `npm run build` para gerar a pasta `dist/`.
2. Copie `public/api/config.example.php` para `public/api/config.php` no servidor e preencha `api_key`, `gemini_api_key` e os dados de conexão MySQL (`db`).
3. Importe `public/api/schema.sql` no MySQL (ou permita que `public/api/db.php` crie/migre as tabelas automaticamente na primeira requisição).
4. Nunca versione `public/api/config.php` nem arquivos `*.local` (já listados no `.gitignore`).
