import { AuthRetryableFetchError } from '@supabase/supabase-js'
import { beforeEach, expect, test, vi } from 'vitest'
import { cacheMember, checkMember, type Member, readCachedMember } from './member.ts'

const server = vi.hoisted(() => ({ session: {} as unknown, role: {} as unknown }))
vi.mock('./supabase.ts', () => {
  const query = { select: () => query, eq: () => query, maybeSingle: async () => server.role }
  return { supabase: { auth: { getSession: async () => server.session }, from: () => query } }
})

const me: Member = { userId: 'me', email: 'me@example.com', role: 'admin' }
const other: Member = { ...me, userId: 'other' }
const signedIn = { data: { session: { user: { id: 'me', email: 'me@example.com' } } }, error: null }
const offline = { data: { session: null }, error: new AuthRetryableFetchError('offline', 0) }
const failed = { data: null, error: { message: 'Failed to fetch' } }

beforeEach(() => {
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
    removeItem: (key: string) => store.delete(key),
  })
})

test('역할이 있으면 열고 기억한다', async () => {
  Object.assign(server, { session: signedIn, role: { data: { role: 'admin' }, error: null } })
  expect(await checkMember()).toEqual({ status: 'ready', member: me })
  expect(readCachedMember()).toEqual(me)
})

test('역할이 없으면 막고 기억을 지운다', async () => {
  cacheMember(me)
  Object.assign(server, { session: signedIn, role: { data: null, error: null } })
  expect(await checkMember()).toEqual({ status: 'noRole' })
  expect(readCachedMember()).toBeNull()
})

test('로그인이 없으면 기억을 지운다', async () => {
  cacheMember(me)
  server.session = { data: { session: null }, error: null }
  expect(await checkMember()).toEqual({ status: 'signedOut' })
  expect(readCachedMember()).toBeNull()
})

test('오프라인에서 로그인을 갱신하지 못하면 마지막 사용자로 연다', async () => {
  server.session = offline
  expect(await checkMember()).toEqual({ status: 'error' })
  cacheMember(me)
  expect(await checkMember()).toEqual({ status: 'ready', member: me })
})

test('역할을 확인하지 못하면 같은 사용자일 때만 연다', async () => {
  Object.assign(server, { session: signedIn, role: failed })
  cacheMember(other)
  expect(await checkMember()).toEqual({ status: 'error' })
  cacheMember(me)
  expect(await checkMember()).toEqual({ status: 'ready', member: me })
})
