import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { EmptyState } from '../../components/EmptyState.tsx'
import { useDb } from '../../data/db.ts'
import { syncWorks } from '../../data/works.ts'

const STATUS = { draft: '작성 중', in_review: '검수 중', ready: '승인됨', public: '' }

// 작품 목록. 책등 모양의 서재는 5-1단계에서 만든다.
export function LibraryPage() {
  const db = useDb()
  const works = useLiveQuery(() => db.works.toArray(), [db])
  const [sync, setSync] = useState<'loading' | 'done' | 'failed'>('loading')

  useEffect(() => {
    let active = true
    syncWorks(db).then(
      () => active && setSync('done'),
      () => active && setSync('failed'),
    )
    return () => {
      active = false
    }
  }, [db])

  return (
    <div className="pg">
      <header className="hd">
        <h1>서재</h1>
      </header>
      {works && works.length > 0 ? (
        <ul className="works">
          {works.map((work) => (
            <li key={work.id} className="tile">
              <h2 className="wt" lang="ja">
                {work.title_ja}
              </h2>
              <p>
                {work.title_ko} · {work.author_ko}
              </p>
              <p className="sm">
                {work.level} 수준(추정){STATUS[work.status] && ` · ${STATUS[work.status]}`}
              </p>
              <p>{work.intro_ko}</p>
              <Link className="btn" to={`/reader/${work.id}`} aria-label={`${work.title_ko} 읽기`}>
                읽기
              </Link>
            </li>
          ))}
        </ul>
      ) : !works || sync === 'loading' ? (
        <div className="wait">
          <p role="status">불러오는 중입니다.</p>
        </div>
      ) : (
        <EmptyState
          message={
            sync === 'failed'
              ? '작품을 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.'
              : '아직 등록된 작품이 없습니다.'
          }
          to="/"
          action="홈으로"
        />
      )}
    </div>
  )
}
