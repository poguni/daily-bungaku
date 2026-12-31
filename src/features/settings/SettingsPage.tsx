import { ThemePicker } from './ThemePicker.tsx'

export function SettingsPage() {
  return (
    <div className="pg">
      <header className="hd">
        <h1>설정</h1>
        <p>테마를 바꿔도 읽던 곳과 기능은 그대로입니다.</p>
      </header>
      <ThemePicker />
    </div>
  )
}
