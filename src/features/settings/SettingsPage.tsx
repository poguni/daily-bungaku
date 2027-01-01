import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useNavigate } from 'react-router'
import { useMember } from '../../app/memberContext.ts'
import { Segmented } from '../../components/Segmented.tsx'
import { useDb } from '../../data/db.ts'
import { signOut } from '../../data/member.ts'
import { updatePreferences } from '../../data/records.ts'
import { FONT_SIZES, FURIGANA, LINE_SPACINGS, type Preferences, readPreferences } from '../../domain/preferences.ts'
import { ThemePicker } from './ThemePicker.tsx'

export function SettingsPage() {
  const { email, role } = useMember()
  const navigate = useNavigate()
  const db = useDb()
  const preferences = readPreferences(useLiveQuery(() => db.settings.get('me'), [db])?.preferences)
  const change = (value: Partial<Preferences>) => void updatePreferences(db, value)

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
      <div className="opts">
        <section className="tile">
          <h2>읽기</h2>
          <p className="sm">후리가나</p>
          <Segmented
            label="후리가나"
            options={FURIGANA}
            value={preferences.furigana}
            onChange={(furigana) => change({ furigana })}
          />
          <p className="sm">글자 크기</p>
          <Segmented
            label="글자 크기"
            options={FONT_SIZES}
            value={preferences.fontSize}
            onChange={(fontSize) => change({ fontSize })}
          />
          <p className="sm">줄 간격</p>
          <Segmented
            label="줄 간격"
            options={LINE_SPACINGS}
            value={preferences.lineSpacing}
            onChange={(lineSpacing) => change({ lineSpacing })}
          />
        </section>
        <section className="tile">
          <h2>계정</h2>
          <p>
            {email} ({role === 'admin' ? '관리자' : '회원'})
          </p>
          <p className="sm">읽은 기록과 설정은 아직 이 기기에만 저장됩니다. 로그아웃해도 지워지지 않습니다.</p>
          <button type="button" className="btn ghost" onClick={handleSignOut}>
            로그아웃
          </button>
        </section>
        {role === 'admin' && (
          <section className="tile">
            <h2>관리자</h2>
            <p className="sm">원문을 등록하고 작품 정보를 고칩니다. PC에서 쓰기 편하게 만들었습니다.</p>
            <Link className="btn ghost" to="/admin">
              작품 관리
            </Link>
          </section>
        )}
      </div>
    </div>
  )
}
