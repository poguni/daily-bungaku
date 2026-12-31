import { expect, test } from 'vitest'
import { parseTokens } from './notation.ts'

const gloss = (key: string) => ({ id: `id-${key}`, base_form: key })

test('단어 표기를 읽는다', () => {
  expect(parseTokens('　|山[やま]#山|の|覗[のぞ]き眼鏡[めがね]#覗き眼鏡|。|¶', gloss)).toEqual([
    { s: '　' },
    { s: '山', r: 'やま', b: '山', g: 'id-山' },
    { s: 'の' },
    {
      s: '覗き眼鏡',
      r: 'のぞきめがね',
      f: [['覗', 'のぞ'], ['き', ''], ['眼鏡', 'めがね']],
      b: '覗き眼鏡',
      g: 'id-覗き眼鏡',
    },
    { s: '。' },
    { s: '\n' },
  ])
})
