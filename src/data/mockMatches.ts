export interface TeamInfo {
  id?: number
  name: string
  short: string
  color: string
  secondaryColor?: string
  logoUrl?: string
}

export interface MatchItem {
  id: string
  leagueId: string
  leagueName: string
  season?: number
  country: string
  round: string
  date: string
  time: string
  stadium: string
  city: string
  status: 'Agendado' | 'Ao Vivo' | 'Encerrado'
  home: TeamInfo
  away: TeamInfo
  scoreHome?: number | null
  scoreAway?: number | null
  elapsed?: number | null
}

export interface LeagueGroup {
  id: string
  name: string
  country: string
  badgeColor: string
  logoUrl?: string
  matches: MatchItem[]
}

export interface PropValueItem {
  id: string
  market: string
  line: string
  team: string
  player?: string
  odds: string
  l10Pct: number
  probPct: number
}

export interface TeamStatRow {
  label: string
  homeAvg: string
  homeTrend: string
  awayAvg: string
  awayTrend: string
  cv: string
}

export const COUNTRIES = [
  { id: 'Todos', label: 'Todos', flag: '🌐' },
  { id: 'Asia', label: 'Asia', flag: '🌏' },
  { id: 'Denmark', label: 'Denmark', flag: '🇩🇰' },
  { id: 'England', label: 'England', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿' },
  { id: 'Europe', label: 'Europe', flag: '🇪🇺' },
  { id: 'Russia', label: 'Russia', flag: '🇷🇺' },
  { id: 'Saudi Arabia', label: 'Saudi Arabia', flag: '🇸🇦' },
]

function makeMatches(
  leagueId: string,
  leagueName: string,
  country: string,
  round: string,
  pairs: Array<[string, string, string, string, string, string, string, string?]>
): MatchItem[] {
  return pairs.map(([homeName, homeColor, awayName, awayColor, time, stadium, city, customId], idx) => ({
    id: customId ?? `${leagueId}-${idx + 1}`,
    leagueId,
    leagueName,
    country,
    round,
    date: '26/11',
    time,
    stadium,
    city,
    status: 'Agendado',
    home: {
      name: homeName,
      short: homeName.slice(0, 3).toUpperCase(),
      color: homeColor,
    },
    away: {
      name: awayName,
      short: awayName.slice(0, 3).toUpperCase(),
      color: awayColor,
    },
  }))
}

export const LEAGUE_GROUPS: LeagueGroup[] = [
  {
    id: 'europa-league',
    name: 'Liga Europa',
    country: 'Europe',
    badgeColor: '#f97316',
    matches: makeMatches('europa-league', 'Liga Europa', 'Europe', 'RODADA 5', [
      ['Beşiktaş', '#dc2626', "Hapoel Be'er Sheva", '#ef4444', '14:45', 'Beşiktaş Stadium', 'İstanbul', '19873854'],
      ['Roma', '#991b1b', 'Athletic Bilbao', '#dc2626', '14:45', 'Stadio Olimpico', 'Roma'],
      ['Galatasaray', '#b91c1c', 'AZ Alkmaar', '#e11d48', '14:45', 'RAMS Park', 'İstanbul'],
      ['Eintracht Frankfurt', '#ef4444', 'Lyon', '#2563eb', '14:45', 'Deutsche Bank Park', 'Frankfurt'],
      ['Ajax', '#dc2626', 'Lazio', '#38bdf8', '14:45', 'Johan Cruyff Arena', 'Amsterdam'],
      ['Real Sociedad', '#2563eb', 'Fenerbahçe', '#eab308', '14:45', 'Reale Arena', 'San Sebastián'],
      ['Porto', '#1d4ed8', 'Midtjylland', '#dc2626', '14:45', 'Estádio do Dragão', 'Porto'],
      ['Tottenham', '#cbd5e1', 'Rangers', '#2563eb', '17:00', 'Tottenham Hotspur Stadium', 'London'],
      ['Manchester United', '#dc2626', 'Viktoria Plzeň', '#ef4444', '17:00', 'Old Trafford', 'Manchester'],
      ['Olympiacos', '#dc2626', 'Twente', '#b91c1c', '17:00', 'Karaiskakis Stadium', 'Piraeus'],
      ['PAOK', '#475569', 'Ferencváros', '#16a34a', '17:00', 'Toumba Stadium', 'Thessaloniki'],
      ['Nice', '#dc2626', 'Union Saint-Gilloise', '#eab308', '17:00', 'Allianz Riviera', 'Nice'],
      ['Braga', '#dc2626', 'Hoffenheim', '#2563eb', '17:00', 'Estádio Municipal', 'Braga'],
      ['Anderlecht', '#7c3aed', 'Slavia Praha', '#dc2626', '17:00', 'Lotto Park', 'Brussels'],
      ['Bodø/Glimt', '#facc15', 'Qarabağ', '#1e293b', '17:00', 'Aspmyra Stadion', 'Bodø'],
      ['Malmö FF', '#38bdf8', 'Dynamo Kyiv', '#2563eb', '17:00', 'Eleda Stadion', 'Malmö'],
      ['FCSB', '#dc2626', 'Maccabi Tel Aviv', '#eab308', '17:00', 'Arena Națională', 'Bucharest'],
      ['Ludogorets', '#16a34a', 'Elfsborg', '#eab308', '17:00', 'Huvepharma Arena', 'Razgrad'],
    ]),
  },
  {
    id: 'first-division-dk',
    name: 'First Division',
    country: 'Denmark',
    badgeColor: '#e11d48',
    matches: makeMatches('first-division-dk', 'First Division', 'Denmark', 'RODADA 18', [
      ['OB Odense', '#2563eb', 'AC Horsens', '#eab308', '15:00', 'Nature Energy Park', 'Odense'],
    ]),
  },
  {
    id: 'afc-cl-two',
    name: 'AFC Champions League Two',
    country: 'Asia',
    badgeColor: '#0ea5e9',
    matches: makeMatches('afc-cl-two', 'AFC Champions League Two', 'Asia', 'RODADA 5', [
      ['Sanfrecce Hiroshima', '#7c3aed', 'Sydney FC', '#38bdf8', '07:00', 'Edion Peace Wing', 'Hiroshima'],
      ['Jeonbuk Hyundai', '#16a34a', 'Port FC', '#dc2626', '07:00', 'Jeonju World Cup Stadium', 'Jeonju'],
      ['Lion City Sailors', '#2563eb', 'Zhejiang FC', '#16a34a', '09:00', 'Jalan Besar Stadium', 'Singapore'],
      ['Al-Taawoun', '#eab308', 'Al-Khaldiya', '#eab308', '13:00', 'King Abdullah Sport City', 'Buraidah'],
      ['Sepahan', '#eab308', 'Al-Wehdat', '#16a34a', '13:00', 'Naghsh-e-Jahan Stadium', 'Isfahan'],
      ['Sharjah FC', '#dc2626', 'Istiklol', '#dc2626', '15:00', 'Sharjah Stadium', 'Sharjah'],
    ]),
  },
  {
    id: 'conference-league',
    name: 'Liga Conferência',
    country: 'Europe',
    badgeColor: '#22c55e',
    matches: makeMatches('conference-league', 'Liga Conferência', 'Europe', 'RODADA 4', [
      ['Chelsea', '#2563eb', 'Heidenheim', '#dc2626', '14:45', 'Stamford Bridge', 'London'],
      ['Fiorentina', '#7c3aed', 'Pafos', '#38bdf8', '14:45', 'Artemio Franchi', 'Firenze'],
      ['Real Betis', '#16a34a', 'Mladá Boleslav', '#2563eb', '14:45', 'Benito Villamarín', 'Sevilla'],
      ['Vitória SC', '#94a3b8', 'Astana', '#eab308', '14:45', 'Estádio D. Afonso Henriques', 'Guimarães'],
      ['Copenhagen', '#2563eb', 'Dinamo Minsk', '#2563eb', '14:45', 'Parken Stadium', 'Copenhagen'],
      ['Molde', '#2563eb', 'APOEL', '#eab308', '14:45', 'Aker Stadion', 'Molde'],
      ['Panathinaikos', '#16a34a', 'HJK Helsinki', '#2563eb', '14:45', 'OAKA', 'Athens'],
      ['Rapid Wien', '#16a34a', 'Shamrock Rovers', '#16a34a', '14:45', 'Allianz Stadion', 'Wien'],
      ['Legia Warszawa', '#16a34a', 'Omonia Nicosia', '#16a34a', '17:00', 'Stadion Wojska Polskiego', 'Warsaw'],
      ['Djurgården', '#38bdf8', 'The New Saints', '#16a34a', '17:00', 'Tele2 Arena', 'Stockholm'],
      ['Gent', '#2563eb', 'Lugano', '#475569', '17:00', 'Planet Group Arena', 'Ghent'],
      ['Hearts', '#991b1b', 'Cercle Brugge', '#16a34a', '17:00', 'Tynecastle Park', 'Edinburgh'],
      ['Jagiellonia', '#eab308', 'Celje', '#38bdf8', '17:00', 'Chorten Arena', 'Białystok'],
      ['Olimpija Ljubljana', '#16a34a', 'Larne', '#dc2626', '17:00', 'Stožice Stadium', 'Ljubljana'],
      ['St. Gallen', '#16a34a', 'TSC Bačka Topola', '#2563eb', '17:00', 'Kybunpark', 'St. Gallen'],
      ['Borac Banja Luka', '#dc2626', 'LASK', '#475569', '17:00', 'Gradski Stadion', 'Banja Luka'],
      ['Noah', '#475569', 'Víkingur Reykjavík', '#dc2626', '17:00', 'Vazgen Sargsyan', 'Yerevan'],
      ['Petrocub', '#475569', 'İstanbul Başakşehir', '#f97316', '17:00', 'Zimbru Stadium', 'Chișinău'],
    ]),
  },
  {
    id: 'league-one',
    name: 'League One',
    country: 'England',
    badgeColor: '#3b82f6',
    matches: makeMatches('league-one', 'League One', 'England', 'RODADA 17', [
      ['Birmingham City', '#2563eb', 'Stockport County', '#1d4ed8', '16:45', "St Andrew's", 'Birmingham'],
    ]),
  },
  {
    id: 'saudi-pro-league',
    name: 'Pro League',
    country: 'Saudi Arabia',
    badgeColor: '#10b981',
    matches: makeMatches('saudi-pro-league', 'Pro League', 'Saudi Arabia', 'RODADA 12', [
      ['Al-Hilal', '#2563eb', 'Al-Shabab', '#94a3b8', '11:45', 'Kingdom Arena', 'Riyadh'],
      ['Al-Nassr', '#eab308', 'Damac', '#eab308', '11:45', 'Al-Awwal Park', 'Riyadh'],
      ['Al-Ittihad', '#eab308', 'Al-Ettifaq', '#16a34a', '14:00', 'King Abdullah Sports City', 'Jeddah'],
      ['Al-Ahli', '#16a34a', 'Al-Wehda', '#dc2626', '14:00', 'Prince Abdullah Al-Faisal', 'Jeddah'],
      ['Al-Qadsiah', '#dc2626', 'Al-Khaleej', '#16a34a', '11:30', 'Prince Mohamed bin Fahd', 'Dammam'],
      ['Al-Fateh', '#16a34a', 'Al-Riyadh', '#dc2626', '11:35', 'Al-Fateh Club Stadium', 'Al-Hasa'],
      ['Al-Taawoun', '#eab308', 'Al-Raed', '#dc2626', '12:00', 'Al-Taawoun Club Stadium', 'Buraidah'],
      ['Al-Fayha', '#f97316', 'Al-Orobah', '#eab308', '13:15', 'Al Majmaah Sports City', 'Al Majmaah'],
      ['Al-Kholood', '#dc2626', 'Al-Okhdood', '#2563eb', '13:30', 'Al-Hazem Club Stadium', 'Ar Rass'],
    ]),
  },
  {
    id: 'russian-cup',
    name: 'Russian Cup',
    country: 'Russia',
    badgeColor: '#ef4444',
    matches: makeMatches('russian-cup', 'Russian Cup', 'Russia', 'QUARTAS', [
      ['Zenit', '#38bdf8', 'Akhmat Grozny', '#16a34a', '12:15', 'Gazprom Arena', 'Saint Petersburg'],
      ['Spartak Moscow', '#dc2626', 'Rostov', '#eab308', '14:30', 'Lukoil Arena', 'Moscow'],
    ]),
  },
]

export const ALL_MATCHES: MatchItem[] = LEAGUE_GROUPS.flatMap((g) => g.matches)

export function getMatchById(id: string): MatchItem {
  return ALL_MATCHES.find((m) => m.id === id) ?? ALL_MATCHES[0]
}

export const MATCH_VALUE_PROPS: PropValueItem[] = [
  { id: 'p1', market: 'DESARMES', line: 'Menos 0.5', team: 'Beşiktaş', player: 'Rafa Silva', odds: '1.79', l10Pct: 80, probPct: 65 },
  { id: 'p2', market: 'DESARMES', line: 'Menos 1.5', team: 'Beşiktaş', player: 'Gedson Fernandes', odds: '1.54', l10Pct: 80, probPct: 62 },
  { id: 'p3', market: 'DESARMES', line: 'Menos 1.5', team: 'Beşiktaş', player: 'Arthur Masuaku', odds: '1.61', l10Pct: 80, probPct: 59 },
  { id: 'p4', market: 'DESARMES', line: 'Menos 0.5', team: 'Beşiktaş', player: 'Ciro Immobile', odds: '1.72', l10Pct: 80, probPct: 56 },
]

export const MATCH_TEAM_STATS: TeamStatRow[] = [
  { label: 'Escanteios', homeAvg: '5.4', homeTrend: '+0.8', awayAvg: '4.1', awayTrend: '-0.3', cv: '0.28' },
  { label: 'Faltas', homeAvg: '11.8', homeTrend: '+1.2', awayAvg: '13.4', awayTrend: '+0.6', cv: '0.22' },
  { label: 'Gols', homeAvg: '1.8', homeTrend: '+0.4', awayAvg: '1.3', awayTrend: '+0.1', cv: '0.45' },
  { label: 'Impedimentos', homeAvg: '2.1', homeTrend: '-0.2', awayAvg: '1.7', awayTrend: '+0.3', cv: '0.51' },
  { label: 'Finalizações no Alvo', homeAvg: '5.6', homeTrend: '+0.9', awayAvg: '3.9', awayTrend: '-0.4', cv: '0.31' },
  { label: 'Passes', homeAvg: '482', homeTrend: '+24', awayAvg: '398', awayTrend: '-15', cv: '0.14' },
  { label: 'Cartões Amarelos', homeAvg: '2.2', homeTrend: '+0.3', awayAvg: '2.6', awayTrend: '+0.5', cv: '0.39' },
  { label: 'Def. Goleiro', homeAvg: '2.8', homeTrend: '-0.1', awayAvg: '4.2', awayTrend: '+0.7', cv: '0.36' },
]

export const RADAR_PRESETS = [
  'TOP CONFIANÇA',
  'MELHOR DO DIA',
  '10 MELHORES',
  'TOP VANTAGEM',
  'CERTEIRAS',
  'OPORTUNIDADES',
  'MÚLTIPLAS',
  'Personalizado',
]

export const RADAR_MARKETS = [
  'TODOS',
  'Total Gols',
  'Ambas Marcam',
  'Resultado',
  'Dupla Chance',
  'Não Sofre Gol',
  'Escanteios',
  'Total Cartões',
  'Total Chutes',
  'Total Chutes Gol',
  'Total Desarmes',
  'Gols Time',
  'Escanteios Time',
  'Finalizações Jogador',
  'Desarmes Jogador',
]
