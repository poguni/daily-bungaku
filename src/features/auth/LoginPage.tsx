import { type AuthError, isAuthRetryableFetchError } from '@supabase/supabase-js'
import { type SubmitEvent, useState } from 'react'
import { supabase } from '../../data/supabase.ts'
import { SceneArt } from '../../theme/SceneArt.tsx'

function describe(error: AuthError) {
  if (error.code === 'invalid_credentials') return '이메일 또는 비밀번호가 맞지 않습니다.'
  if (error.status === 429) return '로그인 시도가 많았습니다. 잠시 뒤 다시 시도해 주세요.'
  if (isAuthRetryableFetchError(error)) return '연결하지 못했습니다. 인터넷 연결을 확인해 주세요.'
  return '로그인하지 못했습니다. 잠시 뒤 다시 시도해 주세요.'
}

export function LoginPage() {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setMessage('')
    const { error } = await supabase.auth.signInWithPassword({
      email: String(form.get('email')).trim(),
      password: String(form.get('password')),
    })
    // 성공하면 AuthGate가 역할을 확인하고 화면을 바꾸므로 그때까지 버튼을 잠가 둔다
    if (error) {
      setMessage(describe(error))
      setBusy(false)
    }
  }

  return (
    <main className="app fin">
      <div className="finart">
        <SceneArt />
      </div>
      <form className="finc" onSubmit={submit}>
        <p className="brand">하루한쪽 일본문학</p>
        <h1>로그인</h1>
        <label className="field">
          이메일
          <input name="email" type="email" autoComplete="username" required />
        </label>
        <label className="field">
          비밀번호
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        <p className="error" role="alert">
          {message}
        </p>
        <button className="btn big" disabled={busy}>
          {busy ? '로그인하는 중' : '로그인'}
        </button>
      </form>
    </main>
  )
}
