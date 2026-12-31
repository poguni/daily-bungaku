export interface Ruby {
  start: number
  base: string
  reading: string
}

// 원문에 그림으로 들어 있는 글자. JIS X 0213 번호로 찾는다.
const GAIJI: Record<string, string> = { '1-87-71': '犍' }

const RUBY = /｜([^《｜]+)《([^》]+)》|([\p{Script=Han}々]+)《([^》]+)》/gu

/**
 * 아오조라 문고 텍스트 파일에서 본문과 후리가나를 꺼낸다.
 * 문단은 줄바꿈으로 구분하고 제목 줄과 빈 줄은 뺀다. 모르는 주석은 지우지 않고 본문에 남긴다.
 */
export function readAozora(file: string): { text: string; rubies: Ruby[] } {
  const body = file.replace(/\r/g, '').split(/^-{10,}$/m).at(-1)!.split(/^底本：/m)[0]
  const marked = body
    .split('\n')
    .filter((line) => line.trim() !== '' && !/［＃「[^」]+」は[大中小]見出し］$/.test(line))
    .join('\n')
    .replace(/※［＃[^］]*?(\d-\d+-\d+)］/g, (note, code: string) => GAIJI[code] ?? note)

  const rubies: Ruby[] = []
  let text = ''
  let end = 0
  for (const match of marked.matchAll(RUBY)) {
    const base = match[1] ?? match[3]
    text += marked.slice(end, match.index)
    rubies.push({ start: text.length, base, reading: match[2] ?? match[4] })
    text += base
    end = match.index + match[0].length
  }
  return { text: text + marked.slice(end), rubies }
}
