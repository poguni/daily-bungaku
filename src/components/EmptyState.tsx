import { Link } from 'react-router'

// 빈 화면: 한 문장 설명과 다음에 할 일 버튼 하나 (DESIGN.md 10장)
export function EmptyState({ message, to, action }: { message: string; to: string; action: string }) {
  return (
    <section className="tile empty">
      <p>{message}</p>
      <Link className="btn big" to={to}>
        {action}
      </Link>
    </section>
  )
}
