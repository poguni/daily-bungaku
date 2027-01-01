import { useLiveQuery } from 'dexie-react-hooks'
import { type CSSProperties, useEffect } from 'react'
import { Link } from 'react-router'
import { EpisodeRoute } from '../../components/EpisodeRoute.tsx'
import { type BungakuDb, useDb, type Work } from '../../data/db.ts'
import { loadWork, recentWorkId } from '../../data/records.ts'
import { saveWork } from '../../data/works.ts'
import { weekOf } from '../../domain/day.ts'
import { nextEpisodeNo } from '../../domain/reading.ts'
import { SceneArt } from '../../theme/SceneArt.tsx'
import { useReadingDay } from './useReadingDay.ts'

async function loadHome(db: BungakuDb) {
  const workId = await recentWorkId(db)
  if (!workId) return { reading: null, readDays: new Set<string>() }
  const [{ work, episodes, progress, completed }, all] = await Promise.all([loadWork(db, workId), db.progress.toArray()])
  return {
    reading: work && episodes.length > 0 ? { work, episodes, progress, completed } : null,
    readDays: new Set(all.flatMap((p) => p.read_date ?? [])),
  }
}
type HomeData = Awaited<ReturnType<typeof loadHome>>
type Reading = NonNullable<HomeData['reading']>

export function HomePage() {
  const db = useDb()
  const today = useReadingDay()
  const data = useLiveQuery(() => loadHome(db), [db])
  const workId = data?.reading?.work.id

  // 새로 올라온 회차가 있으면 받아 둔다. 실패해도 저장한 내용을 그대로 보여 준다.
  useEffect(() => {
    if (workId) saveWork(db, workId).catch(() => {})
  }, [db, workId])

  return (
    <div className={data?.reading ? 'homeg' : 'homeg solo'}>
      <section className="hero" aria-label="오늘의 한 쪽">
        <SceneArt />
        {data?.reading && <TodayPage reading={data.reading} today={today} />}
        {data && !data.reading && (
          <div className="hc">
            <h1>하루에 한 쪽씩, 일본문학을 끝까지 읽습니다</h1>
            <p>서재에서 작품을 고르면 여기에서 이어 읽을 수 있습니다.</p>
            <Link className="btn big" to="/library">
              서재 보기
            </Link>
          </div>
        )}
      </section>
      {data?.reading && (
        <>
          <ProgressTile reading={data.reading} />
          <WeekTile today={today} readDays={data.readDays} />
        </>
      )}
    </div>
  )
}

const author = (work: Work) => (
  <span className="by">
    <span lang="ja">{work.author}</span>
    <br />
    {work.author_ko}
  </span>
)

function TodayPage({ reading: { work, episodes, progress, completed }, today }: { reading: Reading; today: string }) {
  const nextNo = nextEpisodeNo(episodes, completed)
  const next = episodes.find((e) => e.episode_no === nextNo && !completed.has(e.id))
  const readToday = progress.some((p) => p.read_date === today)
  const last = progress
    .filter((p) => p.completed_at)
    .sort((a, b) => a.completed_at!.localeCompare(b.completed_at!))
    .at(-1)
  const lastNo = episodes.find((e) => e.id === last?.episode_id)?.episode_no ?? 1

  return (
    <>
      <p className="vt" lang="ja" style={{ '--letters': work.title_ja.length } as CSSProperties}>
        {work.title_ja}
      </p>
      <div className="hc">
        <p className="tag">
          <b>오늘의 한 쪽</b>
          <span>{work.level} 수준(추정)</span>
        </p>
        {next && !readToday ? (
          <>
            <h1>{next.headline_ko}</h1>
            <p className="ex" lang="ja">
              {next.quote_ja}
            </p>
            <div className="row">
              <Link className="btn big" to={`/reader/${work.id}/${next.episode_no}`}>
                제{next.episode_no}회 읽기
              </Link>
              {author(work)}
            </div>
          </>
        ) : (
          <>
            <h1>{readToday ? '오늘의 한 쪽을 다 읽었습니다' : '지금 올라온 쪽을 모두 읽었습니다'}</h1>
            <p>{next ? '다음 이야기는 내일 이어집니다.' : '새 쪽이 올라오면 여기에서 이어집니다.'}</p>
            <div className="row">
              {next ? (
                <Link className="btn big" to={`/reader/${work.id}/${next.episode_no}`}>
                  한 쪽 더 읽기
                </Link>
              ) : (
                <Link className="btn big" to="/library">
                  서재 보기
                </Link>
              )}
              <Link className="btn ghost big" to={`/reader/${work.id}/${lastNo}`}>
                다시 읽기
              </Link>
            </div>
          </>
        )}
      </div>
      <EpisodeRoute workId={work.id} episodes={episodes} completed={completed} across />
    </>
  )
}

function ProgressTile({ reading: { work, episodes, completed } }: { reading: Reading }) {
  const count = episodes.filter((e) => completed.has(e.id)).length
  return (
    <section className="tile">
      <h2>읽는 중</h2>
      <p>{work.title_ko}</p>
      <p className="num">
        <b>{count}</b> / {episodes.length}쪽
      </p>
      <p className="sm">
        {count < episodes.length ? `남은 쪽은 ${episodes.length - count}쪽입니다.` : '지금 올라온 쪽은 모두 읽었습니다.'}
      </p>
    </section>
  )
}

const DAY_NAMES = ['월', '화', '수', '목', '금', '토', '일']

function WeekTile({ today, readDays }: { today: string; readDays: Set<string> }) {
  return (
    <section className="tile">
      <h2>이번 주</h2>
      <ul className="week">
        {weekOf(today).map((day, i) => (
          <li
            key={day}
            className={`dy${readDays.has(day) ? ' did' : ''}${day === today ? ' today' : ''}`}
            aria-label={`${DAY_NAMES[i]}요일${day === today ? ' 오늘' : ''}${readDays.has(day) ? ' 읽음' : ''}`}
          >
            <i />
            <span>{DAY_NAMES[i]}</span>
          </li>
        ))}
      </ul>
      <p className="sm">쉬어 간 날이 있어도 괜찮습니다. 멈춘 쪽에서 이어집니다.</p>
    </section>
  )
}
