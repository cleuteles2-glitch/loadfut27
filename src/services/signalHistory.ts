export type SignalResult = 'Pendente' | 'Green' | 'Red' | 'Void'

export interface RadarSignalRecord {
  id: string
  fixtureId: string
  matchLabel: string
  leagueName: string
  market: string
  selection: string
  odd: number
  bookmaker: string
  result: SignalResult
  createdAt: string
}

const LOCAL_SIGNALS_KEY = 'loadfut_radar_signals_v1'

export function loadLocalSignals(): RadarSignalRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_SIGNALS_KEY)
    return raw ? (JSON.parse(raw) as RadarSignalRecord[]) : []
  } catch {
    return []
  }
}

function saveLocalSignals(list: RadarSignalRecord[]) {
  try {
    localStorage.setItem(LOCAL_SIGNALS_KEY, JSON.stringify(list.slice(0, 200)))
  } catch {
    // ignore storage quota
  }
}

export async function recordRadarSignal(
  input: Omit<RadarSignalRecord, 'id' | 'result' | 'createdAt'> & { id?: string }
): Promise<RadarSignalRecord> {
  const record: RadarSignalRecord = {
    ...input,
    id: input.id ?? `sig-${Date.now()}`,
    result: 'Pendente',
    createdAt: new Date().toISOString(),
  }

  saveLocalSignals([record, ...loadLocalSignals()])

  try {
    await fetch('/api/signals', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'create', ...record }),
    })
  } catch {
    // Fallback local já persistido
  }

  return record
}

export async function fetchRadarSignals(): Promise<RadarSignalRecord[]> {
  try {
    const res = await fetch('/api/signals', { credentials: 'include' })
    const contentType = res.headers.get('content-type') || ''
    if (res.ok && contentType.includes('application/json')) {
      const json = (await res.json()) as { ok?: boolean; signals?: RadarSignalRecord[] }
      if (json.ok && Array.isArray(json.signals)) {
        return json.signals
      }
    }
  } catch {
    // fallback local
  }
  return loadLocalSignals()
}

export async function updateRadarSignalResult(id: string, result: SignalResult): Promise<void> {
  const updated = loadLocalSignals().map((s) => (s.id === id ? { ...s, result } : s))
  saveLocalSignals(updated)

  try {
    await fetch('/api/signals', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update_result', id, result }),
    })
  } catch {
    // Fallback local já atualizado
  }
}
