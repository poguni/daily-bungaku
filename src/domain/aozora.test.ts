import { expect, test } from 'vitest'
import { readAozora, readCredits } from './aozora.ts'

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

test('모르는 주석과 그림 글자는 지우지 않고 목록에 남긴다', () => {
  const body = '山［＃「山」の左に「やま」のルビ］と※［＃「何か」、第4水準2-94-94］《なに》。\n［＃挿絵（fig1.png、横10×縦10）入る］'
  const { text, rubies, unresolved } = readAozora(file(body))
  expect(text).toBe('山［＃「山」の左に「やま」のルビ］と※［＃「何か」、第4水準2-94-94］。\n［＃挿絵（fig1.png、横10×縦10）入る］')
  expect(rubies).toEqual([{ start: 18, base: '※［＃「何か」、第4水準2-94-94］', reading: 'なに' }])
  expect(unresolved.map((u) => text.startsWith(u.note, u.start) && u.note)).toEqual([
    '［＃「山」の左に「やま」のルビ］',
    '※［＃「何か」、第4水準2-94-94］',
    '［＃挿絵（fig1.png、横10×縦10）入る］',
  ])
})

test('그림 글자를 JIS 번호와 유니코드 번호로 바꾸고 바꾼 목록을 남긴다', () => {
  const { text, replaced, unresolved } = readAozora(
    file(
      '　眠そうに※［＃「目＋爭」、第3水準1-88-85］《みはっ》た※［＃「てへん＋插のつくり」、第4水準2-13-28］。\n' +
        '※［＃「口＋世」、U+546D、123-4］※［＃「土へん＋口」、U+20BB7、12-3］※［＃始め二重山括弧、1-1-52］山※［＃終わり二重山括弧、1-1-53］',
    ),
  )
  expect(text).toBe('　眠そうに睜た揷。\n呭𠮷《山》')
  expect(replaced.map((r) => r.char)).toEqual(['睜', '揷', '呭', '𠮷', '《', '》'])
  expect(replaced.every((r) => text.startsWith(r.char, r.start))).toBe(true)
  expect(unresolved).toEqual([])
})

test('쪽과 줄 번호를 글자 번호로 착각하지 않는다', () => {
  const { text, unresolved } = readAozora(file('※［＃「口＋何」、123-4］'))
  expect(text).toBe('※［＃「口＋何」、123-4］')
  expect(unresolved).toHaveLength(1)
})

test('서로게이트 글자가 있어도 후리가나 위치가 맞다', () => {
  const { text, rubies } = readAozora(file('※［＃「土へん＋口」、U+20BB7、12-3］野家《よしのや》と山《やま》'))
  expect(rubies.map((r) => text.slice(r.start, r.start + r.base.length))).toEqual(['𠮷野家', '山'])
})

test('배치와 강조 주석은 본문에서 빼고 목록에 남긴다', () => {
  const { text, removed, unresolved } = readAozora(
    file(
      '［＃ここから２字下げ、折り返して３字下げ］\n「ねむれ」\n［＃ここで字下げ終わり］\n［＃改ページ］\n' +
        'それは※［＃「特のへん＋廴＋聿」、第3水準1-87-71］［＃「※［＃「特のへん＋廴＋聿」、第3水準1-87-71］」に傍点］で［＃傍点］山［＃傍点終わり］だ［＃「だ」は底本では「た」］。［＃地付き］終［＃「終」はママ］',
    ),
  )
  expect(text).toBe('「ねむれ」\nそれは犍で山だ。終')
  expect(unresolved).toEqual([])
  expect(removed.map((r) => r.kind)).toEqual(['layout', 'layout', 'layout', 'style', 'style', 'style', 'memo', 'layout', 'memo'])
  expect(removed[0].start).toBe(0)
  expect(removed[2].start).toBe(6)
})

test('장 제목은 본문에서 빼고 시작하는 자리를 기억한다', () => {
  const { text, headings } = readAozora(
    file(
      '［＃８字下げ］一［＃「一」は中見出し］\n\n　山。\n\n［＃ここから大見出し］\n第二章\n［＃ここで大見出し終わり］\n　川。\n' +
        '［＃中見出し］三《さん》［＃中見出し終わり］\n　海。\n四［＃「四」は同行中見出し］　空。',
    ),
  )
  expect(text).toBe('　山。\n　川。\n　海。\n四　空。')
  expect(headings).toEqual([
    { start: 0, title: '一' },
    { start: 4, title: '第二章' },
    { start: 8, title: '三' },
  ])
})

test('｜가 없으면 바로 앞의 같은 종류 글자에 후리가나를 붙인다', () => {
  const read = (body: string) => readAozora(file(body)).rubies.map((r) => [r.base, r.reading])
  expect(read('この人々《ひとびと》と一ヶ月《いっかげつ》、〆切《しめきり》')).toEqual([
    ['人々', 'ひとびと'],
    ['一ヶ月', 'いっかげつ'],
    ['〆切', 'しめきり'],
  ])
  expect(read('あのコーヒー《珈琲》とＡＢＣ《エービーシー》')).toEqual([
    ['コーヒー', '珈琲'],
    ['ＡＢＣ', 'エービーシー'],
  ])
})

test('짝이 맞지 않는 기호를 지우지 않는다', () => {
  const body = '、《あ》山《やま\n川》と｜海\n空［＃閉じない'
  const { text, unresolved } = readAozora(file(body))
  expect(text).toBe(body)
  expect(unresolved.map((u) => u.note)).toEqual(['《あ》', '《', '》', '｜', '［＃閉じない'])
})

test('반복 기호를 한 벌의 글자로 바꾼다', () => {
  expect(readAozora(file('いよ／＼、さま／″＼')).text).toBe('いよ〳〵、さま〴〵')
})

test('기호 설명이 없는 파일은 첫 빈 줄까지를 제목과 작가로 본다', () => {
  const whole = readAozora('がちょうの　たんじょうび\r\n新美南吉\r\n\r\n\r\n　ある　ひ。\r\n\r\n\r\n底本：「本」\r\n')
  expect(whole.header).toEqual(['がちょうの　たんじょうび', '新美南吉'])
  expect(whole.text).toBe('　ある　ひ。')
})

test('본문만 붙여 넣으면 첫 문단을 지키고, 본문 속 구분선에서 글이 사라지지 않는다', () => {
  expect(readAozora('　山。\n\n　川。')).toMatchObject({ header: [], text: '　山。\n　川。' })
  const line = '-'.repeat(30)
  expect(readAozora(file(`\u3000山。\n${line}\n\u3000川。`)).text).toBe(`\u3000山。\n${line}\n\u3000川。`)
})

test('잇달아 나온 후리가나는 앞 후리가나가 끝난 곳부터 붙는다', () => {
  const { rubies } = readAozora('或朝《あるあさ》洞穴《ほらあな》から')
  expect(rubies).toEqual([
    { start: 0, base: '或朝', reading: 'あるあさ' },
    { start: 2, base: '洞穴', reading: 'ほらあな' },
  ])
})

test('목록의 자리로 원문 파일에서 그 주석을 찾을 수 있다', () => {
  const raw = file('　山《やま》》。\n［＃改ページ］\n※［＃「特のへん＋廴＋聿」、第3水準1-87-71］［＃「山」の左に「やま」のルビ］').replace(/\r\n/g, '\n')
  const { unresolved, replaced, removed } = readAozora(raw)
  const marks = [...unresolved, ...replaced, ...removed]
  expect(marks).toHaveLength(4)
  for (const { at, note } of marks) expect(raw.slice(at, at + note.length)).toBe(note)
  // 머리말의 기호 설명이 아니라 본문의 자리다
  expect(raw.slice(0, unresolved[0].at)).toContain('　山《やま》')
  const plain = '題\n作者\n\n本文》。\n\n底本：「本」'
  expect(plain.slice(readAozora(plain).unresolved[0].at)).toMatch(/^》。/)
})

test('저본과 입력자 정보를 읽는다', () => {
  const footer = [
    '底本：「新美南吉童話集」岩波文庫、岩波書店',
    '　　　1996（平成8）年7月16日第1刷発行',
    '底本の親本：「校定　全集」大日本図書',
    '入力：大野晋',
    '校正：伊藤祥',
    '1999年3月2日公開',
    '2011年4月27日修正',
    '青空文庫作成ファイル：',
  ].join('\r\n')
  expect(readCredits(`題\r\n作者\r\n\r\n本文\r\n\r\n${footer}\r\n`)).toEqual({
    library: '青空文庫',
    base_book: '「新美南吉童話集」岩波文庫、岩波書店、1996（平成8）年7月16日第1刷発行',
    parent_book: '「校定　全集」大日本図書',
    input_by: '大野晋',
    proofread_by: '伊藤祥',
    published_on: '1999-03-02',
    revised_on: '2011-04-27',
  })
  expect(readCredits('本文だけ')).toEqual({})
})
