import { Dexie } from 'dexie'
import type { Preferences } from '../domain/preferences.ts'
import type { BungakuDb } from './db.ts'

const now = () => new Date().toISOString()

/** 가장 최근 회독 */
export const latestReading = (db: BungakuDb, workId: string) =>
  db.readings.where('[work_id+round_no]').between([workId, Dexie.minKey], [workId, Dexie.maxKey]).last()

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
