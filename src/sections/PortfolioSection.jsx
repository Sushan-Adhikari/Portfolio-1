import LinkRow from '../components/LinkRow'
import Section from '../components/Section'
import { track } from '../lib/analytics'

function ProjectText({ project }) {
  return (
    <div className="project-text">
      <h3 className="project-title">{project.title}</h3>
      {project.date ? <p className="project-date">{project.date}</p> : null}
      <p className="project-description">{project.description}</p>
      <p className="project-tech">{project.tech.join(', ')}</p>
      <LinkRow
        links={project.links}
        context={project.title}
        onLinkClick={() => track('project-click', { title: `Project: ${project.title}` })}
      />
    </div>
  )
}

export default function PortfolioSection({ data }) {
  return (
    <Section id="portfolio" title={data.title} intro={<p>{data.intro}</p>}>
      <ul className="projects">
        {data.items.map((project) => (
          <li className="project" key={project.title}>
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
      <ul className="projects projects-more">
        {data.more.map((project) => (
          <li className="project" key={project.title}>
            <ProjectText project={project} />
          </li>
        ))}
      </ul>
    </Section>
  )
}
