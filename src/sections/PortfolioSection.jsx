import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import LinkRow from '../components/LinkRow'
import Section from '../components/Section'

function ProjectText({ project }) {
  return (
    <div className="project-text">
      <h3 className="project-title">{project.title}</h3>
      {project.date ? <p className="project-date">{project.date}</p> : null}
      <p className="project-description">{project.description}</p>
      <p className="project-tech">{project.tech.join(', ')}</p>
      <LinkRow links={project.links} context={project.title} />
    </div>
  )
}

// On phones the list is long, so it starts with this many. The style sheet hides the others.
const FIRST = 6

export default function PortfolioSection({ data }) {
  const [all, setAll] = useState(false), next = useRef(null)
  const showAll = () => {
    flushSync(() => setAll(true))
    next.current?.focus({ preventScroll: true }) // the button is gone, so go on with the first new project
  }

  return (
    <Section id="portfolio" title={data.title} intro={<p>{data.intro}</p>}>
      <ul className={`projects${all ? '' : ' is-short'}`}>
        {data.items.map((project, i) => (
          <li className={`project${i < FIRST ? '' : ' is-later'}`} key={project.title} ref={i === FIRST ? next : null} tabIndex={i === FIRST ? -1 : undefined}>
            <div className={`project-image${project.image.fit ? ` is-${project.image.fit}` : ''}`}>
              <img
                src={project.image.src}
                width={project.image.width}
                height={project.image.height}
                alt={project.alt}
                loading="lazy"
                decoding="async"
              />
            </div>
            <ProjectText project={project} />
          </li>
        ))}
      </ul>
      {all || data.items.length <= FIRST ? null : (
        <button type="button" className="projects-all" onClick={showAll}>
          Show all {data.items.length + data.more.length} projects
        </button>
      )}
      <ul className={`projects projects-more${all ? '' : ' is-later'}`}>
        {data.more.map((project) => (
          <li className="project" key={project.title}>
            <ProjectText project={project} />
          </li>
        ))}
      </ul>
    </Section>
  )
}
