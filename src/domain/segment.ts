import type { AozoraText, Ruby } from './aozora.ts'
import type { Sentence, Token } from './content.ts'

/** 단어 분석기가 돌려주는 가장 작은 단위. kuromoji의 이름을 그대로 쓴다 */
export interface Morpheme {
  surface_form: string
  pos: string
  pos_detail_1: string
  conjugated_form: string
  basic_form: string
  /** 가타카나 읽기. 사전에 없는 단어에는 없다 */
  reading?: string
}

type Part = [string, string]

interface Word {
  parts: Part[]
  /** 기본형. 조사와 문장 부호에는 없다 */
  base?: string
  /** 마지막 조각. 다음 조각을 붙일지 정한다 */
  last: Morpheme
  /** 원문 후리가나로 읽기를 정한 구간 */
  fixed: Part[]
}

const HAN = /[\p{Script=Han}々]/u
const KATAKANA = /^[ァ-ヺー]+$/
const HAN_RUNS = /[\p{Script=Han}々]+|[^\p{Script=Han}々]+/gu
const CONTENT = /^(名詞|動詞|形容詞|副詞|連体詞|接続詞|感動詞|接頭詞|フィラー)$/
/** 대명사 뒤에 붙는 접미사. 「みんな玉の」의 「玉」처럼 잘못 읽은 것을 거른다 */
const PRONOUN_SUFFIX = /^(たち|達|ら|等|ども|共|さん|さま|様)$/
/** 분석기가 늘 다르게 읽는 단어 */
const READINGS: Record<string, string> = { 一人: 'ひとり', 二人: 'ふたり', 間: 'あいだ' }
/** 一匹(いっぴき)처럼 숫자와 단위가 만나 소리가 바뀌는 자리. 확실하지 않으므로 읽기를 비워 둔다 */
const SOUND_CHANGE = /(イチ|サン|ロク|ハチ|ジュウ|ヒャク|セン)$/
const CHANGED_UNIT = /^[カキクケコサシスセソタチツテトハヒフヘホ]/
/** 명사로 잘못 본 단어의 어미로 기본형을 짐작한다 */
const DICTIONARY_FORM: Record<string, string> = { し: 'す', く: 'い', い: 'い' }
/** 앞 동사와 한 단어로 보지 않는 동사. 그 밖의 「覗き込む」 같은 연결은 한 단어로 묶는다 */
const LIGHT_VERB = /^(する|なる|ある|いる|居る|おる)$/

const toHiragana = (text: string) =>
  text.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const surface = (word: Word) => word.parts.map(([s]) => s).join('')

/** 문장으로 나눈다. 이어 붙이면 원래 글과 같다 */
export function splitSentences(text: string): string[] {
  return (text.match(/[^\n]*\n|[^\n]+$/g) ?? []).flatMap((paragraph) => {
    const sentences: string[] = []
    let start = 0
    for (const match of paragraph.matchAll(/([。！？!?]+)([」』）】〉”’]*)[^\S\n]*/g)) {
      const end = match.index + match[0].length
      const next = paragraph[end] ?? '\n'
      // 「…。」と言った는 한 문장이다. 「…。」「…。」는 나눈다
      const goesOn = match[2] ? !'「『（'.includes(next) : !match[1].includes('。') && next === 'と'
      if (next === '\n' || goesOn) continue
      sentences.push(paragraph.slice(start, end))
      start = end
    }
    sentences.push(paragraph.slice(start))
    return sentences
  })
}

/** 읽는 법을 한자 구간에 나누어 붙인다. 원문 후리가나가 있는 구간은 그 읽기를 쓰고, 알 수 없는 구간은 비워 둔다 */
function readParts(text: string, reading: string | undefined, rubies: Ruby[]): Part[] {
  const pieces: { s: string; ruby?: string }[] = []
  let at = 0
  for (const ruby of [...rubies, { start: text.length, base: '', reading: '' }]) {
    for (const [s] of text.slice(at, ruby.start).matchAll(HAN_RUNS)) pieces.push({ s })
    if (ruby.base) pieces.push({ s: ruby.base, ruby: ruby.reading })
    at = ruby.start + ruby.base.length
  }
  if (!pieces.some(({ s, ruby }) => ruby || HAN.test(s))) return [[text, '']]

  const unknown = ({ s, ruby }: { s: string; ruby?: string }) => !ruby && HAN.test(s)
  const match = (rubyPattern: (ruby: string) => string) =>
    new RegExp(
      `^${pieces.map(({ s, ruby }) => (ruby ? rubyPattern(ruby) : HAN.test(s) ? '(.+?)' : escape(toHiragana(s)))).join('')}$`,
    ).exec(toHiragana(reading ?? ''))
  // 원문의 읽기가 분석기와 다르면 그 구간을 건너뛰고 맞춘다. 한자 구간이 맞붙어 있으면 경계를 알 수 없다
  const touching = pieces.some((piece, i) => i > 0 && HAN.test(piece.s) && HAN.test(pieces[i - 1].s))
  const found = match((ruby) => escape(toHiragana(ruby))) ?? (touching ? null : match(() => '.+?'))
  if (!found && !rubies.length) return [[text, toHiragana(reading ?? '')]]
  let group = 1
  return pieces.map((piece) => [piece.s, piece.ruby ?? (unknown(piece) ? (found?.[group++] ?? '') : '')])
}

/** 앞 단어에 붙여 한 단어로 볼 조각인지 본다. 활용 어미, 접두사, 접미사, 숫자, 복합 동사 */
function attaches({ last }: Word, next: Morpheme) {
  const inflected = /^(動詞|形容詞|助動詞)$/.test(last.pos)
  if (next.surface_form === '々') return true
  if (last.pos === '接頭詞') return next.pos === '名詞' || next.pos === '動詞' || next.pos === '形容詞'
  switch (next.pos) {
    case '助動詞':
      return next.basic_form === 'ござる' ? last.basic_form === 'だ' : inflected
    case '助詞':
      if (next.pos_detail_1 === '副詞化') return last.pos === '副詞'
      return inflected && /^(て|で|ば|たり|だり|ちゃ|じゃ)$/.test(next.surface_form) && next.pos_detail_1 !== '格助詞'
    case '動詞':
      if (next.pos_detail_1 === '接尾') return last.pos === '動詞'
      return last.pos === '動詞' && last.conjugated_form === '連用形' && !LIGHT_VERB.test(next.basic_form)
    case '名詞':
      if (next.pos_detail_1 === '接尾') {
        if (last.pos_detail_1 === '代名詞') return PRONOUN_SUFFIX.test(next.surface_form)
        return last.pos === '名詞' || ((last.pos === '動詞' || last.pos === '形容詞') && /^(そう|さ|げ)$/.test(next.surface_form))
      }
      return next.pos_detail_1 === '数' && last.pos_detail_1 === '数'
    default:
      return false
  }
}

/** 사전은 「云った」를 ユッタ로 적는다 */
const readingOf = (m: Morpheme) => (m.basic_form === '云う' ? m.reading!.replace(/^ユ/, 'イ') : m.reading!)

function readWords(text: string, morphemes: Morpheme[], rubies: Ruby[], spaced: boolean): Word[] {
  const words: Word[] = []
  let at = 0
  for (let i = 0; i < morphemes.length; ) {
    // 원문 후리가나가 걸친 조각들은 나누지 않는다
    const start = at
    const first = i
    do at += morphemes[i++].surface_form.length
    while (i < morphemes.length && rubies.some((r) => r.start < at && at < r.start + r.base.length))

    const group = morphemes.slice(first, i)
    const last = group[group.length - 1]
    const inside = rubies.filter((r) => start <= r.start && r.start < at).map((r) => ({ ...r, start: r.start - start }))
    const reading = group.every((m) => KATAKANA.test(m.reading ?? '')) ? group.map(readingOf).join('') : undefined
    const s = text.slice(start, at)
    const stem = s.slice(0, s.length - last.surface_form.length)
    // 사전에 없거나, 후리가나로 묶은 조각이 한자로 끝나면 본문 표기를 기본형으로 쓴다
    const whole = last.basic_form === '*' || (group.length > 1 && HAN.test(s.at(-1)!))
    const word: Word = {
      parts: readParts(s, reading, inside),
      base: CONTENT.test(last.pos) ? (whole ? s : stem + last.basic_form) : undefined,
      last,
      fixed: inside.map((r) => [r.base, r.reading]),
    }

    const before = words.at(-1)
    if (!before) {
      words.push(word)
      continue
    }
    // 照《てら》して, 暖《あたたか》く: 분석기가 명사로 보아도 원문의 읽기가 다르면 활용하는 단어다
    const misread =
      before.fixed.length > 0 &&
      before.last.pos === '名詞' &&
      !/^(サ変接続|代名詞)$/.test(before.last.pos_detail_1) &&
      toHiragana(before.last.reading ?? '') !== before.parts.map(([p, r]) => r || p).join('') &&
      /^(し|く|い|た|て|って)$/.test(s)
    // 띄어 쓴 글은 한 덩어리에 낱말이 하나다. 조사 앞까지를 한 단어로 묶는다
    const sameChunk =
      spaced && before.last.pos !== '記号' && CONTENT.test(last.pos) && last.pos !== '接続詞' && !/^(の|ん|よう)$/.test(s)
    if (!misread && !sameChunk && !attaches(before, group[0])) {
      words.push(word)
      continue
    }
    if (sameChunk) {
      // 덩어리 가운데의 조사는 잘못 나눈 것이다
      while (words.length > 1 && words.at(-2)!.last.pos !== '記号') {
        const tail = words.pop()!
        join(words.at(-1)!, tail)
      }
    }
    const target = words.at(-1)!
    const isEnding = !word.base || (last.pos_detail_1 === '接尾' && (last.pos === '動詞' || s === 'そう'))
    const base = misread ? DICTIONARY_FORM[s] && surface(target) + DICTIONARY_FORM[s] : isEnding ? target.base : surface(target) + word.base
    const unsure =
      target.last.pos_detail_1 === '数' &&
      !target.fixed.length &&
      !word.fixed.length &&
      SOUND_CHANGE.test(target.last.reading ?? '') &&
      CHANGED_UNIT.test(last.reading ?? '')
    if (unsure) for (const part of [...target.parts, ...word.parts]) part[1] = ''
    join(target, word)
    target.base = base
  }
  return words
}

function join(target: Word, word: Word) {
  const before = target.parts.at(-1)!
  // 가나끼리는 한 구간으로 잇는다
  if (!before[1] && !word.parts[0][1] && !HAN.test(before[0]) && !HAN.test(word.parts[0][0])) {
    before[0] += word.parts[0][0]
    target.parts.push(...word.parts.slice(1))
  } else target.parts.push(...word.parts)
  target.last = word.last
  target.fixed.push(...word.fixed)
}

function toToken(word: Word): Token {
  const token: Token = { s: surface(word) }
  const [first, second] = word.parts
  // 「御」는 가나가 붙은 말과 한 글자 한자 앞에서 대개 「お」로 읽는다
  if (first[0] === '御' && second && !word.fixed.some(([s]) => s === '御') && (word.parts.length > 2 || second[0].length === 1))
    first[1] = 'お'
  const known = word.parts.every(([s, r]) => r || !HAN.test(s))
  if (known && word.parts.some(([, r]) => r)) token.r = word.parts.map(([s, r]) => r || s).join('')
  if (word.base) token.b = word.base
  if (word.parts.length > 1) token.f = word.parts
  return token
}

/**
 * 원문은 처음 나올 때만 후리가나를 다는 일이 많다. 그 읽기를 같은 단어의 다음 자리에 이어서 쓴다.
 * 후리가나 없이 먼저 나온 단어는 그 자리만 다르게 읽는 것일 수 있어 이어 쓰지 않는다.
 */
function readingMemory() {
  const readings = new Map<string, string | null>()
  return (key: string, ruby?: string) => {
    const known = readings.get(key)
    if (known === undefined) readings.set(key, ruby ?? null)
    else if (ruby && ruby !== known) readings.set(key, null)
    return ruby ?? known ?? undefined
  }
}

/**
 * 본문을 문장과 단어로 나눈다. 이어 붙이면 본문과 같다.
 * 읽는 법은 그 자리의 원문 후리가나, 같은 단어의 앞자리에 달린 원문 후리가나, 분석기의 순서로 정한다.
 */
export function segment(
  source: Pick<AozoraText, 'text' | 'rubies'>,
  analyze: (text: string) => Morpheme[],
): Pick<Sentence, 'text_ja' | 'tokens'>[] {
  const runReading = readingMemory()
  const wordReading = readingMemory()
  let position = 0

  return splitSentences(source.text).map((text) => {
    const offset = position
    position += text.length
    const rubies = source.rubies
      .filter((r) => offset <= r.start && r.start < position)
      .map((r) => ({ ...r, start: r.start - offset }))
    const morphemes = analyze(text.replace(/\n$/, ''))

    // 「犍陀多」처럼 사전에 없어 잘게 나뉘는 단어도 앞에서 후리가나가 달렸으면 한 단어로 읽는다
    const edges = new Set([0])
    let at = 0
    for (const m of morphemes) edges.add((at += m.surface_form.length))
    const runs = [...text.matchAll(HAN_RUNS)]
      .map(({ 0: base, index: start }): Omit<Ruby, 'reading'> & { reading?: string } => ({ start, base }))
      .filter(({ start, base }) => !rubies.some((r) => r.start < start + base.length && start < r.start + r.base.length))
    const all: Ruby[] = []
    for (const run of [...rubies, ...runs].sort((a, b) => a.start - b.start)) {
      const whole = HAN.test(run.base) && run.base.length > 1 && edges.has(run.start) && edges.has(run.start + run.base.length)
      const reading = whole ? runReading(run.base, run.reading) : run.reading
      if (reading) all.push({ ...run, reading })
    }

    const tokens = readWords(text, morphemes, all, /[ぁ-ゖァ-ヺー]\u3000+[ぁ-ゖァ-ヺー]/.test(text)).map((word, i, words) => {
      const s = surface(word)
      // 「間もなく」는 ま로 읽는다
      if (!word.fixed.length && READINGS[s] && !(s === '間' && words[i + 1]?.parts[0][0].startsWith('も')))
        word.parts = [[s, READINGS[s]]]
      // 「来る」는 활용에 따라 く, き, こ로 읽기가 바뀐다
      if (!word.base?.endsWith('来る'))
        word.parts = word.parts.map(([s, r]) => {
          if (!HAN.test(s)) return [s, r]
          const ruby = word.fixed.find((f) => f[0] === s)?.[1]
          return [s, wordReading(`${word.base}\t${s}`, ruby) ?? r]
        })
      return toToken(word)
    })
    if (text.endsWith('\n')) tokens.push({ s: '\n' })
    return { text_ja: text, tokens }
  })
}
