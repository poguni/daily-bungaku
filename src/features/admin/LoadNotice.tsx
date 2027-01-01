/** 불러오는 중이거나 불러오지 못했을 때 */
export function LoadNotice({ failed, retry }: { failed?: true; retry: () => void }) {
  if (!failed)
    return (
      <div className="wait">
        <p role="status">불러오는 중입니다.</p>
      </div>
    )
  return (
    <section className="tile empty">
      <p role="alert">불러오지 못했습니다. 인터넷 연결을 확인해 주세요.</p>
      <button type="button" className="btn" onClick={retry}>
        다시 시도
      </button>
    </section>
  )
}
