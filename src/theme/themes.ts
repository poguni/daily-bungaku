import { useSyncExternalStore } from 'react'

// themeColor는 index.html의 첫 화면 스크립트에도 같은 값이 있다(themes.test.ts에서 비교).
export const THEMES = {
  night: { label: '밤기차', description: '불 켜진 객실에서 한 정거장씩', themeColor: '#0b1130' },
  pond: { label: '연못', description: '한 쪽 읽을 때마다 피는 연꽃', themeColor: '#dcefe8' },
} as const
export type ThemeId = keyof typeof THEMES
export const DEFAULT_THEME: ThemeId = 'night'

const listeners = new Set<() => void>()

// 화면에 적용하고 기기에 저장한다. 계정 설정 저장은 부르는 쪽에서 이어서 처리한다.
export function applyTheme(id: ThemeId) {
  document.documentElement.dataset.theme = id
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEMES[id].themeColor)
  try {
    localStorage.setItem('bungaku-theme', id)
  } catch {
    // 저장이 막혀도 화면은 바꾼다
  }
  listeners.forEach((notify) => notify())
}

export function useTheme(): ThemeId {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify)
      return () => listeners.delete(notify)
    },
    () => (document.documentElement.dataset.theme === 'pond' ? 'pond' : 'night'),
    () => DEFAULT_THEME,
  )
}
