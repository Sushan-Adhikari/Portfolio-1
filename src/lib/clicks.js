// Turns a click on a link into a name such as "Cosmira / Live demo". No page is needed, so it can be tested.

const clean = (value) => String(value ?? '').replace(/\s+/g, ' ').trim()

/**
 * href: the address of the link. label: its visible text or its aria-label.
 * item: the entry it belongs to. section: the title of its section. download: whether it saves a file.
 * Returns null for links that only move around on the page.
 */
export function describeLink({ href, label, item, section, sectionId, download }) {
  if (!href || href.startsWith('#')) return null
  if (href.startsWith('mailto:')) return { kind: 'link', name: 'Contact / Email address' }
  if (href.startsWith('tel:')) return { kind: 'link', name: 'Contact / Phone number' }
  if (/_CV\.pdf$/i.test(href)) return { kind: 'link', name: download ? 'CV / Downloaded' : 'CV / Opened' }
  const what = clean(label) || href
  return { kind: sectionId === 'portfolio' ? 'project' : 'link', name: `${clean(item) || clean(section) || 'Page'} / ${what}` }
}

/** "Cosmira / Live demo" becomes "project/cosmira/live-demo", the path GoatCounter lists. */
export function toPath(kind, name) {
  const slug = (part) => part.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return [kind, ...name.split(' / ').map(slug)].filter(Boolean).join('/')
}
