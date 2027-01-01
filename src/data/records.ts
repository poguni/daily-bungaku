import { Dexie } from 'dexie'
import { readingDay } from '../domain/day.ts'
import type { Preferences } from '../domain/preferences.ts'
import type { BungakuDb } from './db.ts'

const now = () => new Date().toISOString()

/** 가장 최근 회독 */
export const latestReading = (db: BungakuDb, workId: string) =>
  db.readings.where('[work_id+round_no]').between([workId, Dexie.minKey], [workId, Dexie.maxKey]).last()

/** 작품과 지금 회독의 기록 */
export async function loadWork(db: BungakuDb, workId: string) {
  const [work, episodes, reading] = await Promise.all([
    db.works.get(workId),
    db.episodes.where('work_id').equals(workId).sortBy('episode_no'),
    latestReading(db, workId),
  ])
  const progress = reading ? await db.progress.where('reading_id').equals(reading.id).toArray() : []
  return {
    work,
    episodes,
    progress,
    completed: new Set(progress.filter((p) => p.completed_at).map((p) => p.episode_id)),
  }
}

/** 가장 최근에 읽은 작품. 기기에서 지워진 작품은 건너뛴다 */
export async function recentWorkId(db: BungakuDb) {
  const progress = await db.progress.toArray()
  progress.sort((a, b) => b.updated_at.localeCompare(a.updated_at))
  for (const { reading_id } of progress) {
    const reading = await db.readings.get(reading_id)
    if (reading && (await db.saved.get(reading.work_id))) return reading.work_id
  }
}

/** 회차를 마친다. 먼저 완료한 시각과 날짜를 지키고, 다음에 다시 읽을 때는 처음부터 열리게 한다 */
export function completeEpisode(db: BungakuDb, workId: string, episodeId: string) {
  return db.transaction('rw', db.readings, db.progress, async () => {
    const reading = await latestReading(db, workId)
    // 읽기 화면을 열 때 savePosition이 회독을 만든다
    if (!reading) throw new Error('읽기 시작 기록이 없습니다')
    const old = await db.progress.get([reading.id, episodeId])
    await db.progress.put({
      reading_id: reading.id,
      episode_id: episodeId,
      last_sentence_id: null,
      completed_at: old?.completed_at ?? now(),
      read_date: old?.read_date ?? readingDay(),
      updated_at: now(),
    })
  })
}

/** 읽던 문장을 기억한다. 처음 여는 작품이면 읽기를 시작한 것으로 기록한다 */
export function savePosition(db: BungakuDb, workId: string, episodeId: string, sentenceId: string) {
  return db.transaction('rw', db.readings, db.progress, async () => {
    let reading = await latestReading(db, workId)
    if (!reading) {
      reading = { id: crypto.randomUUID(), work_id: workId, round_no: 1, started_at: now(), completed_at: null }
      await db.readings.add(reading)
    }
    const old = await db.progress.get([reading.id, episodeId])
    await db.progress.put({
      reading_id: reading.id,
      episode_id: episodeId,
      completed_at: null,
      read_date: null,
      ...old,
      last_sentence_id: sentenceId,
      updated_at: now(),
    })
  })
}

export const setKnown = (db: BungakuDb, word: { base_form: string; reading: string }, is_known: boolean) =>
  db.known_words.put({ base_form: word.base_form, reading: word.reading, is_known, updated_at: now() })

export function updatePreferences(db: BungakuDb, change: Partial<Preferences>) {
  return db.transaction('rw', db.settings, async () => {
    const old = await db.settings.get('me')
    await db.settings.put({ id: 'me', preferences: { ...old?.preferences, ...change }, updated_at: now() })
  })
}
