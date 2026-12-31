import type { Token } from '../src/domain/content.ts'

/**
 * 손으로 적기 쉬운 단어 표기를 읽는다.
 * 단어는 |로 나누고, 한자 뒤에 [읽는 법], 끝에 #뜻풀이 이름을 붙인다. ¶는 문단 끝(줄바꿈).
 * 예: 御釈迦様[おしゃかさま]#oshaka|は|溢[あふ]れて#afureru
 */
export function parseTokens(line: string, gloss: (key: string) => { id: string; base_form: string }): Token[] {
  return line.split('|').map((part) => {
    const [marked, key] = part.replace('¶', '\n').split('#')
    const f = [...marked.matchAll(/([\p{Script=Han}々]+)\[([^\]]*)\]|([^[\]\p{Script=Han}々]+|[\p{Script=Han}々]+)/gu)].map(
      (m): [string, string] => [m[1] ?? m[3], m[2] ?? ''],
    )
    const token: Token = { s: f.map(([s]) => s).join('') }
    if (f.some(([, r]) => r)) token.r = f.map(([s, r]) => r || s).join('')
    if (f.length > 1) token.f = f
    if (key) {
      const { id, base_form } = gloss(key)
      token.b = base_form
      token.g = id
    }
    return token
  })
}
