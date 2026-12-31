import type { Ref } from 'react'
import type { Gloss } from '../../domain/content.ts'

interface Props {
  ref: Ref<HTMLElement>
  gloss: Gloss | null
  open: boolean
  known: boolean
  onKnown: (known: boolean) => void
  onClose: () => void
}

// 넓은 화면에서는 오른쪽에 고정되고, 휴대폰에서는 아래에서 올라온다
export function WordPanel({ ref, gloss, open, known, onKnown, onClose }: Props) {
  return (
    <aside ref={ref} className={`word${open ? ' up' : ''}`} aria-label="단어 뜻" tabIndex={-1}>
      <button type="button" className="cls" onClick={onClose} aria-label="단어 창 닫기">
        닫기
      </button>
      {gloss && (
        <div className="wd" aria-live="polite">
          <p className="wy" lang="ja">
            {gloss.reading}
          </p>
          <p className={gloss.base_form.length > 4 ? 'wj long' : 'wj'} lang="ja">
            {gloss.base_form}
          </p>
          <p className="wk">{gloss.meaning_ko}</p>
          {gloss.note_ko && <p className="wn">{gloss.note_ko}</p>}
          {gloss.modern_form && (
            <p className="wm">
              <span>오늘날 표기</span>
              <b lang="ja">{gloss.modern_form}</b>
            </p>
          )}
          <button type="button" className="btn ghost" aria-pressed={known} onClick={() => onKnown(!known)}>
            {known ? '아는 단어' : '알아요'}
          </button>
        </div>
      )}
      <p className="hint">밑줄이 없는 단어도 누르면 뜻이 나옵니다. 밑줄은 어려운 단어, 점선은 옛 표현입니다.</p>
    </aside>
  )
}
