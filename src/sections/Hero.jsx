import NameInTwoLanguages from '../components/NameInTwoLanguages'

export default function Hero({ data }) {
  const cv = data.actions.find((action) => action.primary)

  return (
    <section className="hero" id="home">
      <picture className="hero-portrait">
        <source srcSet="/img/sushan-portrait-640.webp 640w, /img/sushan-portrait-960.webp 960w" sizes="(max-width: 820px) 100vw, 44vw" type="image/webp" />
        <img src="/img/sushan-portrait.jpg" alt="Sushan Adhikari, looking out of a window" width="960" height="1280" fetchPriority="high" decoding="async" />
      </picture>

      <div className="hero-words">
        {data.availability?.available ? <p className="hero-notice">{data.availability.label}</p> : null}

        {data.nepaliFirstName && data.nepaliLastName ? (
          <NameInTwoLanguages first={data.firstName} last={data.lastName} nepaliFirst={data.nepaliFirstName} nepaliLast={data.nepaliLastName} />
        ) : (
          <div className="aligned">
            <p>{data.greeting}</p>
            <h1>{data.firstName} {data.lastName}<span className="sr-only">, AI/ML researcher</span></h1>
          </div>
        )}
        {data.nameNote ? <p className="hero-note">{data.nameNote}</p> : null}

        <p className="hero-about">{data.description}</p>

        <div className="hero-do">
          <a className="first" href={cv?.href} target="_blank" rel="noopener noreferrer">{cv?.label || 'CV (PDF)'}</a>
          <a href="/meet/">Book a meeting</a>
        </div>

        <dl className="hero-numbers">
          {data.stats.map((stat) => (
            <div key={stat.label}>
              <dt>{stat.label}</dt>
              <dd>{stat.value}</dd>
            </div>
          ))}
        </dl>

        <ul className="hero-links">
          {data.socials.map((social) => (
            <li key={social.label}>
              <a href={social.href} target="_blank" rel="noopener noreferrer" aria-label={social.label} title={social.label}><i className={social.iconClass}></i></a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
