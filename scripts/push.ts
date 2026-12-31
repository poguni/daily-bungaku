import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { isDeepStrictEqual } from 'node:util'
import { createClient } from '@supabase/supabase-js'
import { countChars, episodeText } from '../src/domain/content.ts'
import type { loadWork } from './work.ts'

async function ask(question: string, hidden = false) {
  process.stdout.write(question)
  const output = new Writable({
    write(chunk, _encoding, done) {
      if (!hidden) process.stdout.write(chunk)
      done()
    },
  })
  const prompt = createInterface({ input: process.stdin, output, terminal: true })
  const answer = await prompt.question('')
  prompt.close()
  if (hidden) process.stdout.write('\n')
  return answer
}

/**
 * 관리자 계정으로 등록한다. 쓰기 권한은 RLS가 확인하므로 비밀 키가 필요 없다.
 * id가 늘 같아서 도중에 끊기면 다시 실행하면 된다. 작품 상태는 바꾸지 않는다(처음에는 draft).
 */
export async function pushWork({ id: work_id, file, content }: ReturnType<typeof loadWork>) {
  const supabase = createClient(process.env.VITE_SUPABASE_URL!, process.env.VITE_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  })
  const email = (await ask('관리자 이메일: ')).trim()
  const password = await ask('비밀번호(화면에 보이지 않습니다): ', true)
  const { error: loginError } = await supabase.auth.signInWithPassword({ email, password })
  if (loginError) throw new Error(`로그인 오류: ${loginError.message}`)

  try {
    const save = async (table: string, rows: object | object[], onConflict = 'id') => {
      const { error } = await supabase.from(table).upsert(rows, { onConflict })
      if (error) throw new Error(`${table}: ${error.message}`)
    }
    const removeOthers = async (table: string, column: string, parent: string, ids: string[]) => {
      const { error } = await supabase.from(table).delete().eq(column, parent).not('id', 'in', `(${ids.join(',')})`)
      if (error) throw new Error(`${table}: ${error.message}`)
    }

    const { source_text, reading_fixes, episodes, glosses } = content
    const { data: old, error: oldError } = await supabase
      .from('bungaku_works')
      .select('content_version')
      .eq('id', work_id)
      .maybeSingle()
    if (oldError) throw new Error(`bungaku_works: ${oldError.message}`)
    await save('bungaku_works', { ...file.work, id: work_id })
    await save(
      'bungaku_work_sources',
      { work_id, source_text, copyright_check: file.copyright_check, review_info: { reading_fixes } },
      'work_id',
    )
    await save('bungaku_glosses', glosses.map((gloss) => ({ ...gloss, work_id })))
    for (const episode of episodes) {
      const { sentences, ...row } = episode
      await save('bungaku_episodes', { ...row, work_id, char_count: countChars(episodeText(episode)) })
      await save('bungaku_sentences', sentences.map((s) => ({ ...s, episode_id: row.id })))
      await removeOthers('bungaku_sentences', 'episode_id', row.id, sentences.map((s) => s.id))
    }
    await removeOthers('bungaku_glosses', 'work_id', work_id, glosses.map((g) => g.id))

    // 버전이 커져야 이미 저장한 기기가 다시 받는다. 내용을 모두 바꾼 뒤 마지막에 올린다.
    if (old) await save('bungaku_works', { ...file.work, id: work_id, content_version: old.content_version + 1 })

    // 저장된 값을 다시 읽어 보낸 값과 비교한다
    for (const { id, episode_no, sentences } of episodes) {
      const { data, error } = await supabase
        .from('bungaku_sentences')
        .select('id, position, text_ja, tokens, translation_ko')
        .eq('episode_id', id)
        .order('position')
      if (error) throw new Error(error.message)
      if (!isDeepStrictEqual(data, sentences)) throw new Error(`${episode_no}회: 저장된 문장이 보낸 것과 다릅니다.`)
    }
    const { count, error } = await supabase
      .from('bungaku_glosses')
      .select('id', { count: 'exact', head: true })
      .eq('work_id', work_id)
    if (error || count !== glosses.length) throw new Error('저장된 뜻풀이 수가 보낸 것과 다릅니다.')
    console.log('등록했고, 저장된 내용이 보낸 것과 같습니다.')
  } finally {
    await supabase.auth.signOut({ scope: 'local' })
  }
}
