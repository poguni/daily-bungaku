import 'fake-indexeddb/auto'
import { afterEach, expect, test, vi } from 'vitest'
import { openDb } from './db.ts'
import { completeEpisode, latestReading, loadWork, recentWorkId, savePosition, setKnown, updatePreferences } from './records.ts'
import { saveWork, syncWorks } from './works.ts'

const server = vi.hoisted(() => ({ tables: {} as Record<string, unknown[]>, error: null as Error | null, calls: [] as string[] }))
vi.mock('./supabase.ts', () => ({
  supabase: {
    from: (table: string) => {
      server.calls.push(table)
      const query = {
        select: () => query,
        eq: () => query,
        order: () => query,
        returns: async () =>
          server.error ? { data: null, error: server.error } : { data: structuredClone(server.tables[table]), error: null },
      }
      return query
    },
  },
}))

afterEach(() => void vi.useRealTimers())

let users = 0
const newDb = () => openDb(`user-${++users}`)
const sentence = (position: number) => ({ id: `s${position}`, position, text_ja: '', tokens: [], translation_ko: '' })
const serve = (content_version: number) => {
  server.error = null
  server.calls = []
  server.tables = {
    bungaku_works: [{ id: 'w1', content_version }],
    bungaku_episodes: [{ id: 'e1', work_id: 'w1', episode_no: 1, sentences: [sentence(2), sentence(1)] }],
    bungaku_glosses: [{ id: `g${content_version}`, work_id: 'w1' }],
  }
}

test('읽던 위치를 저장하면 회독을 한 번만 만든다', async () => {
  const db = newDb()
  await Promise.all([savePosition(db, 'w1', 'e1', 's1'), savePosition(db, 'w1', 'e1', 's2')])
  await savePosition(db, 'w1', 'e2', 's9')
  expect(await db.readings.count()).toBe(1)
  const reading = await latestReading(db, 'w1')
  expect(await db.progress.get([reading!.id, 'e1'])).toMatchObject({ last_sentence_id: 's2', completed_at: null })
})

test('위치를 다시 저장해도 완료 기록은 남는다', async () => {
  const db = newDb()
  await savePosition(db, 'w1', 'e1', 's1')
  const { id } = (await latestReading(db, 'w1'))!
  await db.progress.update([id, 'e1'], { completed_at: '2027-01-01', read_date: '2027-01-01' })
  await savePosition(db, 'w1', 'e1', 's2')
  expect(await db.progress.get([id, 'e1'])).toMatchObject({ last_sentence_id: 's2', completed_at: '2027-01-01' })
})

test('새벽에 마치면 전날 기록이 되고, 다시 마쳐도 처음 기록을 지킨다', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2027, 0, 2, 3, 59) })
  const db = newDb()
  await savePosition(db, 'w1', 'e1', 's2')
  await completeEpisode(db, 'w1', 'e1')
  const { id } = (await latestReading(db, 'w1'))!
  const first = (await db.progress.get([id, 'e1']))!
  expect(first).toMatchObject({ read_date: '2027-01-01', last_sentence_id: null })

  vi.setSystemTime(new Date(2027, 0, 2, 4, 0))
  await completeEpisode(db, 'w1', 'e1')
  expect(await db.progress.get([id, 'e1'])).toMatchObject({ read_date: '2027-01-01', completed_at: first.completed_at })
  await savePosition(db, 'w1', 'e2', 's9')
  await completeEpisode(db, 'w1', 'e2')
  expect(await db.progress.get([id, 'e2'])).toMatchObject({ read_date: '2027-01-02' })
  expect((await loadWork(db, 'w1')).completed).toEqual(new Set(['e1', 'e2']))
})

test('가장 최근에 읽은 작품을 찾고, 기기에 없는 작품은 건너뛴다', async () => {
  const db = newDb()
  expect(await recentWorkId(db)).toBeUndefined()
  await db.saved.bulkPut(['w1', 'w2'].map((work_id) => ({ work_id, content_version: 1 })))
  vi.useFakeTimers({ toFake: ['Date'] })
  for (const [i, work] of ['w1', 'w2', 'w3'].entries()) {
    vi.setSystemTime(new Date(2027, 0, 1 + i))
    await savePosition(db, work, `${work}-e1`, 's1')
  }
  expect(await recentWorkId(db)).toBe('w2')
  vi.setSystemTime(new Date(2027, 0, 9))
  await savePosition(db, 'w1', 'w1-e1', 's2')
  expect(await recentWorkId(db)).toBe('w1')
})

test('사용자마다 기록이 나뉜다', async () => {
  const [mine, yours] = [newDb(), newDb()]
  await setKnown(mine, { base_form: '山', reading: 'やま' }, true)
  expect(await mine.known_words.count()).toBe(1)
  expect(await yours.known_words.count()).toBe(0)
})

test('설정은 바꾼 항목만 고친다', async () => {
  const db = newDb()
  await updatePreferences(db, { furigana: 'off' })
  await updatePreferences(db, { fontSize: 2 })
  expect((await db.settings.get('me'))?.preferences).toEqual({ furigana: 'off', fontSize: 2 })
})

test('작품을 문장 순서대로 저장하고, 버전이 같으면 다시 받지 않는다', async () => {
  const db = newDb()
  serve(1)
  await saveWork(db, 'w1')
  expect((await db.episodes.get('e1'))?.sentences.map((s) => s.position)).toEqual([1, 2])
  server.calls = []
  await saveWork(db, 'w1')
  expect(server.calls).toEqual(['bungaku_works'])
})

test('버전이 바뀌면 옛 내용을 지우고 다시 받는다', async () => {
  const db = newDb()
  serve(1)
  await saveWork(db, 'w1')
  serve(2)
  await saveWork(db, 'w1')
  expect((await db.glosses.toArray()).map((g) => g.id)).toEqual(['g2'])
})

test('받지 못하면 저장한 작품을 그대로 둔다', async () => {
  const db = newDb()
  serve(1)
  await saveWork(db, 'w1')
  server.error = new Error('offline')
  await expect(saveWork(db, 'w1')).rejects.toThrow('offline')
  expect(await db.episodes.count()).toBe(1)
})

test('서버에서 내려간 작품은 지우고 읽은 기록은 남긴다', async () => {
  const db = newDb()
  serve(1)
  await saveWork(db, 'w1')
  await savePosition(db, 'w1', 'e1', 's1')
  server.tables.bungaku_works = []
  await syncWorks(db)
  expect([await db.works.count(), await db.episodes.count(), await db.glosses.count()]).toEqual([0, 0, 0])
  expect(await db.readings.count()).toBe(1)
})
