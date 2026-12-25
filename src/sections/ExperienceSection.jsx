import EntryList from '../components/EntryList'
import Section from '../components/Section'

const toEntry = (item) => ({ ...item, title: item.role, text: item.summary })

export default function ExperienceSection({ data }) {
  const byType = (type) => data.timeline.filter((item) => item.type === type).map(toEntry)

  return (
    <>
      <Section id="experience" title={data.title}>
        <EntryList items={byType('work')} />
      </Section>
      <Section id="education" title="Education">
        <EntryList items={byType('education')} />
      </Section>
    </>
  )
}
