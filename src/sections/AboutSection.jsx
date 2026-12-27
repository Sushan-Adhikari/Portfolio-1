import Section from '../components/Section'

export default function AboutSection({ data }) {
  return (
    <Section id="about" title={data.title}>
      <div className="prose">
        {data.paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>

      {data.photos?.length ? (
        <ul className="moments">
          {data.photos.map(({ title, date, alt, image }) => (
            // the share of a row follows the proportions, so that all photos in it are equally tall
            <li key={title} style={{ '--ratio': image.width / image.height }}>
              <figure>
                <img src={image.src} width={image.width} height={image.height} alt={alt} loading="lazy" decoding="async" />
                <figcaption>
                  {date ? <span>{date}</span> : null}
                  {title}
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="about-columns">
        <div>
          <h3 className="sub-title">Research interests</h3>
          <ul className="interest-list">
            {data.interests.map((interest) => (
              <li key={interest}>{interest}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="sub-title">News</h3>
          <ul className="news-list">
            {data.news.map((item) => (
              <li key={item.text}>
                <span className="news-date">{item.date}</span>
                <span>
                  {item.text}
                  {item.href ? (
                    <>
                      {' '}
                      <a href={item.href} className="text-link">
                        See the paper
                      </a>
                    </>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Section>
  )
}
