import EntryList from '../components/EntryList'
import Section from '../components/Section'

const toEntry = (item) => ({ ...item, org: item.event, text: item.description })

export function LeadershipSection({ data }) {
  return (
    <Section id="leadership" title={data.title}>
      <EntryList items={data.items.map(toEntry)} />
    </Section>
  )
}

export default function AchievementsSection({ data }) {
  return (
    <Section id="achievements" title={data.title}>
      <EntryList items={data.items.map(toEntry)} />
      <h3 className="sub-title featured-heading">Featured in</h3>
      <ul className="featured-list">
        {data.featured.map((item) => (
          <li key={item.name}>
            <img src={item.image} alt="" width="36" height="36" loading="lazy" decoding="async" />
            {item.name}
          </li>
        ))}
      </ul>
    </Section>
  )
}
