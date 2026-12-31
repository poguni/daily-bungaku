/** 화면·학습 설정(PRD 8.3). 쓰는 단계에서 항목을 더한다 */
export interface Preferences {
  furigana: 'all' | 'unknown' | 'off'
  /** 0 작게, 1 보통, 2 크게 */
  fontSize: 0 | 1 | 2
}

/** 저장된 값을 읽는다. 없거나 모르는 값은 처음 상태로 본다 */
export function readPreferences(saved: Record<string, unknown> = {}): Preferences {
  const { furigana, fontSize } = saved
  return {
    furigana: furigana === 'unknown' || furigana === 'off' ? furigana : 'all',
    fontSize: fontSize === 0 || fontSize === 2 ? fontSize : 1,
  }
}
