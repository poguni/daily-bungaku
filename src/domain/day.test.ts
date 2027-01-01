import { afterEach, expect, test, vi } from 'vitest'
import { readingDay, weekOf } from './day.ts'

afterEach(() => void vi.unstubAllEnvs())

test('새벽 4시에 날이 바뀐다', () => {
  expect(readingDay(new Date(2027, 0, 2, 3, 59, 59))).toBe('2027-01-01')
  expect(readingDay(new Date(2027, 0, 2, 4, 0))).toBe('2027-01-02')
  expect(readingDay(new Date(2027, 0, 2, 23, 59))).toBe('2027-01-02')
})

test('달과 해가 바뀌는 새벽도 전날로 본다', () => {
  expect(readingDay(new Date(2027, 0, 1, 0, 30))).toBe('2026-12-31')
  expect(readingDay(new Date(2028, 2, 1, 3, 0))).toBe('2028-02-29')
})

test('기기가 있는 곳의 시각을 따른다', () => {
  const moment = new Date('2027-01-01T18:30:00Z')
  vi.stubEnv('TZ', 'Asia/Seoul')
  expect(readingDay(moment)).toBe('2027-01-01') // 2일 03:30
  vi.stubEnv('TZ', 'Pacific/Auckland')
  expect(readingDay(moment)).toBe('2027-01-02') // 2일 07:30
  vi.stubEnv('TZ', 'America/New_York')
  expect(readingDay(moment)).toBe('2027-01-01') // 1일 13:30
})

test('서머타임이 시작하는 날에도 4시가 기준이다', () => {
  vi.stubEnv('TZ', 'America/New_York')
  expect(readingDay(new Date(2027, 2, 14, 3, 30))).toBe('2027-03-13')
  expect(readingDay(new Date(2027, 2, 14, 4, 0))).toBe('2027-03-14')
})

test('한 주는 월요일에 시작한다', () => {
  const week = ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']
  expect(weekOf('2026-12-28')).toEqual(week)
  expect(weekOf('2027-01-01')).toEqual(week)
  expect(weekOf('2027-01-03')).toEqual(week)
  expect(weekOf('2027-01-04')[0]).toBe('2027-01-04')
})
