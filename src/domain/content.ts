import { readAozora } from './aozora.ts'

/** 본문의 단어 하나. 형식은 PRD 8.5 */
export interface Token {
  /** 본문 표기 */
  s: string
  /** 읽는 법 */
  r?: string
  /** 기본형 */
  b?: string
  /** 한자 구간별 읽기. 가나 구간의 읽기는 빈 글자 */
  f?: [string, string][]
  /** 뜻풀이 id */
  g?: string
  /** 레벨에 비해 어려운 단어. 본문에 밑줄을 긋는다 */
  h?: true
}

export interface Sentence {
  id: string
  position: number
  /** 문단의 들여쓰기(전각 공백)와 끝의 줄바꿈까지 원문 그대로 담는다 */
  text_ja: string
  tokens: Token[]
  translation_ko: string
}

export interface Gloss {
  id: string
  base_form: string
  reading: string
  meaning_ko: string
  note_ko: string
  modern_form: string | null
  kind: 'word' | 'archaic'
}

export interface Episode {
  id: string
  episode_no: number
  title_ko: string
  headline_ko: string
  quote_ja: string
  recap_ko: string
  sentences: Sentence[]
}

export type Level = 'N5' | 'N4' | 'N3' | 'N2' | 'N1'

export interface WorkContent {
  level: Level
  text_type: 'original' | 'adapted'
  source_text: string
  /** 원문 후리가나를 일부러 다르게 적은 곳 */
  reading_fixes: { base: string; source: string; use: string }[]
  episodes: Episode[]
  glosses: Gloss[]
}

export interface Problem {
  level: 'error' | 'warning'
  where: string
  message: string
}

/** 회차 길이 목표(PRD 4.1) */
const LENGTH: Record<Level, [number, number]> = {
  N5: [80, 150],
  N4: [150, 250],
  N3: [300, 400],
  N2: [400, 600],
  N1: [600, 800],
}

const HAN = /[\p{Script=Han}々]/u
const KANA = /^[ぁ-ゖァ-ヺー]+$/

export const countChars = (text: string) => text.replace(/\s/g, '').length

export const episodeText = (episode: Episode) => episode.sentences.map((s) => s.text_ja).join('')

const segments = (token: Token): [string, string][] => token.f ?? [[token.s, token.r ?? '']]

/** AI 없이 코드로 검사하는 항목(PRD 6.4) */
export function checkContent(work: WorkContent): Problem[] {
  const problems: Problem[] = []
  const error = (where: string, message: string) => problems.push({ level: 'error', where, message })
  const glosses = new Map(work.glosses.map((g) => [g.id, g]))
  const used = new Set<string>()

  for (const gloss of work.glosses) {
    const where = `뜻풀이 「${gloss.base_form}」`
    if (!gloss.meaning_ko.trim()) error(where, '뜻이 없습니다.')
    if (gloss.reading ? !KANA.test(gloss.reading) : HAN.test(gloss.base_form))
      error(where, '읽는 법이 없거나 가나가 아닙니다.')
    if (gloss.kind === 'archaic' && !gloss.modern_form) error(where, '오늘날 표현이 없습니다.')
  }

  for (const episode of work.episodes) {
    const name = `${episode.episode_no}회`
    const text = episodeText(episode)
    const count = countChars(text)
    const [min, max] = LENGTH[work.level]
    if (count < min || count > max)
      problems.push({ level: 'warning', where: name, message: `${count}자로 목표 ${min}~${max}자를 벗어납니다.` })
    if (!episode.quote_ja || !text.includes(episode.quote_ja)) error(name, '인용문이 본문에 없습니다.')

    for (const sentence of episode.sentences) {
      const where = `${name} ${sentence.position}번 문장`
      if (!sentence.translation_ko.trim()) error(where, '번역이 없습니다.')
      if (sentence.tokens.map((t) => t.s).join('') !== sentence.text_ja)
        error(where, '단어를 이어 붙인 글이 문장과 다릅니다.')
      for (const token of sentence.tokens) {
        if (token.g) {
          used.add(token.g)
          const gloss = glosses.get(token.g)
          if (!gloss) error(where, `「${token.s}」의 뜻풀이가 없습니다.`)
          else if (gloss.base_form !== token.b) error(where, `「${token.s}」의 기본형이 뜻풀이와 다릅니다.`)
        }
        if (!HAN.test(token.s)) continue
        if (!token.g) error(where, `「${token.s}」에 뜻풀이가 연결되지 않았습니다.`)
        const parts = segments(token)
        if (parts.some(([s, r]) => (HAN.test(s) ? !KANA.test(r) : r !== '')))
          error(where, `「${token.s}」의 읽는 법이 없거나 가나가 아닙니다.`)
        if (parts.map(([s]) => s).join('') !== token.s || parts.map(([s, r]) => r || s).join('') !== token.r)
          error(where, `「${token.s}」의 구간별 읽기가 단어와 맞지 않습니다.`)
      }
    }
  }

  for (const gloss of work.glosses)
    if (!used.has(gloss.id)) error(`뜻풀이 「${gloss.base_form}」`, '본문에서 쓰이지 않습니다.')

  if (work.text_type === 'original') checkSource(work, error)
  return problems
}

/** 본문이 원문과 글자 하나까지 같고, 원문의 후리가나를 따르는지 본다 */
function checkSource(work: WorkContent, error: (where: string, message: string) => void) {
  const source = readAozora(work.source_text)
  const text = work.episodes.map(episodeText).join('')
  if (!source.text.startsWith(text)) {
    const at = [...text].findIndex((_, i) => text[i] !== source.text[i])
    error('원문', `본문이 원문과 다릅니다: 「${text.slice(at, at + 12)}」 / 원문 「${source.text.slice(at, at + 12)}」`)
    return
  }
  for (const { start, note, reason } of source.unresolved)
    if (start < text.length) error('원문', `「${note}」: ${reason}`)

  const readings = new Map<number, [string, string]>()
  let position = 0
  for (const episode of work.episodes)
    for (const sentence of episode.sentences)
      for (const token of sentence.tokens)
        for (const [s, r] of segments(token)) {
          readings.set(position, [s, r])
          position += s.length
        }

  for (const ruby of source.rubies) {
    if (ruby.start >= text.length) break
    const [base, reading] = readings.get(ruby.start) ?? ['', '']
    const fix = work.reading_fixes.find((f) => f.base === ruby.base && f.source === ruby.reading)
    if (base !== ruby.base || reading !== (fix?.use ?? ruby.reading))
      error('원문', `「${ruby.base}」의 후리가나가 원문(${ruby.reading})과 다릅니다.`)
  }
}
