import { jisChar } from './jisx0213.ts'

export interface Ruby {
  start: number
  base: string
  reading: string
}

export interface Mark {
  /** 원문 파일에서의 자리(줄바꿈은 한 글자로 센다) */
  at: number
  /** 본문에서의 자리. 본문에서 뺀 줄에 있었으면 다음 문단의 시작 */
  start: number
  /** 원문에 적힌 그대로의 주석 */
  note: string
}

export interface AozoraText {
  /** 본문. 문단은 줄바꿈으로 구분하고 제목 줄과 빈 줄은 뺀다 */
  text: string
  rubies: Ruby[]
  /** 본문 앞의 제목과 작가 줄 */
  header: string[]
  /** 장 제목과 그 장이 시작하는 자리 */
  headings: { start: number; title: string }[]
  /** 그림 글자와 반복 기호를 유니코드 글자로 바꾼 곳 */
  replaced: (Mark & { char: string })[]
  /** 뜻을 알고 본문에서 뺀 주석. 배치, 강조, 편집 메모 */
  removed: (Mark & { kind: 'layout' | 'style' | 'memo' })[]
  /** 해석하지 못해 본문에 그대로 남긴 곳. 관리자가 처리한다 */
  unresolved: (Mark & { reason: string })[]
}

// ｜가 없는 후리가나는 바로 앞의 같은 종류 글자 전체에 붙는다
const CHAR_KINDS = [
  /[\p{Script=Han}〆ヶ]/u,
  /[ぁ-ゖゝゞ]/,
  /[ァ-ヺーヽヾ]/,
  /[Ａ-Ｚａ-ｚ０-９Α-Ωα-ωА-Яа-я]/,
  /[A-Za-z0-9]/,
]
const LAYOUT = /^改(ページ|丁|段|見開き)$|(字下げ|字上げ|地付き|字詰め|左右中央)(終わり)?$/
const STYLE = /(傍点|傍線|波線|破線|鎖線|太字|斜体|縦中横|横組み|罫囲み|(大き|小さ)な文字|[上下]付き小文字|行[右左]小書き)(終わり)?$/
const MEMO = /^(ルビの)?「.+」は(ママ|底本では「.+」)$/
const HEADING_OF = /^「(.+)」は(?:同行|窓)?[大中小]見出し$/
const HEADING_START = /^(?:ここから)?[大中小]見出し$/
const HEADING_END = /^(?:ここで)?[大中小]見出し終わり$/
const INLINE_HEADING = /^(同行|窓)[大中小]見出し(終わり)?$/

/** ［로 시작하는 주석의 끝. 주석 안에 주석이 들어 있을 수 있다. 닫히지 않으면 -1 */
function noteEnd(line: string, start: number) {
  let depth = 0
  for (let i = start; i < line.length; i++) {
    if (line[i] === '［') depth++
    else if (line[i] === '］' && --depth === 0) return i + 1
  }
  return -1
}

/** 그림 글자 주석의 JIS 번호나 유니코드 번호로 글자를 찾는다 */
function gaijiChar(note: string) {
  const jis = /(?<![\d-])([12]-\d{1,2}-\d{1,2})(?![\d-])/.exec(note)
  if (jis) return jisChar(jis[1])
  const code = parseInt(/U\+([0-9A-F]{4,6})(?![0-9A-F])/i.exec(note)?.[1] ?? '', 16)
  return code <= 0x10ffff ? String.fromCodePoint(code) : undefined
}

const replaceGaiji = (text: string) => text.replace(/※［＃[^［］]*］/g, (note) => gaijiChar(note) ?? note)

/** 머리말(제목, 작가, 기호 설명)과 맺음말(저본 정보)을 떼어 낸다 */
function splitFile(file: string) {
  const all = file.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const footer = all.search(/^底本：/m)
  const main = footer < 0 ? all : all.slice(0, footer)
  const parts = main.split(/^-{10,}$/m)
  let header = ''
  let body = main
  if (parts.length > 2) {
    header = parts[0]
    body = main.slice(parts[0].length).replace(/^(-+)\n[\s\S]*?\n-{10,}$/m, '')
  } else if (footer >= 0) {
    // 기호 설명이 없는 파일은 첫 빈 줄까지가 제목과 작가다. 본문만 붙여 넣은 글은 건드리지 않는다.
    const end = main.trimStart().search(/\n[^\S\n]*\n/)
    if (end >= 0) [header, body] = [main.trimStart().slice(0, end), main.trimStart().slice(end)]
  }
  // 본문은 늘 main의 뒷부분이다
  return { header: header.split('\n').filter((line) => line.trim()), lines: body.split('\n'), bodyAt: main.length - body.length }
}

/** 아오조라 문고 텍스트 파일을 읽는다. 해석하지 못한 표기는 지우지 않고 본문과 목록에 남긴다 */
export function readAozora(file: string): AozoraText {
  const { header, lines, bodyAt } = splitFile(file)
  const result: AozoraText = { text: '', rubies: [], header, headings: [], replaced: [], removed: [], unresolved: [] }
  let inHeading = false
  let lineAt = bodyAt

  for (const line of lines) {
    // 글자 하나 또는 그대로 남긴 주석 하나가 한 칸이다
    const cells: { s: string; gaiji?: true }[] = []
    const rubies: { from: number; to: number; reading: string }[] = []
    const marks: { cell: number; add: (start: number) => void }[] = []
    let at = 0
    const mark = (add: (place: { at: number; start: number }) => void) => {
      const noteAt = at
      marks.push({ cell: cells.length, add: (start) => add({ at: noteAt, start }) })
    }
    const keep = (note: string, reason: string, gaiji?: true) => {
      mark((place) => result.unresolved.push({ ...place, note, reason }))
      cells.push({ s: note, gaiji })
    }
    const replace = (note: string, char: string) => {
      mark((place) => result.replaced.push({ ...place, note, char }))
      for (const s of char) cells.push({ s })
    }
    const remove = (note: string, kind: 'layout' | 'style' | 'memo') =>
      mark((place) => result.removed.push({ ...place, note, kind }))

    let bar: number | null = null
    let headingOf: string | null = null
    let isHeading = inHeading

    for (let i = 0; i < line.length; ) {
      const rest = line.slice(i)
      at = lineAt + i
      if (/^※?［＃/.test(rest)) {
        const end = noteEnd(rest, rest[0] === '※' ? 1 : 0)
        if (end < 0) {
          keep(rest, '주석이 닫히지 않았습니다.')
          break
        }
        const note = rest.slice(0, end)
        i += end
        if (note[0] === '※') {
          const char = gaijiChar(note)
          if (char) replace(note, char)
          else keep(note, '글자를 찾지 못했습니다.', true)
          continue
        }
        const body = replaceGaiji(note.slice(2, -1))
        const target = HEADING_OF.exec(body)
        if (target) {
          headingOf = target[1]
          remove(note, 'layout')
        } else if (HEADING_START.test(body)) {
          isHeading = inHeading = true
          remove(note, 'layout')
        } else if (HEADING_END.test(body)) {
          inHeading = false
          remove(note, 'layout')
        } else if (MEMO.test(body)) remove(note, 'memo')
        else if (LAYOUT.test(body) || INLINE_HEADING.test(body)) remove(note, 'layout')
        else if (STYLE.test(body)) remove(note, 'style')
        else keep(note, '모르는 주석입니다.')
        continue
      }
      const repeat = /^／(″?)＼/.exec(rest)
      if (repeat) {
        replace(repeat[0], repeat[1] ? '〴〵' : '〳〵')
        i += repeat[0].length
        continue
      }
      if (rest[0] === '｜') {
        if (/^｜[^｜《》]+《[^《》]+》/.test(rest)) bar = cells.length
        else keep('｜', '뒤에 후리가나가 없습니다.')
        i++
        continue
      }
      const ruby = /^《([^《》]+)》/.exec(rest)
      if (ruby) {
        const from: number = bar ?? baseStart(cells, rubies.at(-1)?.to ?? 0)
        if (from < cells.length) rubies.push({ from, to: cells.length, reading: replaceGaiji(ruby[1]) })
        else keep(ruby[0], '후리가나가 붙을 글자가 없습니다.')
        bar = null
        i += ruby[0].length
        continue
      }
      const char = String.fromCodePoint(rest.codePointAt(0)!)
      if (char === '《' || char === '》') keep(char, '후리가나의 짝이 맞지 않습니다.')
      else cells.push({ s: char })
      i += char.length
    }

    const text = cells.map((cell) => cell.s).join('')
    const inBody = text.trim() !== '' && !isHeading && text.trim() !== headingOf
    const lineStart = result.text ? result.text.length + 1 : 0
    const offset = (cell: number) => lineStart + cells.slice(0, cell).reduce((sum, { s }) => sum + s.length, 0)
    for (const { cell, add } of marks) add(inBody ? offset(cell) : lineStart)
    if (inBody) {
      for (const { from, to, reading } of rubies)
        result.rubies.push({ start: offset(from), base: cells.slice(from, to).map((c) => c.s).join(''), reading })
      result.text += (result.text && '\n') + text
    } else if (text.trim()) {
      result.headings.push({ start: lineStart, title: text.trim() })
    }
    lineAt += line.length + 1
  }
  return result
}

/** ｜가 없을 때 후리가나가 붙는 글자의 시작. 앞 후리가나가 끝난 자리(min)를 넘지 않는다 */
function baseStart(cells: { s: string; gaiji?: true }[], min: number) {
  const kindOf = ({ s, gaiji }: { s: string; gaiji?: true }) =>
    gaiji ? 0 : [...s].length === 1 ? CHAR_KINDS.findIndex((kind) => kind.test(s)) : -1
  let start = cells.length
  const kind = start > min ? kindOf(cells[start - 1]) : -1
  if (kind >= 0) while (start > min && kindOf(cells[start - 1]) === kind) start--
  return start
}

/** 파일 끝의 저본과 입력자 정보를 읽는다. 적혀 있는 것만 돌려준다 */
export function readCredits(file: string): Record<string, string> {
  const all = file.replace(/\r\n?/g, '\n')
  const start = all.search(/^底本：/m)
  if (start < 0) return {}
  const footer = all.slice(start)
  // 저본 이름 아래에 들여 쓴 줄은 출판일이다
  const entry = (name: string) =>
    new RegExp(`^${name}：(.*(?:\\n\u3000+.*)*)`, 'm').exec(footer)?.[1].trim().replace(/\n\u3000+/g, '、')
  const date = (kind: string) => {
    const found = new RegExp(`^(\\d{4})年(\\d{1,2})月(\\d{1,2})日(?:${kind})`, 'm').exec(footer)
    return found?.slice(1, 4).map((n) => n.padStart(2, '0')).join('-')
  }
  const credits = {
    library: footer.includes('青空文庫') ? '青空文庫' : undefined,
    base_book: entry('底本'),
    parent_book: entry('底本の親本'),
    input_by: entry('入力'),
    proofread_by: entry('校正'),
    published_on: date('公開|作成'),
    revised_on: date('修正'),
  }
  return Object.fromEntries(Object.entries(credits).filter((pair): pair is [string, string] => Boolean(pair[1])))
}
