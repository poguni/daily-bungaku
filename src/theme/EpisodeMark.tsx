const NUMBERS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十']
const range = (count: number, step: number, start = 0) => Array.from({ length: count }, (_, i) => start + i * step)

// 회차 표시. 밤기차는 정거장, 연못은 연꽃이며 CSS가 테마에 맞는 쪽을 보여 준다(DESIGN.md 6.1).
export function EpisodeMark({ no }: { no: number }) {
  return (
    <span className="mk" aria-hidden="true">
      <i lang="ja">{NUMBERS[no - 1] ?? no}</i>
      <svg className="lot" viewBox="-70 -70 140 140">
        {range(8, 45).map((r) => (
          <path key={r} transform={`rotate(${r})`} d="M0 0C-25 -28 -18 -50 0 -62C18 -50 25 -28 0 0Z" fill="#e8759f" />
        ))}
        {range(8, 45, 22).map((r) => (
          <path key={r} transform={`rotate(${r})`} d="M0 0C-20 -21 -14 -38 0 -47C14 -38 20 -21 0 0Z" fill="#f8c3d5" />
        ))}
        {range(6, 60, 22).map((r) => (
          <path key={r} transform={`rotate(${r})`} d="M0 0C-14 -14 -10 -24 0 -30C10 -24 14 -14 0 0Z" fill="#fff0f5" />
        ))}
        <circle r="10" fill="#e9b93a" />
      </svg>
    </span>
  )
}
