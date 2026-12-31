import type { BungakuDb, Work } from './db.ts'
import type { Episode, Gloss } from '../domain/content.ts'
import { supabase } from './supabase.ts'

const WORK_COLUMNS =
  'id, title_ja, title_reading, title_ko, intro_ko, author, author_ko, level, characters, status, content_version'

/** 볼 수 있는 작품의 목록을 받아 저장한다. 서버에서 내려간 작품은 기기에서도 지운다(읽은 기록은 남는다) */
export async function syncWorks(db: BungakuDb) {
  const { data, error } = await supabase.from('bungaku_works').select(WORK_COLUMNS).order('created_at').returns<Work[]>()
  if (error) throw error
  const ids = data.map((work) => work.id)
  await db.transaction('rw', db.works, db.episodes, db.glosses, db.saved, async () => {
    await db.works.bulkPut(data)
    await db.works.where('id').noneOf(ids).delete()
    await db.episodes.where('work_id').noneOf(ids).delete()
    await db.glosses.where('work_id').noneOf(ids).delete()
    await db.saved.where('work_id').noneOf(ids).delete()
  })
}

/** 작품의 전체 회차를 기기에 저장한다. 이미 있으면 버전이 바뀌었을 때만 다시 받는다 */
export async function saveWork(db: BungakuDb, workId: string) {
  // 목록(버전)을 먼저 받는다. 받는 도중에 내용이 바뀌면 다음에 버전이 달라 다시 받는다.
  await syncWorks(db)
  const work = await db.works.get(workId)
  const saved = await db.saved.get(workId)
  if (!work || saved?.content_version === work.content_version) return

  const [episodes, glosses] = await Promise.all([
    supabase
      .from('bungaku_episodes')
      .select(
        'id, work_id, episode_no, title_ko, headline_ko, quote_ja, recap_ko, sentences:bungaku_sentences(id, position, text_ja, tokens, translation_ko)',
      )
      .eq('work_id', workId)
      .order('episode_no')
      .returns<(Episode & { work_id: string })[]>(),
    supabase
      .from('bungaku_glosses')
      .select('id, work_id, base_form, reading, meaning_ko, note_ko, modern_form, kind')
      .eq('work_id', workId)
      .returns<(Gloss & { work_id: string })[]>(),
  ])
  if (episodes.error) throw episodes.error
  if (glosses.error) throw glosses.error
  for (const episode of episodes.data) episode.sentences.sort((a, b) => a.position - b.position)

  await db.transaction('rw', db.episodes, db.glosses, db.saved, async () => {
    await db.episodes.where('work_id').equals(workId).delete()
    await db.glosses.where('work_id').equals(workId).delete()
    await db.episodes.bulkAdd(episodes.data)
    await db.glosses.bulkAdd(glosses.data)
    await db.saved.put({ work_id: workId, content_version: work.content_version })
  })
}
