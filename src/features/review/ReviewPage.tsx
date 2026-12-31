import { EmptyState } from '../../components/EmptyState.tsx'

export function ReviewPage() {
  return (
    <div className="pg">
      <header className="hd">
        <h1>복습</h1>
      </header>
      <EmptyState message="복습할 카드가 없습니다. 새 단어는 읽으면서 담을 수 있습니다." to="/library" action="서재 보기" />
    </div>
  )
}
