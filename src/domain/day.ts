const pad = (n: number) => String(n).padStart(2, '0')

/** 읽은 날(YYYY-MM-DD). 기기 현지 시각 새벽 4시에 날이 바뀐다 */
export function readingDay(now = new Date()): string {
  // 시간을 빼지 않고 날짜를 옮긴다. 서머타임이 바뀌는 날에도 4시가 기준이 된다.
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getHours() < 4 ? 1 : 0))
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`
}

/** 그날이 든 주의 월요일부터 일요일까지 */
export function weekOf(day: string): string[] {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7))
  return Array.from({ length: 7 }, () => {
    const text = date.toISOString().slice(0, 10)
    date.setUTCDate(date.getUTCDate() + 1)
    return text
  })
}
