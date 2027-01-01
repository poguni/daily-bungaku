import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { EmptyState } from '../../components/EmptyState.tsx'
import { type BungakuDb, useDb } from '../../data/db.ts'
import { loadWork } from '../../data/records.ts'
import { saveWork } from '../../data/works.ts'
import { readPreferences } from '../../domain/preferences.ts'
import { nextEpisodeNo, wordKey } from '../../domain/reading.ts'
import { Reader } from './Reader.tsx'

async function loadReader(db: BungakuDb, workId: string) {
  const [{ work, episodes, progress, completed }, glosses, known, settings] = await Promise.all([
    loadWork(db, workId),
    db.glosses.where('work_id').equals(workId).toArray(),
    db.known_words.toArray(),
    db.settings.get('me'),
  ])
  return {
    work,
    episodes,
    glosses: new Map(glosses.map((g) => [g.id, g])),
    known: new Set(known.filter((w) => w.is_known).map(wordKey)),
    preferences: readPreferences(settings?.preferences),
    positions: new Map(progress.map((p) => [p.episode_id, p.last_sentence_id])),
    completed,
  }
}
export type ReaderData = Awaited<ReturnType<typeof loadReader>>

export function ReaderPage() {
  const { workId = '', episodeNo } = useParams()
  const db = useDb()
  const data = useLiveQuery(() => loadReader(db, workId), [db, workId])
  const [sync, setSync] = useState<'loading' | 'done' | 'failed'>('loading')
  const [attempt, setAttempt] = useState(0)

  // 기기에 있으면 바로 보여 주고, 새 내용이 있는지는 뒤에서 확인한다
  useEffect(() => {
    let active = true
    saveWork(db, workId).then(
      () => active && setSync('done'),
      () => active && setSync('failed'),
    )
    return () => {
      active = false
    }
  }, [db, workId, attempt])

  if (data?.work && data.episodes.length > 0) {
    const no = episodeNo ? Number(episodeNo) : nextEpisodeNo(data.episodes, data.completed)
    const episode = data.episodes.find((e) => e.episode_no === no)
    if (episode) return <Reader key={episode.id} work={data.work} episode={episode} data={data} />
  }
  if (!data || sync === 'loading') {
    return (
      <div className="pg wait">
        <p role="status">불러오는 중입니다.</p>
      </div>
    )
  }
  if (sync === 'failed') {
    return (
      <div className="pg">
        <section className="tile empty">
          <p>작품을 불러오지 못했습니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.</p>
          <button
            type="button"
            className="btn big"
            onClick={() => {
              setSync('loading')
              setAttempt(attempt + 1)
            }}
          >
            다시 시도
          </button>
        </section>
      </div>
    )
  }
  return (
    <div className="pg">
      <EmptyState message="이 회차를 찾을 수 없습니다." to="/library" action="서재로" />
    </div>
  )
}
