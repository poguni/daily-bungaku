import { Link } from 'react-router'
import type { Episode } from '../domain/content.ts'
import { around, nextEpisodeNo } from '../domain/reading.ts'
import { EpisodeMark } from '../theme/EpisodeMark.tsx'

const LABELS = { done: '읽음', now: '오늘 읽을 차례', todo: '아직 읽지 않음' }

interface Props {
  workId: string
  episodes: Episode[]
  completed: Set<string>
  /** 지금 보고 있는 회차 */
  currentNo?: number
  /** 가로 목록. 다섯 회차까지만 보여 준다 */
  across?: boolean
}

// 회차 목록. 읽지 않은 회차의 제목은 줄거리를 미리 알리므로 감춘다.
export function EpisodeRoute({ workId, episodes, completed, currentNo, across = false }: Props) {
  const next = nextEpisodeNo(episodes, completed)
  return (
    <ol className={across ? 'route across' : 'route'}>
      {(across ? around(episodes, next ?? 1) : episodes).map(({ id, episode_no, title_ko }) => {
        const state = completed.has(id) ? 'done' : episode_no === next ? 'now' : 'todo'
        return (
          <li key={id} className={`ep ${state}`}>
            <Link
              to={`/reader/${workId}/${episode_no}`}
              aria-label={`제${episode_no}회 ${LABELS[state]}`}
              aria-current={episode_no === currentNo ? 'page' : undefined}
            >
              <EpisodeMark no={episode_no} />
              <span className="en">제{episode_no}회</span>
              <span className="et">{state === 'todo' ? '아직 넘기지 않은 쪽' : title_ko}</span>
            </Link>
          </li>
        )
      })}
    </ol>
  )
}
