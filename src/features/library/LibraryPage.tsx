import { EmptyState } from '../../components/EmptyState.tsx'

export function LibraryPage() {
  return (
    <div className="pg">
      <header className="hd">
        <h1>서재</h1>
      </header>
      <EmptyState message="아직 등록된 작품이 없습니다." to="/" action="홈으로" />
    </div>
  )
}
