type Props = { title: string; message: string; action: string; onAction: () => void }

export function AuthNotice({ title, message, action, onAction }: Props) {
  return (
    <main className="app wait">
      <section className="tile empty">
        <h1>{title}</h1>
        <p>{message}</p>
        <button type="button" className="btn big" onClick={onAction}>
          {action}
        </button>
      </section>
    </main>
  )
}
