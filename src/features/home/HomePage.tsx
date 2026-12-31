import { Link } from 'react-router'
import { SceneArt } from '../../theme/SceneArt.tsx'

export function HomePage() {
  return (
    <div className="homeg">
      <section className="hero" aria-label="오늘의 한 쪽">
        <SceneArt />
        <div className="hc">
          <h1>하루에 한 쪽씩, 일본문학을 끝까지 읽습니다</h1>
          <p>아직 읽을 작품이 없습니다.</p>
          <Link className="btn big" to="/library">
            서재 보기
          </Link>
        </div>
      </section>
    </div>
  )
}
