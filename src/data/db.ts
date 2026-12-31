import { Dexie, type EntityTable, type Table } from 'dexie'
import { useMember } from '../app/memberContext.ts'
import type { Episode, Gloss, Level } from '../domain/content.ts'

export interface Work {
  id: string
  title_ja: string
  title_reading: string
  title_ko: string
  intro_ko: string
  author: string
  author_ko: string
  level: Level
  characters: { name_ja: string; reading: string; name_ko: string; desc_ko: string; from_episode: number }[]
  status: 'draft' | 'in_review' | 'ready' | 'public'
  content_version: number
}

export interface Reading {
  id: string
  work_id: string
  round_no: number
  started_at: string
  completed_at: string | null
}

export interface Progress {
  reading_id: string
  episode_id: string
  last_sentence_id: string | null
  completed_at: string | null
  read_date: string | null
  updated_at: string
}

export interface KnownWord {
  base_form: string
  reading: string
  is_known: boolean
  updated_at: string
}

// 화면은 늘 이 저장소를 읽는다. 기록의 열 이름은 Supabase 테이블과 같다.
export type BungakuDb = Dexie & {
  works: EntityTable<Work, 'id'>
  episodes: EntityTable<Episode & { work_id: string }, 'id'>
  glosses: EntityTable<Gloss & { work_id: string }, 'id'>
  /** 전체 회차를 기기에 저장한 작품과 그때의 버전 */
  saved: EntityTable<{ work_id: string; content_version: number }, 'work_id'>
  readings: EntityTable<Reading, 'id'>
  progress: Table<Progress, [string, string]>
  known_words: Table<KnownWord, [string, string]>
  /** 한 줄만 쓴다(id는 'me') */
  settings: EntityTable<{ id: 'me'; preferences: Record<string, unknown>; updated_at: string }, 'id'>
}

const opened = new Map<string, BungakuDb>()

/** 사용자마다 저장소를 나눈다. 다른 계정으로 로그인해도 기록이 섞이지 않는다 */
export function openDb(userId: string): BungakuDb {
  let db = opened.get(userId)
  if (!db) {
    db = new Dexie(`bungaku-db-${userId}`) as BungakuDb
    db.version(1).stores({
      works: 'id',
      episodes: 'id, work_id',
      glosses: 'id, work_id',
      saved: 'work_id',
      readings: 'id, &[work_id+round_no]',
      progress: '[reading_id+episode_id]',
      known_words: '[base_form+reading]',
      settings: 'id',
    })
    opened.set(userId, db)
  }
  return db
}

export const useDb = () => openDb(useMember().userId)
