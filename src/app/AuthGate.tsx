import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { type AuthState, cacheMember, checkMember, readCachedMember, signOut } from '../data/member.ts'
import { supabase } from '../data/supabase.ts'
import { AuthNotice } from '../features/auth/AuthNotice.tsx'
import { LoginPage } from '../features/auth/LoginPage.tsx'
import { MemberContext } from './memberContext.ts'

// 로그인하고 이 앱의 역할이 있을 때만 안쪽 화면을 보여 준다
export function AuthGate({ children }: { children: ReactNode }) {
  // 마지막 사용자가 있으면 기다리지 않고 바로 열고, 확인은 뒤에서 한다
  const [state, setState] = useState<AuthState>(() => {
    const member = readCachedMember()
    return member ? { status: 'ready', member } : { status: 'loading' }
  })
  const latest = useRef(0)

  const check = useCallback(async () => {
    const turn = ++latest.current
    const next = await checkMember()
    if (turn === latest.current) setState(next)
  }, [])

  useEffect(() => {
    // 처음 열 때와 로그인, 로그인 갱신 때마다 온다. 이 안에서 기다리면 Supabase가 멈출 수 있어 기다리지 않는다.
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        latest.current++
        cacheMember(null)
        setState({ status: 'signedOut' })
      } else {
        void check()
      }
    })
    return () => data.subscription.unsubscribe()
  }, [check])

  switch (state.status) {
    case 'ready':
      return <MemberContext value={state.member}>{children}</MemberContext>
    case 'signedOut':
      return <LoginPage />
    case 'noRole':
      return (
        <AuthNotice
          title="사용 권한이 없습니다"
          message="로그인은 되었지만 이 앱을 쓸 수 있는 계정이 아닙니다."
          action="로그아웃"
          onAction={signOut}
        />
      )
    case 'error':
      return (
        <AuthNotice
          title="연결하지 못했습니다"
          message="인터넷 연결을 확인한 뒤 다시 시도해 주세요."
          action="다시 시도"
          onAction={() => {
            setState({ status: 'loading' })
            void check()
          }}
        />
      )
    case 'loading':
      return (
        <div className="app wait">
          <p role="status">불러오는 중입니다.</p>
        </div>
      )
  }
}
