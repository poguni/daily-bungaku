/** 화면·학습 설정(PRD 8.3). 쓰는 단계에서 항목을 더한다 */
export interface Preferences {
  theme: 'night' | 'pond'
  furigana: 'all' | 'unknown' | 'off'
  /** 0 작게, 1 보통, 2 크게 */
  fontSize: 0 | 1 | 2
  /** 0 좁게, 1 보통, 2 넓게 */
  lineSpacing: 0 | 1 | 2
}

export const FURIGANA = [['all', '전체'], ['unknown', '모르는 단어만'], ['off', '끄기']] as const
export const FONT_SIZES = [[0, '작게'], [1, '보통'], [2, '크게']] as const
export const LINE_SPACINGS = [[0, '좁게'], [1, '보통'], [2, '넓게']] as const

/** 저장된 값을 읽는다. 없거나 모르는 값은 처음 상태로 본다 */
export function readPreferences(saved: Record<string, unknown> = {}): Preferences {
  const { theme, furigana, fontSize, lineSpacing } = saved
  return {
    theme: theme === 'pond' ? 'pond' : 'night',
    furigana: furigana === 'unknown' || furigana === 'off' ? furigana : 'all',
    fontSize: fontSize === 0 || fontSize === 2 ? fontSize : 1,
    lineSpacing: lineSpacing === 0 || lineSpacing === 2 ? lineSpacing : 1,
  }
}
