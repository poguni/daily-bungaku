import { type HTMLInputTypeAttribute, type ReactNode, type SubmitEvent, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { saveDraft, type WorkDraft } from '../../data/admin.ts'
import { type Mark, readAozora, readCredits } from '../../domain/aozora.ts'
import { SourceReport } from './SourceReport.tsx'

/** 저장하지 않고 다른 화면에 다녀와도 쓰던 내용이 남게 한다. 앱을 닫으면 사라진다 */
const unsaved = new Map<string, { id: string; draft: WorkDraft }>()

type TextKey = {
  [K in keyof WorkDraft]: WorkDraft[K] extends string ? K : never
}[keyof WorkDraft]

const SOURCE_FIELDS: [key: string, label: string, type?: HTMLInputTypeAttribute][] = [
  ['library', '출처'],
  ['card_url', '도서 카드 주소', 'url'],
  ['text_url', '원문 파일 주소', 'url'],
  ['base_book', '저본'],
  ['parent_book', '저본의 원본'],
  ['input_by', '입력'],
  ['proofread_by', '교정'],
  ['published_on', '공개일', 'date'],
  ['revised_on', '수정일', 'date'],
]

const same = (a: WorkDraft, b: WorkDraft) => JSON.stringify(a) === JSON.stringify(b)

/** 글상자는 선택한 자리로 스크롤해 주지 않는다. 같은 모양의 상자에 앞부분만 넣어 높이를 잰다 */
function heightBefore(box: HTMLTextAreaElement, at: number) {
  const copy = document.createElement('div')
  const { font, padding } = getComputedStyle(box)
  copy.lang = box.lang
  copy.textContent = box.value.slice(0, at)
  Object.assign(copy.style, { font, padding, width: `${box.clientWidth}px`, whiteSpace: 'pre-wrap', position: 'absolute', visibility: 'hidden' })
  box.parentElement!.append(copy)
  const height = copy.offsetHeight
  copy.remove()
  return height
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>
        {label} {hint && <span className="sm">{hint}</span>}
      </span>
      {children}
    </label>
  )
}

interface Props {
  id: string
  isNew: boolean
  saved: WorkDraft
  /** 이미 등록한 회차의 본문 */
  registered: string
}

export function WorkForm({ id, isNew, saved, registered }: Props) {
  const navigate = useNavigate()
  const key = isNew ? 'new' : id
  const [kept] = useState(() => unsaved.get(key))
  const workId = kept?.id ?? id
  const [base, setBase] = useState(saved)
  const [draft, setDraft] = useState(kept?.draft ?? saved)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const sourceBox = useRef<HTMLTextAreaElement>(null)
  const source = useMemo(() => readAozora(draft.source_text), [draft.source_text])
  const dirty = !same(draft, base)

  useEffect(() => {
    if (!dirty) {
      unsaved.delete(key)
      return
    }
    unsaved.set(key, { id: workId, draft })
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty, draft, key, workId])

  const change = (value: Partial<WorkDraft>) => setDraft((old) => ({ ...old, ...value }))
  const text = (name: TextKey) => ({
    value: draft[name],
    onChange: (event: { target: { value: string } }) => change({ [name]: event.target.value }),
  })
  const changeSource = (name: string, value: string) => {
    const source_info = { ...draft.source_info, [name]: value }
    if (!value) delete source_info[name]
    change({ source_info })
  }
  const copyright = (name: string) => ({
    value: String(draft.copyright_check[name] ?? ''),
    onChange: (event: { target: { value: string } }) =>
      change({ copyright_check: { ...draft.copyright_check, [name]: event.target.value } }),
  })

  /** 원문에 적힌 제목, 작가, 저본 정보로 빈칸만 채운다 */
  function fill() {
    const { header } = source
    change({
      title_ja: draft.title_ja || (header[0]?.trim() ?? ''),
      author: draft.author || (header.length > 1 ? header[header.length - 1].trim() : ''),
      source_info: { ...readCredits(draft.source_text), ...draft.source_info },
    })
  }

  function find({ at, note }: Mark) {
    const box = sourceBox.current!
    box.focus()
    box.setSelectionRange(at, at + note.length)
    box.scrollTop = heightBefore(box, at) - box.clientHeight / 3
    box.scrollIntoView({ block: 'center' })
  }

  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (draft.text_type === 'original' && !source.text.startsWith(registered)) {
      setMessage('원문이 이미 등록한 회차의 본문과 달라집니다. 등록한 부분의 글자는 바꿀 수 없습니다.')
      return
    }
    setBusy(true)
    setMessage('')
    try {
      await saveDraft(workId, draft)
    } catch {
      setMessage('저장하지 못했습니다. 인터넷 연결을 확인한 뒤 다시 저장해 주세요. 쓴 내용은 그대로 있습니다.')
      setBusy(false)
      return
    }
    unsaved.delete(key)
    if (isNew) return void navigate(`/admin/${workId}`, { replace: true })
    setBase(draft)
    setBusy(false)
  }

  return (
    <form className="edit" onSubmit={submit}>
      <Link className="back" to="/admin">
        ‹ 작품 관리
      </Link>
      <header className="hd">
        <h1 lang={base.title_ja ? 'ja' : undefined}>{base.title_ja || '새 작품'}</h1>
      </header>
      {/* 저장하는 동안 고친 내용이 저장된 것으로 보이지 않게 잠근다 */}
      <fieldset className="cols" disabled={busy}>
        <section className="tile">
          <h2>원문</h2>
          <Field label="아오조라 문고 텍스트" hint="파일 전체를 붙여 넣으세요. 해석하지 못한 표기도 여기서 고칩니다.">
            <textarea ref={sourceBox} className="src" lang="ja" spellCheck={false} required {...text('source_text')} />
          </Field>
          <button type="button" className="btn ghost" onClick={fill} disabled={!draft.source_text.trim()}>
            원문에서 빈칸 채우기
          </button>
          <p className="sm">제목, 작가, 저본, 입력자처럼 원문에 적힌 정보로 빈칸만 채웁니다.</p>
          <SourceReport source={source} onFind={find} />
        </section>
        <div className="stack">
          <section className="tile">
            <h2>작품 정보</h2>
            <div className="two">
              <Field label="일본어 제목">
                <input lang="ja" required {...text('title_ja')} />
              </Field>
              <Field label="제목 읽는 법" hint="가나">
                <input lang="ja" required {...text('title_reading')} />
              </Field>
              <Field label="한국어 제목">
                <input required {...text('title_ko')} />
              </Field>
              <Field label="작가">
                <input lang="ja" required {...text('author')} />
              </Field>
              <Field label="작가 한국어 표기">
                <input required {...text('author_ko')} />
              </Field>
              <Field label="작가 사망 연도">
                <input
                  type="number"
                  min="1"
                  max="2100"
                  value={draft.author_death_year ?? ''}
                  onChange={(event) => change({ author_death_year: event.target.value ? Number(event.target.value) : null })}
                />
              </Field>
              <Field label="레벨">
                <select {...text('level')}>
                  {['N5', 'N4', 'N3', 'N2', 'N1'].map((level) => (
                    <option key={level}>{level}</option>
                  ))}
                </select>
              </Field>
              <Field label="본문 방식">
                <select {...text('text_type')}>
                  <option value="original">원문 그대로</option>
                  <option value="adapted">쉽게 고쳐 쓴 글</option>
                </select>
              </Field>
            </div>
            <Field label="작품 소개">
              <textarea {...text('intro_ko')} />
            </Field>
            <Field label="작가 소개">
              <textarea {...text('author_intro_ko')} />
            </Field>
            <Field label="표기 변경 안내" hint="읽는 사람에게 보입니다.">
              <textarea {...text('change_note_ko')} />
            </Field>
          </section>
          <section className="tile">
            <h2>출처</h2>
            <div className="two">
              {SOURCE_FIELDS.map(([name, label, type = 'text']) => (
                <Field key={name} label={label}>
                  <input
                    type={type}
                    value={draft.source_info[name] ?? ''}
                    onChange={(event) => changeSource(name, event.target.value)}
                  />
                </Field>
              ))}
            </div>
          </section>
          <section className="tile">
            <h2>저작권 확인</h2>
            <p className="sm">
              작가가 세상을 떠난 해와 도서 카드의 저작권 표시를 확인하고 날짜를 적습니다. 비워 두면 확인 전입니다.
            </p>
            <Field label="확인한 날">
              <input type="date" {...copyright('checked_on')} />
            </Field>
            <Field label="확인한 내용">
              <textarea {...copyright('note_ko')} />
            </Field>
          </section>
        </div>
      </fieldset>
      <div className="save">
        <p className="error" role="alert">
          {message}
        </p>
        <p role="status" className={dirty ? 'dot' : 'dot on'}>
          {busy ? '저장하는 중' : dirty ? '저장하지 않은 내용이 있습니다' : isNew ? '원문을 붙여 넣으세요' : '모두 저장됨'}
        </p>
        {dirty && !busy && (
          <button
            type="button"
            className="lnk"
            onClick={() => window.confirm('저장하지 않은 내용을 모두 버릴까요?') && (setDraft(base), setMessage(''))}
          >
            되돌리기
          </button>
        )}
        <button className="btn" disabled={busy || !dirty}>
          저장
        </button>
      </div>
    </form>
  )
}
