export type UserPlan = 'free' | 'pro' | 'admin'
export type FeatureKey = 'radar_advanced' | 'loadfut_ai' | 'multi_bankroll'

/** Durante a fase Beta todas as funcionalidades permanecem abertas. */
export const BETA_OPEN_ACCESS = true

export interface AuthUser {
  id: string
  name: string
  email: string
  plan?: UserPlan
}

export function canAccessFeature(user: AuthUser | null, _feature: FeatureKey): boolean {
  if (BETA_OPEN_ACCESS) return true
  return user?.plan === 'pro' || user?.plan === 'admin'
}

export interface AuthResult {
  ok: boolean
  user: AuthUser | null
  error?: string
  backendAvailable: boolean
}

const LOCAL_USER_KEY = 'loadfut_auth_user_v1'
export const AUTH_CHANGED_EVENT = 'loadfut-auth-changed'

export function getStoredAuthUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(LOCAL_USER_KEY)
    return raw ? (JSON.parse(raw) as AuthUser) : null
  } catch {
    return null
  }
}

function setStoredAuthUser(user: AuthUser | null) {
  try {
    if (user) {
      localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(user))
    } else {
      localStorage.removeItem(LOCAL_USER_KEY)
    }
    window.dispatchEvent(new CustomEvent(AUTH_CHANGED_EVENT, { detail: user }))
  } catch {
    // ignore
  }
}

export async function fetchAuthSession(): Promise<AuthResult> {
  try {
    const res = await fetch('/api/auth', { credentials: 'include' })
    const contentType = res.headers.get('content-type') || ''
    if (!res.ok || !contentType.includes('application/json')) {
      return { ok: true, user: getStoredAuthUser(), backendAvailable: false }
    }
    const json = (await res.json()) as {
      ok?: boolean
      authenticated?: boolean
      user?: AuthUser | null
    }
    if (!json.ok) {
      return { ok: false, user: null, backendAvailable: true }
    }
    const user = json.authenticated ? (json.user ?? null) : null
    setStoredAuthUser(user)
    return { ok: true, user, backendAvailable: true }
  } catch {
    return { ok: true, user: getStoredAuthUser(), backendAvailable: false }
  }
}

export async function registerUser(
  name: string,
  email: string,
  password: string
): Promise<AuthResult> {
  try {
    const res = await fetch('/api/auth', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'register', name, email, password }),
    })
    const contentType = res.headers.get('content-type') || ''
    if (!contentType.includes('application/json')) {
      // Fallback local dev (quando rodando sem PHP)
      const localUser: AuthUser = { id: `local-${Date.now()}`, name, email }
      setStoredAuthUser(localUser)
      return { ok: true, user: localUser, backendAvailable: false }
    }
    const json = (await res.json()) as { ok?: boolean; user?: AuthUser; error?: string }
    if (!res.ok || !json.ok || !json.user) {
      return { ok: false, user: null, error: json.error || 'Erro ao criar conta.', backendAvailable: true }
    }
    setStoredAuthUser(json.user)
    return { ok: true, user: json.user, backendAvailable: true }
  } catch {
    return { ok: false, user: null, error: 'Falha de conexão com o servidor.', backendAvailable: true }
  }
}

export async function loginUser(email: string, password: string): Promise<AuthResult> {
  try {
    const res = await fetch('/api/auth', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'login', email, password }),
    })
    const contentType = res.headers.get('content-type') || ''
    if (!contentType.includes('application/json')) {
      const localUser: AuthUser = {
        id: `local-${Date.now()}`,
        name: email.split('@')[0] || 'Usuário',
        email,
      }
      setStoredAuthUser(localUser)
      return { ok: true, user: localUser, backendAvailable: false }
    }
    const json = (await res.json()) as { ok?: boolean; user?: AuthUser; error?: string }
    if (!res.ok || !json.ok || !json.user) {
      return { ok: false, user: null, error: json.error || 'Email ou senha incorretos.', backendAvailable: true }
    }
    setStoredAuthUser(json.user)
    return { ok: true, user: json.user, backendAvailable: true }
  } catch {
    return { ok: false, user: null, error: 'Falha de conexão com o servidor.', backendAvailable: true }
  }
}

export async function logoutUser(): Promise<void> {
  try {
    await fetch('/api/auth', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'logout' }),
    })
  } catch {
    // ignore
  }
  setStoredAuthUser(null)
}
