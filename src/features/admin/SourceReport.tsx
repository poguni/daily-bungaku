import type { AozoraText, Mark } from '../../domain/aozora.ts'
import { countChars } from '../../domain/content.ts'

const KIND = { layout: '배치', style: '강조', memo: '편집 메모' }

/** 같은 주석은 한 줄로 모으고 몇 곳인지 센다 */
function group<T extends Mark>(marks: T[]) {
  const groups = new Map<string, T[]>()
  for (const mark of marks) groups.set(mark.note, [...(groups.get(mark.note) ?? []), mark])
  return [...groups.values()]
}

/** 원문을 해석한 결과. 해석하지 못한 곳은 관리자가 원문을 고쳐 처리한다 */
export function SourceReport({ source, onFind }: { source: AozoraText; onFind: (mark: Mark) => void }) {
  const { text, header, headings, rubies, unresolved, replaced, removed } = source
  return (
    <section className="rpt" aria-label="원문 해석 결과">
      <p>
        본문 <b>{countChars(text).toLocaleString()}자</b>, 후리가나 <b>{rubies.length.toLocaleString()}개</b>, 장{' '}
        <b>{headings.length}개</b>
      </p>
      {header.length > 0 && (
        <p className="sm">
          제목과 작가로 보고 뺀 줄: <span lang="ja">{header.join(' / ')}</span>
        </p>
      )}
      {unresolved.length > 0 ? (
        <>
          <p className="error">해석하지 못한 곳 {unresolved.length}곳. 원문을 고치면 목록에서 사라집니다.</p>
          <ul className="marks">
            {unresolved.map((mark) => (
              <li key={`${mark.at}-${mark.note}`}>
                <span>
                  <b lang="ja">{mark.note}</b> {mark.reason}
                </span>
                <button type="button" className="lnk" onClick={() => onFind(mark)}>
                  원문에서 보기
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        text && <p>해석하지 못한 곳이 없습니다.</p>
      )}
      {replaced.length > 0 && (
        <details>
          <summary>다른 글자로 바꾼 곳 {replaced.length}곳</summary>
          <ul className="marks">
            {group(replaced).map((marks) => (
              <li key={marks[0].note}>
                <span lang="ja">
                  <b>{marks[0].char}</b> ← {marks[0].note}
                </span>
                <span>{marks.length}곳</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {removed.length > 0 && (
        <details>
          <summary>본문에서 뺀 주석 {removed.length}개</summary>
          <ul className="marks">
            {group(removed).map((marks) => (
              <li key={marks[0].note}>
                <span>
                  {KIND[marks[0].kind]} <span lang="ja">{marks[0].note}</span>
                </span>
                <span>{marks.length}곳</span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {text && (
        <details>
          <summary>해석한 본문 보기</summary>
          <p className="plain" lang="ja">
            {text}
          </p>
        </details>
      )}
    </section>
  )
}
