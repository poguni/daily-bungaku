import type { Token } from './content.ts'

export interface Piece {
  token: Token
  /** 단어 바로 뒤의 문장 부호. 다음 줄 첫머리로 가지 않게 단어와 묶는다 */
  tail: string
}

/** 문장의 단어를 화면에 그릴 조각으로 묶는다. 문단 끝의 줄바꿈은 뺀다 */
export function toPieces(tokens: Token[]): Piece[] {
  const pieces: Piece[] = []
  for (const token of tokens) {
    if (token.s === '\n') continue
    const last = pieces.at(-1)
    if (last?.token.g && /^[、。，．！？…」』）]+$/.test(token.s)) last.tail += token.s
    else pieces.push({ token, tail: '' })
  }
  return pieces
}

/** "알아요" 표시를 구분하는 값. 뜻이 달라도 기본형과 읽는 법이 같으면 같은 단어다 */
export const wordKey = (word: { base_form: string; reading: string }) => `${word.base_form}\t${word.reading}`

/** 긴 작품의 회차 목록을 줄인다. 지금 회차가 되도록 가운데에 온다 */
export function around<T extends { episode_no: number }>(episodes: T[], no: number, count = 5): T[] {
  const index = episodes.findIndex((e) => e.episode_no === no)
  const start = Math.max(0, Math.min(index - Math.floor(count / 2), episodes.length - count))
  return episodes.slice(start, start + count)
}

/** 이어서 읽을 회차: 아직 마치지 않은 첫 회차. 모두 마쳤으면 1회 */
export const nextEpisodeNo = (episodes: { id: string; episode_no: number }[], completed: Set<string>) =>
  (episodes.find((e) => !completed.has(e.id)) ?? episodes[0])?.episode_no
