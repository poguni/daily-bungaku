import { useNavigate } from 'react-router'
import { useMember } from '../../app/memberContext.ts'
import { signOut } from '../../data/member.ts'
import { ThemePicker } from './ThemePicker.tsx'

export function SettingsPage() {
  const { email, role } = useMember()
  const navigate = useNavigate()

  function handleSignOut() {
    // 다음에 로그인하면 홈에서 시작한다. 로그아웃하면 이 화면이 사라지므로 먼저 옮긴다.
    navigate('/', { replace: true })
    void signOut()
  }

  return (
    <div className="pg">
      <header className="hd">
        <h1>설정</h1>
        <p>테마를 바꿔도 읽던 곳과 기능은 그대로입니다.</p>
      </header>
      <ThemePicker />
      <section className="tile">
        <h2>계정</h2>
        <p>
          {email} ({role === 'admin' ? '관리자' : '회원'})
        </p>
        <button type="button" className="btn ghost" onClick={handleSignOut}>
          로그아웃
        </button>
      </section>
    </div>
  )
}
