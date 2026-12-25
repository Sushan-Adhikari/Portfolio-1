// Page section with its heading in the left margin and content alongside
// (stacked on small screens).
export default function Section({ id, title, intro, children }) {
  return (
    <section className="section sheet" id={id} aria-labelledby={`${id}-title`}>
      <div className="container sheet-grid">
        <header className="sheet-head">
          <h2 className="sheet-title" id={`${id}-title`}>
            {title}
          </h2>
          {intro ? <div className="sheet-intro">{intro}</div> : null}
        </header>
        <div className="sheet-body">{children}</div>
      </div>
    </section>
  )
}
