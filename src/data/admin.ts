import type { Level } from '../domain/content.ts'
import type { Work } from './db.ts'
import { supabase } from './supabase.ts'

// 관리 화면은 기기 저장소를 거치지 않고 Supabase를 바로 읽고 쓴다. 쓰기 권한은 RLS가 확인한다.

export interface WorkRow extends Pick<Work, 'id' | 'title_ja' | 'title_ko' | 'author_ko' | 'level' | 'status'> {
  episodes: { char_count: number }[]
}

/** 편집 화면에서 고치는 작품 정보와 원문 */
export interface WorkDraft {
  title_ja: string
  title_reading: string
  title_ko: string
  intro_ko: string
  author: string
  author_ko: string
  author_intro_ko: string
  author_death_year: number | null
  level: Level
  text_type: 'original' | 'adapted'
  change_note_ko: string
  source_info: Record<string, string>
  copyright_check: Record<string, unknown>
  source_text: string
}

const DRAFT_COLUMNS =
  'title_ja, title_reading, title_ko, intro_ko, author, author_ko, author_intro_ko, author_death_year, level, text_type, change_note_ko, source_info'

export async function listWorks() {
  const { data, error } = await supabase
    .from('bungaku_works')
    .select('id, title_ja, title_ko, author_ko, level, status, episodes:bungaku_episodes(char_count)')
    .order('created_at')
    .returns<WorkRow[]>()
  if (error) throw error
  return data
}

/** 작품과 원문, 이미 등록한 회차의 본문. 없는 작품이면 null */
export async function loadDraft(workId: string): Promise<{ draft: WorkDraft; registered: string } | null> {
  const [work, source, episodes] = await Promise.all([
    supabase.from('bungaku_works').select(DRAFT_COLUMNS).eq('id', workId).returns<Omit<WorkDraft, 'source_text' | 'copyright_check'>[]>(),
    supabase.from('bungaku_work_sources').select('source_text, copyright_check').eq('work_id', workId).returns<Partial<Pick<WorkDraft, 'source_text' | 'copyright_check'>>[]>(),
    supabase
      .from('bungaku_episodes')
      .select('sentences:bungaku_sentences(position, text_ja)')
      .eq('work_id', workId)
      .order('episode_no')
      .returns<{ sentences: { position: number; text_ja: string }[] }[]>(),
  ])
  const error = work.error ?? source.error ?? episodes.error
  if (error) throw error
  if (!work.data![0]) return null
  return {
    draft: { source_text: '', copyright_check: {}, ...work.data![0], ...source.data![0] },
    registered: episodes
      .data!.flatMap((e) => e.sentences.sort((a, b) => a.position - b.position).map((s) => s.text_ja))
      .join(''),
  }
}

/** 새 작품은 작성 중(draft)으로 만들어진다. 같은 id로 다시 불러도 되므로 도중에 끊기면 다시 저장하면 된다 */
export async function saveDraft(id: string, { source_text, copyright_check, ...work }: WorkDraft) {
  const saved = await supabase.from('bungaku_works').upsert({ id, ...work })
  if (saved.error) throw saved.error
  // 검수 기록(review_info)은 보내지 않으면 그대로 남는다
  const source = await supabase.from('bungaku_work_sources').upsert({ work_id: id, source_text, copyright_check })
  if (source.error) throw source.error
}
