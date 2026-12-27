// Everything the site says, as one plain text. It is published as /llms.txt, for AI tools that read the site,
// and it is all that the assistant on the server knows.
const SITE = 'https://www.sushanadhikari.com.np'

// The translation paper speaks for its own scores
const LEFT_OUT = /BLEU|got worse|^That result/
const said = (text = '') => text.split(/(?<=[.!?])\s+/).filter((sentence) => !LEFT_OUT.test(sentence)).join(' ').trim()
const full = (href) => (href.startsWith('/') ? SITE + href : href)
const links = (list = []) => list.filter((l) => /^(https?:|\/)/.test(l.href) && !/certificate|acceptance/i.test(l.label)).map((l) => `${l.label}: ${full(l.href)}`).join(' ; ')
const entry = (title, ...parts) => `- ${title}\n${parts.filter(Boolean).map((p) => `  ${p}`).join('\n')}`.trimEnd()
const when = (item) => (item.date ? ` (${item.date})` : '')

/** One line for every place with more than one role, from the first start to the last end. Newest entries come first. */
function together(timeline) {
  const places = Map.groupBy(timeline, (t) => t.org)
  return [...places].filter(([, roles]) => roles.length > 1).map(([org, roles]) => `- ${org} in total, all ${roles.length} roles: ${roles.at(-1).date.split(' - ')[0]} - ${roles[0].date.split(' - ').at(-1)}`).join('\n')
}

export function facts(c) {
  const papers = (group) => c.research.papers.filter((p) => p.group === group)
  const paper = (p) => entry(p.title, `Authors: ${p.authors.join(', ')}.${p.authorNote ? ` Sushan is ${p.authorNote.toLowerCase()}.` : ''}`, `${p.venue}, ${p.date}.${p.note ? ` ${p.note}.` : ''}`, (p.descriptionLines ?? []).map(said).join(' '), links(p.links))
  const jobs = (type) => c.experience.timeline.filter((t) => t.type === type).map((t) => entry(`${t.role}, ${t.org} (${t.date})`, said(t.summary), t.orgLink)).join('\n')
  const project = (p) => entry(`${p.title}${when(p)}`, said(p.description), p.tech?.length && `Made with ${p.tech.join(', ')}.`, links(p.links))
  const award = (i) => entry(`${i.title}${i.event ? `, ${i.event}` : ''}${when(i)}`, said(i.description))

  return `# ${c.hero.firstName} ${c.hero.lastName}

> ${said(c.hero.description)}

Website: ${SITE}/
CV as a PDF: ${SITE}/Sushan_Adhikari_CV.pdf
Book a meeting: ${SITE}/meet/

## About, in his own words

${c.about.paragraphs.map(said).filter(Boolean).join('\n\n')}

Research interests: ${c.about.interests.join('; ')}.
At a glance: ${c.hero.stats.map((s) => `${s.value} ${s.label}`).join('; ')}.

News:
${c.about.news.map((n) => `- ${n.date}: ${said(n.text)}`).join('\n')}

## Peer-reviewed papers (${papers('peer-reviewed').length})

${papers('peer-reviewed').map(paper).join('\n')}

## Preprints and ongoing manuscripts, not peer-reviewed (${papers('preprint').length})

${papers('preprint').map(paper).join('\n')}

## Work

${[jobs('work'), together(c.experience.timeline.filter((t) => t.type === 'work'))].filter(Boolean).join('\n')}

## Education

${jobs('education')}
- From the CV: CGPA 3.90 of 4.00 in the B.E.

## Startup

${c.startup.items.map((s) => entry(`${s.name}, ${s.tagline}`, `${s.role}. ${said(s.description)}`, ...s.details, `${s.metrics.map((m) => `${m.label}: ${m.value}`).join('; ')}.`, s.link)).join('\n')}

## Projects

${[...c.project.items, ...c.project.more].map(project).join('\n')}

## Awards

${c.achievement.items.map(award).join('\n')}

## Leadership and service

${c.leadership.items.map(award).join('\n')}

## Skills

${c.about.skills.map((s) => `- ${s.title}: ${s.tags.join(', ')}`).join('\n')}

## Certifications

${c.certification.items.map((i) => entry(`${i.title}, ${i.issuer} (${i.date})`, said(i.description))).join('\n')}

## What mentors say

${c.testimonial.items.map((t) => `- ${t.author}, ${t.role}: "${t.quote}"`).join('\n')}

## Contact

${c.contact.methods.map((m) => `- ${m.label}: ${m.value}`).join('\n')}
${[...new Map([...c.hero.socials, ...c.contact.social].map((s) => [s.label, s.href]))].map(([label, href]) => `- ${label}: ${href}`).join('\n')}
`
}
