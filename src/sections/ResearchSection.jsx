import BibTeX from '../components/BibTeX'
import LinkRow from '../components/LinkRow'
import Section from '../components/Section'

function PaperFigure({ figure, title }) {
  const largest = figure.widths[figure.widths.length - 1]

  return (
    <figure className="paper-figure">
      <a
        href={figure.href}
        className={`paper-frame${figure.fit ? ` is-${figure.fit}` : ''}`}
        data-track={title}
        data-label="Picture"
        target="_blank"
        rel="noopener noreferrer"
      >
        <img
          src={`${figure.src}-${largest}.webp`}
          srcSet={figure.widths.map((width) => `${figure.src}-${width}.webp ${width}w`).join(', ')}
          sizes="(max-width: 700px) calc(100vw - 48px), 280px"
          width={figure.width}
          height={figure.height}
          alt={figure.alt}
          loading="lazy"
          decoding="async"
        />
        <span className="sr-only">Open the paper: {title} (opens in a new tab)</span>
      </a>
      <figcaption>
        {figure.caption}
        {figure.license ? (
          <>
            {' '}
            <a href={figure.license.href} className="text-link" target="_blank" rel="noopener noreferrer">
              {figure.license.label}
            </a>
          </>
        ) : null}
      </figcaption>
    </figure>
  )
}

function Paper({ paper }) {
  return (
    <li className={`paper${paper.figure ? '' : ' no-figure'}`}>
      {paper.figure ? <PaperFigure figure={paper.figure} title={paper.title} /> : null}
      <article className="paper-main">
        <h4 className="paper-title">{paper.title}</h4>
        <p className="paper-authors">
          {paper.authors.map((author, index) => (
            <span key={author}>
              {author === 'Sushan Adhikari' ? <strong>{author}</strong> : author}
              {index < paper.authors.length - 1 ? ', ' : ''}
            </span>
          ))}
          {paper.authorNote ? <span className="paper-role"> ({paper.authorNote.toLowerCase()})</span> : null}
        </p>
        <p className="paper-venue">
          <span className="paper-venue-name">{paper.venue}</span>, {paper.date}
          {paper.note ? <span className="paper-note">{paper.note}</span> : null}
        </p>
        {paper.descriptionLines.map((line) => (
          <p className="paper-summary" key={line}>
            {line}
          </p>
        ))}
        <LinkRow links={paper.links} context={paper.title}>
          {paper.bibtex ? <BibTeX entry={paper.bibtex} title={paper.title} /> : null}
        </LinkRow>
      </article>
    </li>
  )
}

export default function ResearchSection({ data }) {
  return (
    <Section
      id="research"
      title={data.title}
      intro={
        <>
          <p>{data.intro}</p>
          <a href={data.scholarLink} className="text-link" target="_blank" rel="noopener noreferrer">
            Google Scholar profile
          </a>
        </>
      }
    >
      {data.groups.map((group) => (
        <div className="paper-group" key={group.id}>
          <h3 className="sub-title">{group.title}</h3>
          <ul className="papers">
            {data.papers
              .filter((paper) => paper.group === group.id)
              .map((paper) => (
                <Paper paper={paper} key={paper.title} />
              ))}
          </ul>
        </div>
      ))}
    </Section>
  )
}
