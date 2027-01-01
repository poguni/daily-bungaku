import { expect, test } from 'vitest'
import { checkContent, type WorkContent } from './content.ts'

// 시험용으로 만든 글
const sample = (): WorkContent => ({
  level: 'N5',
  text_type: 'original',
  source_text: `${'山《やま》が恐《おそろ》しい。'}${'あ'.repeat(80)}\n\u3000続き。`,
  reading_fixes: [],
  glosses: [
    { id: 'yama', base_form: '山', reading: 'やま', meaning_ko: '산', note_ko: '', modern_form: null, kind: 'word' },
    {
      id: 'osoroshii',
      base_form: '恐しい',
      reading: 'おそろしい',
      meaning_ko: '무섭다',
      note_ko: '',
      modern_form: '恐ろしい',
      kind: 'archaic',
    },
  ],
  episodes: [
    {
      id: 'e1',
      episode_no: 1,
      title_ko: '산',
      headline_ko: '산이 있습니다',
      quote_ja: '山が',
      recap_ko: '',
      sentences: [
        {
          id: 's1',
          position: 1,
          text_ja: '山が恐しい。',
          tokens: [
            { s: '山', r: 'やま', b: '山', g: 'yama' },
            { s: 'が' },
            { s: '恐しい', r: 'おそろしい', b: '恐しい', f: [['恐', 'おそろ'], ['しい', '']], g: 'osoroshii' },
            { s: '。' },
          ],
          translation_ko: '산이 무섭다.',
        },
        { id: 's2', position: 2, text_ja: 'あ'.repeat(80), tokens: [{ s: 'あ'.repeat(80) }], translation_ko: '아' },
      ],
    },
  ],
})

test('올바른 자료는 통과한다', () => {
  expect(checkContent(sample())).toEqual([])
})

const first = (work: WorkContent) => work.episodes[0].sentences[0]

test.each<[string, (work: WorkContent) => void, string]>([
  ['단어 하나가 빠짐', (w) => first(w).tokens.splice(1, 1), '단어를 이어 붙인 글'],
  [
    '본문과 단어가 함께 바뀜',
    (w) => {
      first(w).text_ja = '山は恐しい。'
      first(w).tokens[1].s = 'は'
    },
    '본문이 원문과 다릅니다',
  ],
  ['번역이 없음', (w) => (first(w).translation_ko = ' '), '번역이 없습니다'],
  ['읽는 법이 없음', (w) => delete first(w).tokens[0].r, '읽는 법이 없거나'],
  ['읽는 법이 가나가 아님', (w) => (first(w).tokens[0].r = '산'), '읽는 법이 없거나'],
  ['원문 후리가나와 다름', (w) => (first(w).tokens[0].r = 'さん'), '원문(やま)과 다릅니다'],
  ['구간별 읽기가 전체와 다름', (w) => (first(w).tokens[2].r = 'こわい'), '구간별 읽기'],
  ['한자어에 뜻풀이가 없음', (w) => delete first(w).tokens[0].g, '연결되지 않았습니다'],
  ['없는 뜻풀이를 가리킴', (w) => (first(w).tokens[0].g = 'none'), '뜻풀이가 없습니다'],
  ['기본형이 뜻풀이와 다름', (w) => (first(w).tokens[0].b = '川'), '기본형이 뜻풀이와'],
  ['쓰이지 않는 뜻풀이', (w) => w.glosses.push({ ...w.glosses[0], id: 'extra' }), '쓰이지 않습니다'],
  ['뜻이 비어 있음', (w) => (w.glosses[0].meaning_ko = ''), '뜻이 없습니다'],
  ['옛 표현에 오늘날 표현이 없음', (w) => (w.glosses[1].modern_form = null), '오늘날 표현이 없습니다'],
  [
    '해석하지 못한 주석이 본문에 남음',
    (w) => {
      w.source_text = w.source_text.replace('しい。', 'しい。［＃なぞ］')
      first(w).text_ja += '［＃なぞ］'
      first(w).tokens.push({ s: '［＃なぞ］' })
    },
    '모르는 주석',
  ],
  ['인용문이 본문에 없음', (w) => (w.episodes[0].quote_ja = '海が'), '인용문이'],
])('%s: 오류', (_name, breakIt, message) => {
  const work = sample()
  breakIt(work)
  expect(checkContent(work)).toContainEqual(
    expect.objectContaining({ level: 'error', message: expect.stringContaining(message) }),
  )
})

test('일부러 고친 후리가나는 받아들인다', () => {
  const work = sample()
  first(work).tokens[0].r = 'ヤマ'
  work.reading_fixes = [{ base: '山', source: 'やま', use: 'ヤマ' }]
  expect(checkContent(work)).toEqual([])
})

test('회차 길이가 목표를 벗어나면 주의만 준다', () => {
  expect(checkContent({ ...sample(), level: 'N1' })).toEqual([
    { level: 'warning', where: '1회', message: '86자로 목표 600~800자를 벗어납니다.' },
  ])
})
