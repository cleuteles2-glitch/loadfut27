export type BetStatus = 'Pendente' | 'Green' | 'Red' | 'Void'

export interface Bankroll {
  id: string
  name: string
  initialCapital: number
  createdAt: string
}

export interface BetEntry {
  id: string
  bankrollId: string
  matchLabel: string
  market: string
  odd: number
  stake: number
  status: BetStatus
  createdAt: string
}

export interface BankrollState {
  activeBankrollId: string | null
  bankrolls: Bankroll[]
  bets: BetEntry[]
}

const STORAGE_KEY = 'loadfut_bankroll_v1'

export function loadBankrollState(): BankrollState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { activeBankrollId: null, bankrolls: [], bets: [] }
    const parsed = JSON.parse(raw) as BankrollState
    return {
      activeBankrollId: parsed.activeBankrollId ?? parsed.bankrolls?.[0]?.id ?? null,
      bankrolls: Array.isArray(parsed.bankrolls) ? parsed.bankrolls : [],
      bets: Array.isArray(parsed.bets) ? parsed.bets : [],
    }
  } catch {
    return { activeBankrollId: null, bankrolls: [], bets: [] }
  }
}

export function saveBankrollState(state: BankrollState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // ignore storage errors
  }
}

export async function fetchServerBankroll(): Promise<{
  connected: boolean
  bankrolls: Bankroll[]
  bets: BetEntry[]
}> {
  try {
    const res = await fetch('/api/bankroll')
    const contentType = res.headers.get('content-type') || ''
    if (!res.ok || !contentType.includes('application/json')) {
      return { connected: false, bankrolls: [], bets: [] }
    }
    const json = (await res.json()) as {
      ok?: boolean
      bankrolls?: Bankroll[]
      bets?: BetEntry[]
    }
    if (!json.ok) return { connected: false, bankrolls: [], bets: [] }
    return {
      connected: true,
      bankrolls: json.bankrolls ?? [],
      bets: json.bets ?? [],
    }
  } catch {
    return { connected: false, bankrolls: [], bets: [] }
  }
}

export async function postServerBankroll(payload: Record<string, unknown>): Promise<{
  connected: boolean
  bankrolls: Bankroll[]
  bets: BetEntry[]
} | null> {
  try {
    const res = await fetch('/api/bankroll', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const contentType = res.headers.get('content-type') || ''
    if (!res.ok || !contentType.includes('application/json')) {
      return null
    }
    const json = (await res.json()) as {
      ok?: boolean
      bankrolls?: Bankroll[]
      bets?: BetEntry[]
    }
    if (!json.ok) return null
    return {
      connected: true,
      bankrolls: json.bankrolls ?? [],
      bets: json.bets ?? [],
    }
  } catch {
    return null
  }
}

export function getBetProfit(bet: BetEntry): number {
  if (bet.status === 'Green') return bet.stake * (bet.odd - 1)
  if (bet.status === 'Red') return -bet.stake
  return 0
}

export function calculateBankrollMetrics(bankroll: Bankroll | null, bets: BetEntry[]) {
  if (!bankroll) {
    return {
      currentBalance: 0,
      netProfit: 0,
      roiPct: 0,
      winRatePct: 0,
      totalBets: 0,
      greens: 0,
      reds: 0,
    }
  }

  const scoped = bets.filter((b) => b.bankrollId === bankroll.id)
  let netProfit = 0
  let settledStake = 0
  let greens = 0
  let reds = 0

  for (const bet of scoped) {
    netProfit += getBetProfit(bet)
    if (bet.status === 'Green') {
      settledStake += bet.stake
      greens += 1
    } else if (bet.status === 'Red') {
      settledStake += bet.stake
      reds += 1
    }
  }

  const decided = greens + reds
  return {
    currentBalance: bankroll.initialCapital + netProfit,
    netProfit,
    roiPct: settledStake > 0 ? (netProfit / settledStake) * 100 : 0,
    winRatePct: decided > 0 ? (greens / decided) * 100 : 0,
    totalBets: scoped.length,
    greens,
    reds,
  }
}

export function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
