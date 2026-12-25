import LinkRow from './LinkRow'

// CV-style list: dates in a narrow column, details beside them.
export default function EntryList({ items }) {
  return (
    <ul className="entries">
      {items.map((item) => (
        <li className="entry" key={`${item.date}-${item.title}-${item.org}`}>
          <p className="entry-date">{item.date}</p>
          <div className="entry-main">
            <h3 className="entry-title">{item.title}</h3>
            {item.org ? (
              <p className="entry-org">
                {item.orgLink ? (
                  <a href={item.orgLink} className="text-link" target="_blank" rel="noopener noreferrer">
                    {item.org}
                  </a>
                ) : (
                  item.org
                )}
              </p>
            ) : null}
            {item.text ? <p className="entry-text">{item.text}</p> : null}
            <LinkRow links={item.links} context={item.title} />
          </div>
        </li>
      ))}
    </ul>
  )
}
