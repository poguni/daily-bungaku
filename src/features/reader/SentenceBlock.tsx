import { memo, type MouseEvent } from 'react'
import type { Gloss, Sentence, Token } from '../../domain/content.ts'
import { toPieces, wordKey } from '../../domain/reading.ts'
import type { ReaderData } from './ReaderPage.tsx'

function Furigana({ token, show }: { token: Token; show: boolean }) {
  if (!show || !token.r) return token.s
  return (token.f ?? [[token.s, token.r]]).map(([s, r], i) =>
    r ? (
      <ruby key={i}>
        {s}
        <rt>{r}</rt>
      </ruby>
    ) : (
      <span key={i}>{s}</span>
    ),
  )
}

interface Props {
  sentence: Sentence
  glosses: ReaderData['glosses']
  known: ReaderData['known']
  furigana: ReaderData['preferences']['furigana']
  open: boolean
  onToggle: (sentenceId: string) => void
  /** 고른 단어의 자리. 다른 문장의 단어면 null */
  selected: number | null
  onSelect: (sentenceId: string, index: number, gloss: Gloss, event: MouseEvent<HTMLButtonElement>) => void
}

export const SentenceBlock = memo(function SentenceBlock({
  sentence,
  glosses,
  known,
  furigana,
  open,
  onToggle,
  selected,
  onSelect,
}: Props) {
  const translationId = `ko-${sentence.id}`
  return (
    <div className={`st${sentence.text_ja.endsWith('\n') ? ' last' : ''}`} data-sentence={sentence.id}>
      <p className="ja" lang="ja">
        {toPieces(sentence.tokens).map(({ token, tail }, i) => {
          const gloss = token.g && glosses.get(token.g)
          if (!gloss) return <Furigana key={i} token={token} show={furigana !== 'off'} />
          const show = furigana === 'all' || (furigana === 'unknown' && !known.has(wordKey(gloss)))
          return (
            <span key={i} className="nb">
              <button
                type="button"
                className={gloss.kind === 'archaic' ? 'w old' : token.h ? 'w hard' : 'w'}
                aria-pressed={selected === i}
                onClick={(event) => onSelect(sentence.id, i, gloss, event)}
              >
                <Furigana token={token} show={show} />
              </button>
              {tail}
            </span>
          )
        })}
      </p>
      <button
        type="button"
        className="lnk"
        aria-expanded={open}
        aria-controls={translationId}
        onClick={() => onToggle(sentence.id)}
      >
        {open ? '해석 숨기기' : '해석'}
      </button>
      <p className="ko" id={translationId} hidden={!open}>
        {sentence.translation_ko}
      </p>
    </div>
  )
})
