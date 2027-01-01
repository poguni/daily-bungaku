import { expect, test } from 'vitest'
import { readPreferences } from './preferences.ts'
import { around, nextEpisodeNo, toPieces } from './reading.ts'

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
  const initial = { theme: 'night', furigana: 'all', fontSize: 1, lineSpacing: 1 }
  const changed = { theme: 'pond', furigana: 'off', fontSize: 0, lineSpacing: 2 }
  expect(readPreferences()).toEqual(initial)
  expect(readPreferences({ theme: 'x', furigana: 'x', fontSize: 9, lineSpacing: '2' })).toEqual(initial)
  expect(readPreferences(changed)).toEqual(changed)
})

test('긴 작품은 지금 회차 앞뒤로 다섯 개만 고른다', () => {
  const episodes = Array.from({ length: 10 }, (_, i) => ({ episode_no: i + 1 }))
  const numbers = (no: number, all = episodes) => around(all, no).map((e) => e.episode_no)
  expect(numbers(1)).toEqual([1, 2, 3, 4, 5])
  expect(numbers(6)).toEqual([4, 5, 6, 7, 8])
  expect(numbers(10)).toEqual([6, 7, 8, 9, 10])
  expect(numbers(2, episodes.slice(0, 3))).toEqual([1, 2, 3])
})
