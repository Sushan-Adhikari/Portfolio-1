import Section from '../components/Section'

export default function TestimonialsSection({ data }) {
  return (
    <Section id="testimonials" title={data.title}>
      <ul className="quotes">
        {data.items.map((testimonial) => (
          <li key={testimonial.author}>
            <figure className="quote">
              <blockquote>
                <p>“{testimonial.quote}”</p>
              </blockquote>
              <figcaption>
                <strong>{testimonial.author}</strong>
                <span>{testimonial.role}</span>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </Section>
  )
}
