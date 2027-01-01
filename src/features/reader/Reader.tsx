import { type MouseEvent, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { EpisodeRoute } from '../../components/EpisodeRoute.tsx'
import { Segmented } from '../../components/Segmented.tsx'
import { useDb, type Work } from '../../data/db.ts'
import { completeEpisode, savePosition, setKnown, updatePreferences } from '../../data/records.ts'
import type { Episode, Gloss } from '../../domain/content.ts'
import { FONT_SIZES, FURIGANA } from '../../domain/preferences.ts'
import { nextEpisodeNo, wordKey } from '../../domain/reading.ts'
import type { ReaderData } from './ReaderPage.tsx'
import { SentenceBlock } from './SentenceBlock.tsx'
import { useReadingPosition } from './useReadingPosition.ts'
import { WordPanel } from './WordPanel.tsx'

// 펼친 해석. 설정에서 테마를 바꾸고 돌아와도 그대로 있도록 앱을 닫을 때까지 기억한다.
const openedSentences = new Map<string, ReadonlySet<string>>()

function Characters({ work, episodeNo }: { work: Work; episodeNo: number }) {
  return work.characters
    .filter((c) => c.from_episode <= episodeNo)
    .map((c) => (
      <p key={c.name_ja}>
        <b>{c.name_ko}</b> {c.desc_ko}
      </p>
    ))
}

export function Reader({ work, episode, data }: { work: Work; episode: Episode; data: ReaderData }) {
  const db = useDb()
  const navigate = useNavigate()
  const { episodes, glosses, known, preferences, positions, completed } = data
  const page = useRef<HTMLElement>(null)
  const panel = useRef<HTMLElement>(null)
  const pressed = useRef<HTMLButtonElement>(null)
  const [recapOpen, setRecapOpen] = useState(true)
  const [opened, setOpened] = useState(() => openedSentences.get(episode.id) ?? new Set<string>())
  const [word, setWord] = useState<{ sentenceId: string; index: number; gloss: Gloss } | null>(null)
  const [wordOpen, setWordOpen] = useState(false)

  // 마친 뒤에는 위치를 저장하지 않는다. 다시 읽을 때 처음부터 열리게 둔다.
  const finished = useRef(false)
  const [failed, setFailed] = useState(false)
  const done = completed.has(episode.id)
  const nextNo = nextEpisodeNo(episodes, completed)
  async function finish() {
    finished.current = true
    try {
      await completeEpisode(db, work.id, episode.id)
      openedSentences.delete(episode.id)
      await navigate(`/reader/${work.id}/${episode.episode_no}/done`)
    } catch {
      finished.current = false
      setFailed(true)
    }
  }

  const move = (sentenceId: string) => {
    if (!finished.current) void savePosition(db, work.id, episode.id, sentenceId)
  }
  const position = positions.get(episode.id)
  useReadingPosition(page, position, move)
  useEffect(() => {
    if (!position) void savePosition(db, work.id, episode.id, episode.sentences[0].id)
    // 처음 열 때만 읽기 시작으로 기록한다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const toggle = useCallback(
    (sentenceId: string) =>
      setOpened((old) => {
        const next = new Set(old)
        if (!next.delete(sentenceId)) next.add(sentenceId)
        return next
      }),
    [],
  )
  useEffect(() => {
    openedSentences.set(episode.id, opened)
  }, [episode.id, opened])

  const selectWord = useCallback(
    (sentenceId: string, index: number, gloss: Gloss, event: MouseEvent<HTMLButtonElement>) => {
      pressed.current = event.currentTarget
      setWord({ sentenceId, index, gloss })
      setWordOpen(true)
      // 키보드로 골랐으면 단어 창으로 옮긴다. Esc를 누르면 단어로 돌아온다.
      if (event.detail === 0) requestAnimationFrame(() => panel.current?.focus())
    },
    [],
  )
  const closeWord = useCallback(() => {
    setWordOpen(false)
    pressed.current?.focus({ preventScroll: true })
  }, [])
  useEffect(() => {
    if (!wordOpen) return
    const handleKey = (event: KeyboardEvent) => event.key === 'Escape' && closeWord()
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [wordOpen, closeWord])

  // 휴대폰에서 단어 창이 누른 단어를 가리면 본문을 위로 옮긴다
  useEffect(() => {
    if (!wordOpen || !word || getComputedStyle(panel.current!).position !== 'absolute') return
    const panelTop = page.current!.getBoundingClientRect().bottom - panel.current!.offsetHeight
    const hidden = pressed.current!.getBoundingClientRect().bottom + 16 - panelTop
    if (hidden > 0) page.current!.scrollBy({ top: hidden })
  }, [word, wordOpen])

  return (
    <div className={`rd${wordOpen ? ' lookup' : ''}`}>
      <aside className="ctx" aria-label="작품과 회차">
        <Link className="back" to="/library">
          ← 서재로
        </Link>
        <p className="ct" lang="ja">
          {work.title_ja}
        </p>
        <p className="cs">
          제{episode.episode_no}회 · {episode.title_ko}
        </p>
        <EpisodeRoute workId={work.id} episodes={episodes} completed={completed} currentNo={episode.episode_no} />
        <div className="ppl">
          <h2>지금까지 나온 인물</h2>
          <Characters work={work} episodeNo={episode.episode_no} />
        </div>
      </aside>

      <article className="page" ref={page} aria-label={`${work.title_ko} 제${episode.episode_no}회`}>
        <header className="tools" data-tools>
          <div className="mtop">
            <Link to="/library" aria-label="서재로">
              ←
            </Link>
            <b lang="ja">{work.title_ja}</b>
            <span>
              {episode.episode_no}/{episodes.length}회
            </span>
          </div>
          <div>
            <span aria-hidden="true">후리가나</span>
            <Segmented
              label="후리가나"
              options={FURIGANA}
              value={preferences.furigana}
              onChange={(furigana) => void updatePreferences(db, { furigana })}
            />
          </div>
          <div className="szs">
            <span aria-hidden="true">글자</span>
            <Segmented
              label="글자 크기"
              options={FONT_SIZES}
              value={preferences.fontSize}
              onChange={(fontSize) => void updatePreferences(db, { fontSize })}
            />
          </div>
        </header>

        {episode.recap_ko && (
          <section className="recap">
            <h2>지난 줄거리</h2>
            <button type="button" className="lnk" aria-expanded={recapOpen} onClick={() => setRecapOpen(!recapOpen)}>
              {recapOpen ? '접기' : '펼치기'}
            </button>
            {recapOpen && <p>{episode.recap_ko}</p>}
          </section>
        )}
        <details className="mppl">
          <summary>지금까지 나온 인물</summary>
          <div className="ppl">
            <Characters work={work} episodeNo={episode.episode_no} />
          </div>
        </details>

        <div className={`txt z${preferences.fontSize} g${preferences.lineSpacing}`}>
          {episode.sentences.map((sentence) => (
            <SentenceBlock
              key={sentence.id}
              sentence={sentence}
              glosses={glosses}
              known={known}
              furigana={preferences.furigana}
              open={opened.has(sentence.id)}
              onToggle={toggle}
              selected={wordOpen && word?.sentenceId === sentence.id ? word.index : null}
              onSelect={selectWord}
            />
          ))}
        </div>
        <footer className="end">
          {done ? (
            <>
              <p>이미 읽은 쪽입니다.</p>
              {completed.size < episodes.length ? (
                <Link className="btn" to={`/reader/${work.id}/${nextNo}`}>
                  제{nextNo}회 읽기
                </Link>
              ) : (
                <Link className="btn" to="/">
                  홈으로
                </Link>
              )}
            </>
          ) : (
            <>
              <p>여기까지가 오늘의 한 쪽입니다.</p>
              <button type="button" className="btn big" onClick={() => void finish()}>
                오늘 한 쪽 완료
              </button>
            </>
          )}
          <p className="error" role="alert">
            {failed && '기록을 저장하지 못했습니다. 다시 눌러 주세요.'}
          </p>
        </footer>
      </article>

      <WordPanel
        ref={panel}
        gloss={word?.gloss ?? null}
        open={wordOpen}
        known={!!word && known.has(wordKey(word.gloss))}
        onKnown={(isKnown) => word && void setKnown(db, word.gloss, isKnown)}
        onClose={closeWord}
      />
    </div>
  )
}
