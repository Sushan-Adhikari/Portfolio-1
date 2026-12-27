// What may be in content.json. The panel builds its forms from this, and the server checks every change with it.
//
// Kinds: line (one line), text (several), link (an address), tags (short words), yes (a switch), one (a choice),
// list, group, picture, code (kept as it is and not shown in the panel).

const line = (label, more) => ({ kind: 'line', label, ...more })
const text = (label, more) => ({ kind: 'text', label, ...more })
const link = (label, more) => ({ kind: 'link', label, ...more })
const tags = (label, more) => ({ kind: 'tags', label, ...more })
const group = (label, fields, more) => ({ kind: 'group', label, fields, ...more })
const list = (label, one, of, more) => ({ kind: 'list', label, one, of, ...more })
const code = (blank, more) => ({ kind: 'code', blank, ...more })
const maybe = { optional: true }

const links = (more) => list('Links', 'link', group('', { label: line('Text'), href: link('Address') }), more)
const icon = (blank) => code(blank, { icon: true })
const social = (label) => list(label, 'link', group('', { label: line('Name'), href: link('Address'), iconClass: icon('fas fa-link') }))
const project = {
  title: line('Title'),
  date: line('When', maybe),
  description: text('Description'),
  tech: tags('Made with'),
}

export const SCHEMA = group('', {
  hero: group('Top of the page', {
    greeting: line('Greeting, only shown without the Nepali name'),
    firstName: line('First name'),
    lastName: line('Last name'),
    nepaliFirstName: line('First name in Nepali', maybe),
    nepaliLastName: line('Last name in Nepali', maybe),
    nameNote: line('Sentence under the name', maybe),
    availability: group('Notice above the greeting', { available: { kind: 'yes', label: 'Show it' }, label: line('Text') }),
    typewriterTexts: code(), // from the hero before December 2026, kept so that earlier versions can be loaded
    description: text('Introduction'),
    stats: list('Numbers', 'number', group('', { value: line('Number'), label: line('What it counts') })),
    actions: code(),
    helperDownload: code(),
    socials: social('Links under the buttons'),
  }),
  about: group('About', {
    title: line('Heading'),
    paragraphs: list('Paragraphs', 'paragraph', text('')),
    interests: list('Research interests', 'interest', line('')),
    news: list('News', 'news item', group('', { date: line('When'), text: text('Text'), href: link('Link', maybe) })),
    photos: list('Photos, best three', 'photo', group('', {
      title: line('Text under the photo'),
      date: line('When', maybe),
      image: { kind: 'picture', label: 'Photo' },
      alt: line('What the photo shows, for people who cannot see it'),
    }), maybe),
    skillsTitle: line('Heading of the skills'),
    skills: list('Skills', 'group of skills', group('', { title: line('Name'), tags: tags('Skills') })),
  }),
  research: group('Research', {
    title: line('Heading'),
    intro: text('Introduction'),
    scholarLink: link('Google Scholar'),
    groups: code(),
    papers: list('Papers', 'paper', group('', {
      group: { kind: 'one', label: 'Kind', from: [['peer-reviewed', 'Peer-reviewed'], ['preprint', 'Preprint or ongoing']] },
      title: line('Title'),
      authors: tags('Authors, in order'),
      authorNote: line('Note about your part', maybe),
      venue: line('Where it appeared'),
      date: line('When'),
      note: line('Note', maybe),
      descriptionLines: list('Description', 'paragraph', text('')),
      tags: tags('Topics'),
      figure: code(undefined, maybe),
      links: links(),
      bibtex: text('BibTeX', { ...maybe, plain: true }),
    })),
  }),
  experience: group('Experience', {
    title: line('Heading'),
    timeline: list('Jobs and degrees', 'entry', group('', {
      type: { kind: 'one', label: 'Kind', from: [['work', 'Job'], ['education', 'Degree or study']] },
      date: line('When'),
      role: line('Role or degree'),
      org: line('Organisation'),
      orgLink: link('Website', maybe),
      summary: text('Description'),
      links: links(maybe),
    })),
  }),
  project: group('Projects', {
    title: line('Heading'),
    intro: text('Introduction'),
    items: list('With a picture', 'project', group('', {
      ...project,
      image: { kind: 'picture', label: 'Picture' },
      alt: line('What the picture shows, for people who cannot see it'),
      links: links(),
    })),
    more: list('Without a picture', 'project', group('', { ...project, links: links() })),
  }),
  startup: group('Startup', {
    title: line('Heading'),
    items: list('Startups', 'startup', group('', {
      name: line('Name'),
      tagline: line('In a few words'),
      role: line('Your role'),
      description: text('Description'),
      details: list('Details', 'detail', text('')),
      metrics: list('Numbers', 'number', group('', { value: line('Number'), label: line('What it counts') })),
      link: link('Website'),
    })),
  }),
  achievement: group('Awards', {
    title: line('Heading'),
    items: list('Awards', 'award', group('', { date: line('When', maybe), title: line('Title'), event: line('Given by'), description: text('Description', maybe), links: links(maybe) })),
    featured: code(),
  }),
  leadership: group('Leadership', {
    title: line('Heading'),
    items: list('Entries', 'entry', group('', { date: line('When', maybe), title: line('Title'), event: line('Organisation', maybe), description: text('Description', maybe), links: links(maybe) })),
  }),
  certification: group('Certificates', {
    title: line('Heading'),
    items: list('Certificates', 'certificate', group('', {
      iconClass: icon('fas fa-certificate'),
      title: line('Title'),
      issuer: line('Given by'),
      date: line('When'),
      description: text('Description'),
      links: list('Links', 'link', group('', { label: line('Text'), href: link('Address'), iconClass: icon('fas fa-certificate') })),
    })),
  }),
  testimonial: group('Testimonials', {
    title: line('Heading'),
    items: list('Quotes', 'quote', group('', { quote: text('What they wrote'), author: line('Name'), role: line('Who they are'), avatarIconClass: icon('fas fa-user-graduate') })),
  }),
  blog: code(),
  contact: group('Contact', {
    title: code("Let's Connect"),
    lead: text('Introduction'),
    methods: list('Ways to reach you', 'entry', group('', { iconClass: icon('fas fa-link'), label: line('Name'), value: line('Text') })),
    social: social('Social media'),
  }),
})

const LONGEST = { line: 400, text: 6000, link: 600 }
const SAFE_LINK = /^(https?:\/\/[^\s"<>]+|\/(?!\/)[^\s"<>]*|#[\w-]*|mailto:[^\s"<>]+|tel:[+\d]+)$/
const SAFE_PICTURE = /^\/img\/[\w./-]+\.(webp|jpe?g|png|avif)$/
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

/** Things inside `code` are not shown, but links and sizes in them still have to be harmless. */
function plain(value, depth = 0) {
  if (depth > 8) return false
  if (typeof value === 'string') return value.length <= 6000 && !/^\s*(javascript|data|vbscript):/i.test(value)
  if (Array.isArray(value)) return value.length <= 100 && value.every((v) => plain(v, depth + 1))
  if (isObject(value)) return Object.keys(value).length <= 40 && Object.values(value).every((v) => plain(v, depth + 1))
  return value === undefined || value === null || typeof value === 'boolean' || Number.isFinite(value)
}

/** Returns sentences that say what is wrong with `value`, each with the place. An empty list means it is fine. */
export function problems(value, schema = SCHEMA, at = []) {
  const wrong = (message) => [{ at, message }]
  const empty = value === undefined || value === ''
  if (empty && (schema.optional || schema.kind === 'code')) return []
  switch (schema.kind) {
    case 'line':
    case 'text':
    case 'link':
      if (typeof value !== 'string') return wrong('has to be text')
      if (!value.trim()) return wrong('is empty')
      if (value.length > LONGEST[schema.kind]) return wrong(`is longer than ${LONGEST[schema.kind]} characters`)
      if (schema.kind === 'link' && !SAFE_LINK.test(value)) return wrong('is not an address. It should start with https://')
      return []
    case 'yes':
      return typeof value === 'boolean' ? [] : wrong('has to be on or off')
    case 'one':
      return schema.from.some(([v]) => v === value) ? [] : wrong('has to be one of the choices')
    case 'tags':
      if (!Array.isArray(value)) return wrong('has to be a list')
      if (value.length > 40) return wrong('has more than 40 entries')
      return value.every((t) => typeof t === 'string' && t.trim() && t.length <= 80) ? [] : wrong('has an entry that is empty or too long')
    case 'picture':
      if (!isObject(value) || !SAFE_PICTURE.test(value.src ?? '') || value.src.includes('..')) return wrong('is missing')
      return Number.isInteger(value.width) && Number.isInteger(value.height) && value.width > 0 && value.height > 0 && plain(value) ? [] : wrong('has no size')
    case 'code':
      if (schema.icon) return /^fa[bsr] fa-[\w-]+$/.test(value) ? [] : wrong('is not an icon')
      return plain(value) ? [] : wrong('cannot be used')
    case 'list': {
      if (!Array.isArray(value)) return wrong('has to be a list')
      if (value.length > 80) return wrong('has more than 80 entries')
      const names = value.map((v) => (isObject(v) ? (v.title ?? v.label ?? v.name) : null)).filter(Boolean)
      const twice = schema.one !== 'entry' && schema.one !== 'award' && names.find((n, i) => names.indexOf(n) !== i)
      return [...(twice ? wrong(`has "${twice}" twice`) : []), ...value.flatMap((v, i) => problems(v, schema.of, [...at, i]))]
    }
    case 'group': {
      if (!isObject(value)) return wrong('is missing')
      const extra = Object.keys(value).find((k) => !Object.hasOwn(schema.fields, k))
      return [...(extra ? wrong(`has an unknown part, ${extra}`) : []), ...Object.entries(schema.fields).flatMap(([k, s]) => problems(value[k], s, [...at, k]))]
    }
    default:
      return wrong('is unknown')
  }
}

/** A new, empty value for a part of the content. */
export function blank(schema) {
  switch (schema.kind) {
    case 'yes': return false
    case 'one': return schema.from[0][0]
    case 'tags': case 'list': return []
    case 'picture': return { src: '', width: 640, height: 400 }
    case 'code': return schema.blank
    case 'group': return Object.fromEntries(Object.entries(schema.fields).filter(([, s]) => !s.optional).map(([k, s]) => [k, blank(s)]))
    default: return ''
  }
}

/** Names a place in the content for people, such as "Projects, Cosmira, Description". */
export function placeName(content, at) {
  const names = []
  let schema = SCHEMA, value = content
  for (const step of at) {
    if (schema.kind === 'list') {
      schema = schema.of; value = value?.[step]
      const name = isObject(value) ? (value.title || value.role || value.name || value.label || value.author || value.date) : ''
      names.push(name || `number ${Number(step) + 1}`)
    } else {
      schema = schema.fields?.[step] ?? { kind: 'code' }; value = value?.[step]
      if (schema.label) names.push(schema.label)
    }
  }
  return names.join(', ')
}

/** Every place where two contents differ, as deep as entries can be told apart. */
export function differences(before, after, schema = SCHEMA, at = []) {
  if (JSON.stringify(before) === JSON.stringify(after)) return []
  if (schema.kind === 'group' && isObject(before) && isObject(after)) return Object.entries(schema.fields).flatMap(([k, s]) => differences(before[k], after[k], s, [...at, k]))
  if (schema.kind === 'list' && Array.isArray(before) && Array.isArray(after) && before.length === after.length) return before.flatMap((_, i) => differences(before[i], after[i], schema.of, [...at, i]))
  return [at]
}
