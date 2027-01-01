import { useSyncExternalStore } from 'react'
import { readingDay } from '../../domain/day.ts'

function subscribe(notify: () => void) {
  const timer = setInterval(notify, 60_000)
  document.addEventListener('visibilitychange', notify)
  return () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', notify)
  }
}

/** 오늘 날짜. 앱을 켜 둔 채 새벽 4시가 지나도 새 날로 바뀐다 */
export const useReadingDay = () => useSyncExternalStore(subscribe, readingDay, readingDay)
