import EntryList from '../components/EntryList'
import Section from '../components/Section'

export default function CertificationsSection({ data, skills }) {
  return (
    <Section id="certifications" title="Skills and certifications">
      <dl className="skills">
        {skills.map((group) => (
          <div key={group.title}>
            <dt>{group.title}</dt>
            <dd>{group.tags.join(', ')}</dd>
          </div>
        ))}
      </dl>
      <h3 className="sub-title">{data.title}</h3>
      <EntryList items={data.items.map((item) => ({ ...item, org: item.issuer, text: item.description }))} />
    </Section>
  )
}
