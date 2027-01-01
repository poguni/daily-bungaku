import kuromoji from '@sglkc/kuromoji'
import { beforeAll, expect, test } from 'vitest'
import { readAozora } from './aozora.ts'
import type { Token } from './content.ts'
import { segment, splitSentences, type Morpheme } from './segment.ts'

let analyze: (text: string) => Morpheme[]
beforeAll(
  () =>
    new Promise<void>((resolve, reject) => {
      kuromoji.builder({ dicPath: 'node_modules/@sglkc/kuromoji/dict' }).build((error, tokenizer) => {
        if (error) return reject(error)
        analyze = (text) => tokenizer.tokenize(text)
        resolve()
      })
    }),
)

const show = (token: Token) =>
  (token.f ?? [[token.s, token.r ?? '']]).map(([s, r]) => (r ? `${s}[${r}]` : s)).join('').replace('\n', '¶')
const words = (file: string) => segment(readAozora(file), analyze).flatMap((s) => s.tokens)
const read = (file: string) => words(file).map(show).join('|')
const word = (file: string, s: string) => words(file).find((t) => t.s === s)

test('문장은 마침표에서 나누고 들여쓰기와 줄바꿈을 보존한다', () => {
  const text = '\u3000池がある。水は？\u3000ない！\n「行く。」「待て。」と言った。\n終り'
  expect(splitSentences(text)).toEqual([
    '\u3000池がある。',
    '水は？\u3000',
    'ない！\n',
    '「行く。」',
    '「待て。」と言った。\n',
    '終り',
  ])
  expect(splitSentences('あれ！と叫んだ。')).toEqual(['あれ！と叫んだ。'])
  expect(splitSentences('')).toEqual([])
})

test('이어 붙인 단어가 문장과 같고 문장을 이으면 원문과 같다', () => {
  const source = readAozora('\u3000池の中に咲いている蓮《はす》の花。ABC\u3000――と、\n「あっ」と叫んだ。')
  const sentences = segment(source, analyze)
  expect(sentences.map((s) => s.text_ja).join('')).toBe(source.text)
  for (const s of sentences) expect(s.tokens.map((t) => t.s).join('')).toBe(s.text_ja)
})

test('활용 어미와 접두사, 접미사는 한 단어로 묶고 조사는 나눈다', () => {
  expect(read('お倉の中に咲いていました。')).toBe('お倉[くら]|の|中[なか]|に|咲[さ]いて|いました|。')
  expect(word('花が咲いた。', '咲いた')).toEqual({ s: '咲いた', r: 'さいた', b: '咲く', f: [['咲', 'さ'], ['いた', '']] })
  expect(read('朝なのでございます。')).toBe('朝[あさ]|な|の|でございます|。')
})

test('복합 동사는 한자 구간마다 읽기를 나눈다', () => {
  expect(word('雪が飛び散って、', '飛び散って')).toEqual({
    s: '飛び散って',
    r: 'とびちって',
    b: '飛び散る',
    f: [['飛', 'と'], ['び', ''], ['散', 'ち'], ['って', '']],
  })
})

test('원문 후리가나를 분석기보다 먼저 쓴다', () => {
  expect(read('昨夜《ゆうべ》の雪')).toBe('昨夜[ゆうべ]|の|雪[ゆき]')
  expect(read('水晶《すいしよう》の玉《たま》')).toBe('水晶[すいしよう]|の|玉[たま]')
})

test('후리가나가 걸친 글자는 나누지 않고, 잇달아 나온 후리가나는 따로 둔다', () => {
  expect(read('犍陀多《かんだた》は')).toBe('犍陀多[かんだた]|は')
  expect(read('或朝《あるあさ》洞穴《ほらあな》から')).toBe('或朝[あるあさ]|洞穴[ほらあな]|から')
  expect(read('瓜実《うりざね》顔《がお》を')).toBe('瓜実[うりざね]顔[がお]|を')
})

test('원문 읽기로 활용하는 단어임을 알아본다', () => {
  expect(word('キラキラと照《てら》していた。', '照して')).toMatchObject({ r: 'てらして', b: '照す' })
})

test('처음 달린 후리가나를 다음 자리에 이어 쓴다', () => {
  expect(read('犍陀多《かんだた》と蓮《はす》。犍陀多と蓮')).toBe('犍陀多[かんだた]|と|蓮[はす]|。|犍陀多[かんだた]|と|蓮[はす]')
  // 후리가나 없이 먼저 나왔으면 그 자리만 다르게 읽는 것이다
  expect(read('花の中にいる。中《うち》を見る。中に')).toBe(
    '花[はな]|の|中[なか]|に|いる|。|中[うち]|を|見[み]る|。|中[なか]|に',
  )
})

test('읽기를 확신할 수 없으면 비워 둔다', () => {
  expect(word('蜘蛛が一匹いる。', '一匹')).not.toHaveProperty('r')
  expect(word('一匹《いっぴき》いる。', '一匹')).toMatchObject({ r: 'いっぴき' })
  expect(word('一人で行く。', '一人')).toMatchObject({ r: 'ひとり' })
})

test('띄어 쓴 글은 띄어쓰기를 단어 경계로 쓴다', () => {
  expect(read('いたちは\u3000がちょうの\u3000ところへ\u3000いきました。')).toBe(
    'いたち|は|\u3000|がちょう|の|\u3000|ところ|へ|\u3000|いきました|。',
  )
})
