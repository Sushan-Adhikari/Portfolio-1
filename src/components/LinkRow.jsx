// Row of plain text links. `context` names the parent item so that repeated
// labels such as "Code" stay distinguishable to screen readers.
export default function LinkRow({ links, context, children }) {
  if (!links?.length && !children) return null

  return (
    <div className="link-row" data-track={context}>
      {(links || []).map((link) => (
        <a
          key={link.label}
          href={link.href}
          className="text-link"
          target="_blank"
          rel="noopener noreferrer"
        >
          {link.label}
          <span className="sr-only">: {context} (opens in a new tab)</span>
        </a>
      ))}
      {children}
    </div>
  )
}
