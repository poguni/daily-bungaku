import { Link } from 'react-router'
import { listWorks } from '../../data/admin.ts'
import { LoadNotice } from './LoadNotice.tsx'
import { useLoad } from './useLoad.ts'

const STATUS = { draft: '작성 중', in_review: '검수 중', ready: '승인됨', public: '공개' }

export function WorkList() {
  const { data: works, failed, retry } = useLoad(listWorks)
  return (
    <>
      <Link className="back" to="/settings">
        ‹ 설정
      </Link>
      <header className="hd">
        <h1>작품 관리</h1>
        <Link className="btn" to="/admin/new">
          새 작품
        </Link>
      </header>
      {!works ? (
        <LoadNotice failed={failed} retry={retry} />
      ) : works.length === 0 ? (
        <p className="tile">아직 등록한 작품이 없습니다. 새 작품을 눌러 원문을 붙여 넣으세요.</p>
      ) : (
        <div className="tile">
          <table className="tbl">
            <thead>
              <tr>
                <th scope="col">작품</th>
                <th scope="col">레벨</th>
                <th scope="col">상태</th>
                <th scope="col">등록한 회차</th>
              </tr>
            </thead>
            <tbody>
              {works.map((work) => (
                <tr key={work.id}>
                  <td>
                    <Link to={`/admin/${work.id}`}>
                      <b lang="ja">{work.title_ja}</b>
                      <span className="sm">
                        {work.title_ko} · {work.author_ko}
                      </span>
                    </Link>
                  </td>
                  <td>{work.level}</td>
                  <td>{STATUS[work.status]}</td>
                  <td>
                    {work.episodes.length
                      ? `${work.episodes.length}회, ${work.episodes.reduce((sum, e) => sum + e.char_count, 0).toLocaleString()}자`
                      : '없음'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
