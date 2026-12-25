import EntryList from '../components/EntryList'
import Section from '../components/Section'

// Hidden until a post is published (see `publishedPosts` in siteData).
export default function BlogSection({ posts }) {
  if (!posts.length) return null

  return (
    <Section id="blogs" title="Blog">
      <EntryList
        items={posts.map((post) => ({
          date: post.date,
          title: post.title,
          org: post.readTime,
          text: post.excerpt,
          links: [{ label: 'Read article', href: post.href }],
        }))}
      />
    </Section>
  )
}
