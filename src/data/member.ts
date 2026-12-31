import { isAuthRetryableFetchError } from '@supabase/supabase-js'
import { supabase } from './supabase.ts'

export type Member = { userId: string; email: string; role: 'admin' | 'member' }

export type AuthState =
  | { status: 'loading' | 'signedOut' | 'noRole' | 'error' }
  | { status: 'ready'; member: Member }

// 마지막 사용자. 인터넷이 없어도 앱을 열기 위한 값이며, 실제 데이터 권한은 서버의 RLS가 지킨다.
const CACHE_KEY = 'bungaku-member'

export function readCachedMember(): Member | null {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null')
  } catch {
    return null
  }
}

export function cacheMember(member: Member | null) {
  try {
    if (member) localStorage.setItem(CACHE_KEY, JSON.stringify(member))
    else localStorage.removeItem(CACHE_KEY)
  } catch {
    // 저장이 막혀도 온라인에서는 쓸 수 있다
  }
}

// 로그인과 이 앱의 역할을 서버에서 확인한다. 연결 문제로 확인하지 못하면 마지막 사용자를 그대로 쓴다.
export async function checkMember(): Promise<AuthState> {
  const cached = readCachedMember()
  const { data, error: sessionError } = await supabase.auth.getSession()

  if (!data.session) {
    if (isAuthRetryableFetchError(sessionError)) {
      return cached ? { status: 'ready', member: cached } : { status: 'error' }
    }
    cacheMember(null)
    return { status: 'signedOut' }
  }

  const { id, email = '' } = data.session.user
  const { data: row, error } = await supabase
    .from('common_app_members')
    .select('role')
    .eq('user_id', id)
    .eq('app_key', 'bungaku')
    .maybeSingle<{ role: Member['role'] }>()

  if (error) {
    return cached?.userId === id ? { status: 'ready', member: cached } : { status: 'error' }
  }
  if (!row) {
    cacheMember(null)
    return { status: 'noRole' }
  }
  const member = { userId: id, email, role: row.role }
  cacheMember(member)
  return { status: 'ready', member }
}

// 이 기기에서만 로그아웃한다. 다른 기기와 다른 앱의 로그인은 유지된다(PRD 7.2).
export function signOut() {
  return supabase.auth.signOut({ scope: 'local' })
}
