import { useDb } from '../../data/db.ts'
import { updatePreferences } from '../../data/records.ts'
import { applyTheme, THEMES, type ThemeId, useTheme } from '../../theme/themes.ts'

// 카드마다 data-theme을 지정해 자기 테마의 색과 글꼴로 미리 보여 준다
export function ThemePicker() {
  const db = useDb()
  const current = useTheme()
  function choose(theme: ThemeId) {
    applyTheme(theme)
    void updatePreferences(db, { theme })
  }
  return (
    <section className="ths" aria-label="테마">
      {(Object.keys(THEMES) as ThemeId[]).map((id) => (
        <button key={id} type="button" className="thm" data-theme={id} aria-pressed={id === current} onClick={() => choose(id)}>
          <span className="tj" lang="ja" aria-hidden="true">
            文
          </span>
          <span className="tn">{THEMES[id].label}</span>
          <span className="td">{THEMES[id].description}</span>
          <span className="sw" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
        </button>
      ))}
    </section>
  )
}
