import { expect, test } from 'vitest'
import { readPreferences } from './preferences.ts'
import { nextEpisodeNo, toPieces } from './reading.ts'

test('문장 부호는 앞 단어와 묶고 문단 끝 줄바꿈은 뺀다', () => {
  const word = { s: '山', r: 'やま', b: '山', g: 'yama' }
  expect(toPieces([word, { s: '。' }, { s: '」' }, { s: '\n' }])).toEqual([{ token: word, tail: '。」' }])
  expect(toPieces([{ s: 'が' }, { s: '、' }, word, { s: 'は' }]).map((p) => p.token.s + p.tail)).toEqual([
    'が',
    '、',
    '山',
    'は',
  ])
})

test('마치지 않은 첫 회차를 고른다', () => {
  const episodes = [1, 2, 3].map((n) => ({ id: `e${n}`, episode_no: n }))
  expect(nextEpisodeNo(episodes, new Set())).toBe(1)
  expect(nextEpisodeNo(episodes, new Set(['e1', 'e3']))).toBe(2)
  expect(nextEpisodeNo(episodes, new Set(['e1', 'e2', 'e3']))).toBe(1)
  expect(nextEpisodeNo([], new Set())).toBeUndefined()
})

test('모르는 설정 값은 처음 상태로 본다', () => {
  expect(readPreferences()).toEqual({ furigana: 'all', fontSize: 1 })
  expect(readPreferences({ furigana: 'x', fontSize: 9 })).toEqual({ furigana: 'all', fontSize: 1 })
  expect(readPreferences({ furigana: 'off', fontSize: 0 })).toEqual({ furigana: 'off', fontSize: 0 })
})
