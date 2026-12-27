// Turns the plain text of an answer into paragraphs, lists and links. Only links that the site has itself become links.
const local = (href) => href.replace(/^https:\/\/www\.sushanadhikari\.com\.np(?=\/)/, '')
const strip = (href) => local(href).replace(/(?<=.)\/$/, '')
const PIECES = /\[([^\]\n]+)\]\(([^)\s]+)\)|\[(\/#[\w-]+)\]|((?:https?:\/\/)[^\s,;)\]]*[^\s,;)\].!?])|([\w.+-]+@[\w-]+(?:\.[\w-]+)+)/g

/** Every address in the content of the site. */
export function addresses(value, found = new Set(['/meet', '/Sushan_Adhikari_CV.pdf'])) {
  if (typeof value === 'string') { if (/^(https?:|\/)/.test(value)) found.add(strip(value)) } else if (value && typeof value === 'object') Object.values(value).forEach((v) => addresses(v, found))
  return found
}

function inline(text, known) {
  const out = []
  let from = 0
  const link = (label, address) => {
    const href = local(address)
    if (/^\/#[a-z]+$/.test(href)) return { label, href: href.slice(1) }
    return known.has(strip(href)) ? { label, href } : label
  }
  for (const m of text.matchAll(PIECES)) {
    if (m.index > from) out.push(text.slice(from, m.index))
    if (m[1]) out.push(link(m[1], m[2]))
    else if (m[3]) out.push({ label: m[3].slice(2), href: m[3].slice(1) })
    else if (m[4]) out.push(link(m[4], m[4]))
    else out.push({ label: m[5], href: `mailto:${m[5]}` })
    from = m.index + m[0].length
  }
  if (from < text.length) out.push(text.slice(from))
  return out
}

/** [{ list: false, lines: [pieces] }], where a piece is a text or { label, href }. */
export function readAnswer(text, known) {
  const blocks = []
  // a link that is still being written would show its raw address for a moment
  for (const raw of text.replace(/\[[^\]\n]*(?:\]\([^)\s]*)?$/, '').split('\n')) {
    const line = raw.replace(/\*\*/g, '').trim()
    if (!line) continue
    const item = /^[-*•]\s+/.test(line), last = blocks.at(-1), pieces = inline(line.replace(/^[-*•]\s+/, ''), known)
    if (item && last?.list) last.lines.push(pieces)
    else blocks.push({ list: item, lines: [pieces] })
  }
  return blocks
}
