export interface CoreLeagueMeta {
  id: number
  name: string
  country: string
  confederation: string
  priority: number
}

export const CORE_LEAGUES: CoreLeagueMeta[] = [
  { id: 39, name: 'Premier League', country: 'England', confederation: 'UEFA', priority: 1 },
  { id: 140, name: 'La Liga', country: 'Spain', confederation: 'UEFA', priority: 2 },
  { id: 2, name: 'UEFA Champions League', country: 'World', confederation: 'UEFA', priority: 3 },
  { id: 3, name: 'UEFA Europa League', country: 'World', confederation: 'UEFA', priority: 4 },
  { id: 78, name: 'Bundesliga', country: 'Germany', confederation: 'UEFA', priority: 5 },
  { id: 61, name: 'Ligue 1', country: 'France', confederation: 'UEFA', priority: 6 },
  { id: 79, name: 'Bundesliga 2', country: 'Germany', confederation: 'UEFA', priority: 7 },
  { id: 88, name: 'Eredivisie', country: 'Netherlands', confederation: 'UEFA', priority: 8 },
  { id: 144, name: 'Pro League', country: 'Belgium', confederation: 'UEFA', priority: 9 },
  { id: 40, name: 'EFL Championship', country: 'England', confederation: 'UEFA', priority: 10 },
  { id: 307, name: 'Saudi Pro League', country: 'Saudi-Arabia', confederation: 'AFC', priority: 11 },
  { id: 253, name: 'Major League Soccer', country: 'USA', confederation: 'CONCACAF', priority: 12 },
]

export const CORE_LEAGUE_IDS = new Set<number>(CORE_LEAGUES.map((l) => l.id))

const PRIORITY_MAP = new Map<number, number>(CORE_LEAGUES.map((l) => [l.id, l.priority]))

export function isCoreLeague(leagueId: number | string): boolean {
  return CORE_LEAGUE_IDS.has(Number(leagueId))
}

export function getCoreLeaguePriority(leagueId: number | string): number {
  return PRIORITY_MAP.get(Number(leagueId)) ?? 999
}
