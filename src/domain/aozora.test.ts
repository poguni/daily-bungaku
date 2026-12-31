import { expect, test } from 'vitest'
import { readAozora } from './aozora.ts'

const file = (body: string) =>
  `題\r\n作者\r\n\r\n${'-'.repeat(30)}\r\n（例）例《れい》\r\n${'-'.repeat(30)}\r\n\r\n${body}\r\n\r\n底本：「本」\r\n`

test('본문만 꺼내고 후리가나의 위치를 기억한다', () => {
  const { text, rubies } = readAozora(file('［＃８字下げ］一［＃「一」は中見出し］\r\n\r\n　山《やま》の上。\r\n　丁度｜小さい川《おがわ》だ。'))
  expect(text).toBe('　山の上。\n　丁度小さい川だ。')
  expect(rubies).toEqual([
    { start: 1, base: '山', reading: 'やま' },
    { start: 9, base: '小さい川', reading: 'おがわ' },
  ])
})

test('그림 글자를 바꾸고 후리가나와 함께 읽는다', () => {
  const { text, rubies } = readAozora(file('※［＃「特のへん＋廴＋聿」、第3水準1-87-71］陀多《かんだた》'))
  expect(text).toBe('犍陀多')
  expect(rubies).toEqual([{ start: 0, base: '犍陀多', reading: 'かんだた' }])
})

test('모르는 주석과 그림 글자는 지우지 않는다', () => {
  const body = '山［＃地から１字上げ］と※［＃「何か」、第3水準1-1-1］'
  expect(readAozora(file(body)).text).toBe(body)
})
