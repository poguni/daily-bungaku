import { expect, test } from 'vitest'
import html from '../../index.html?raw'
import { DEFAULT_THEME, THEMES, type ThemeId } from './themes.ts'

// index.html의 첫 화면 스크립트를 실행해 적용된 테마와 주소창 색을 돌려준다
function boot(getItem: () => string | null) {
  const script = html.match(/<script>([\s\S]*?)<\/script>/)![1]
  const meta = { content: '' }
  const documentElement = { dataset: { theme: '' } }
  new Function('document', 'localStorage', script)(
    { documentElement, querySelector: () => meta },
    { getItem },
  )
  return { theme: documentElement.dataset.theme, color: meta.content }
}

test.each<[string, () => string | null, ThemeId]>([
  ['처음 실행', () => null, DEFAULT_THEME],
  ['밤기차 저장', () => 'night', 'night'],
  ['연못 저장', () => 'pond', 'pond'],
  ['잘못된 값', () => 'forest', DEFAULT_THEME],
  ['저장소가 막힘', () => { throw new Error('blocked') }, DEFAULT_THEME],
])('첫 화면 테마: %s', (_, getItem, expected) => {
  expect(boot(getItem)).toEqual({ theme: expected, color: THEMES[expected].themeColor })
})
