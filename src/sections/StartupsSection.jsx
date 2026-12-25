import Section from '../components/Section'

export default function StartupsSection({ data }) {
  return (
    <Section id="startups" title={data.title}>
      {data.items.map((startup) => (
        <article className="venture" key={startup.name}>
          <h3 className="venture-name">{startup.name}</h3>
          <p className="venture-tagline">
            {startup.tagline}. {startup.role}.
          </p>
          <dl className="venture-metrics">
            {startup.metrics.map((metric) => (
              <div key={metric.label}>
                <dt>{metric.label}</dt>
                <dd>{metric.value}</dd>
              </div>
            ))}
          </dl>
          <div className="prose">
            <p>{startup.description}</p>
            <ul>
              {startup.details.map((detail) => (
                <li key={detail}>{detail}</li>
              ))}
            </ul>
          </div>
          <a href={startup.link} className="text-link" target="_blank" rel="noopener noreferrer">
            Visit {startup.name}
          </a>
        </article>
      ))}
    </Section>
  )
}
