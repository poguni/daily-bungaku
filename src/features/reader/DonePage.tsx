import { useLiveQuery } from 'dexie-react-hooks'
import { Link, Navigate, useParams } from 'react-router'
import { EpisodeRoute } from '../../components/EpisodeRoute.tsx'
import { useDb } from '../../data/db.ts'
import { loadWork } from '../../data/records.ts'
import { nextEpisodeNo } from '../../domain/reading.ts'
import { SceneArt } from '../../theme/SceneArt.tsx'

// 회차 완료 화면. 작품 전체를 마친 화면(완독)은 5-2단계에서 만든다.
export function DonePage() {
  const { workId = '', episodeNo } = useParams()
  const db = useDb()
  const data = useLiveQuery(() => loadWork(db, workId), [db, workId])
  if (!data) return null

  const { episodes, completed } = data
  const episode = episodes.find((e) => e.episode_no === Number(episodeNo))
  if (!episode || !completed.has(episode.id)) return <Navigate to={`/reader/${workId}/${episodeNo}`} replace />

  const left = episodes.filter((e) => !completed.has(e.id)).length
  return (
    <div className="fin">
      <div className="finart">
        <SceneArt />
      </div>
      <div className="finc">
        <p className="tag">
          <b>제{episode.episode_no}회 완료</b>
        </p>
        <h1>오늘의 한 쪽, 잘 읽었습니다</h1>
        <p>
          {episodes.length}쪽 가운데 {episodes.length - left}쪽을 읽었습니다.{' '}
          {left > 0 ? `남은 쪽은 ${left}쪽입니다.` : '지금 올라온 쪽은 모두 읽었습니다.'}
        </p>
        <EpisodeRoute workId={workId} episodes={episodes} completed={completed} across />
        <div className="row">
          <Link className="btn big" to="/">
            홈으로
          </Link>
          {left > 0 && (
            <Link className="btn ghost big" to={`/reader/${workId}/${nextEpisodeNo(episodes, completed)}`}>
              한 쪽 더 읽기
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}
