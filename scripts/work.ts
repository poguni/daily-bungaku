import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Episode, Gloss, WorkContent } from '../src/domain/content.ts'
import { parseTokens } from './notation.ts'

interface WorkFile {
  work: Pick<WorkContent, 'level' | 'text_type'> & { title_ja: string; title_ko: string; [column: string]: unknown }
  copyright_check: object
  reading_fixes: WorkContent['reading_fixes']
  episodes: (Omit<Episode, 'id' | 'sentences'> & { file: string })[]
  questions_ko: string[]
  /** 레벨에 비해 어려워 밑줄을 그을 단어(뜻풀이 이름). 옛 표현은 적지 않아도 점선이 붙는다 */
  hard: string[]
  /** 이름: [기본형, 읽는 법, 뜻, 설명, 오늘날 표현]. 오늘날 표현이 있으면 옛 표현으로 본다 */
  glosses: Record<string, [string, string, string, string, string?]>
}

/** 같은 이름에는 늘 같은 id를 준다. 다시 등록해도 읽기 기록이 끊기지 않는다 */
function stableId(...name: (string | number)[]) {
  const hex = createHash('sha256').update(`bungaku/${name.join('/')}`).digest('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}

/** content/<slug>/의 work.json, source.txt, 회차 파일을 읽는다 */
export function loadWork(slug: string) {
  const read = (name: string) => readFileSync(join('content', slug, name), 'utf8').replace(/\r/g, '')
  const file = JSON.parse(read('work.json')) as WorkFile

  const glosses = new Map(
    Object.entries(file.glosses).map(([key, [base_form, reading, meaning_ko, note_ko, modern]]): [string, Gloss] => [
      key,
      {
        id: stableId(slug, 'gloss', key),
        base_form,
        reading,
        meaning_ko,
        note_ko,
        modern_form: modern ?? null,
        kind: modern ? 'archaic' : 'word',
      },
    ]),
  )
  const findGloss = (key: string) => {
    const gloss = glosses.get(key)
    if (!gloss) throw new Error(`work.json에 뜻풀이 「${key}」가 없습니다.`)
    return gloss
  }

  const hard = new Set(file.hard.map((key) => findGloss(key).id))

  const episodes = file.episodes.map(({ file: name, ...episode }): Episode => ({
    ...episode,
    id: stableId(slug, episode.episode_no),
    // 문장마다 단어 줄과 번역 줄을 적고 빈 줄로 나눈다
    sentences: read(name).trimEnd().split(/\n\n+/).map((block, i) => {
      const [line, translation_ko = ''] = block.split('\n')
      const tokens = parseTokens(line, findGloss)
      for (const token of tokens) if (token.g && hard.has(token.g)) token.h = true
      return {
        id: stableId(slug, episode.episode_no, i + 1),
        position: i + 1,
        text_ja: tokens.map((t) => t.s).join(''),
        tokens,
        translation_ko,
      }
    }),
  }))

  const content: WorkContent = {
    level: file.work.level,
    text_type: file.work.text_type,
    source_text: read('source.txt'),
    reading_fixes: file.reading_fixes,
    episodes,
    glosses: [...glosses.values()],
  }
  return { id: stableId(slug), file, content }
}
