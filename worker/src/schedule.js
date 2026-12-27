// The owner's side: hours, classes, duties, meetings that are made or moved by hand, and requests.
import { accepted, fromEntry, when } from './events.js'
import { connected, google, newId } from './google.js'
import { DAY, json, quiet, site } from './http.js'
import { readEntry, readSettings, upgrade } from './slots.js'

const OLD = 'The Google script is from an earlier version. Run this in the Terminal: cd ~/Desktop/Project/cloudflare-setup && node setup.mjs google'
const said = (body) => String(body?.say ?? '').replaceAll('\u0000', '').trim().slice(0, 1000)
const gone = () => json({ message: 'This does not exist any more.' }, 404)
const trouble = (r) => (r.error === 'gone' ? gone() : r.error === 'action' ? json({ message: OLD }, 409) : r.error === 'failed' ? json({ message: `Google Calendar refused this: ${r.detail}` }, 502) : quiet())

export async function schedule(request, url, path, env, book, read) {
  const settings = upgrade(await book.setting('meetings')), about = { site: site(env), owner: env.OWNER, zone: settings.zone, place: settings.place }

  if (path === 'GET /schedule') {
    if (!connected(env)) return json({ settings, connected: false, entries: [], others: [], busy: [] })
    // the panel asks for the weeks it shows, at most 100 days at once
    const now = Date.now(), from = Number(url.searchParams.get('from')) || now - 7 * DAY, to = Math.min(Number(url.searchParams.get('to')) || now + 63 * DAY, from + 100 * DAY)
    if (!(to > from) || Math.abs(from - now) > 1500 * DAY) return json({ message: 'That could not be read.' }, 400)
    const found = await google(env, 'look', { from, to, full: true })
    return json({ settings, connected: true, from, to, entries: found.entries ?? [], others: found.others ?? [], busy: found.busy ?? [], problem: !found.error ? '' : found.error === 'action' ? OLD : 'Google Calendar does not answer. Please try again in a minute.' })
  }
  if (path === 'PUT /schedule') {
    const next = readSettings(await read(60_000))
    if (typeof next === 'string') return json({ message: next }, 400)
    if (next.on && !settings.on) {
      if (!connected(env)) return json({ message: 'Connect Google Calendar first.' }, 400)
      const hello = await google(env, 'hello')
      if (hello.error) return trouble(hello)
      if (!(hello.version >= 2)) return json({ message: OLD }, 409)
    }
    await book.set('meetings', next)
    await book.changed()
    return json({ settings: next })
  }
  if (!connected(env)) return json({ message: 'Connect Google Calendar first.' }, 400)
  if (path === 'GET /schedule/classes') { const r = await google(env, 'classes'); return r.error ? trouble(r) : json(r) }

  /** A mail with the owner's own words, when there are any. */
  const mails = (entry, subject, body) => {
    const to = [...new Set(entry.guests.length ? entry.guests.map((g) => g.email) : [entry.data.email, ...(entry.data.others ?? '').split(' ')].filter(Boolean))]
    return body && to.length ? [{ to, subject, body: `${body}\n\n${env.OWNER}`, name: env.OWNER }] : []
  }
  const [, method, id, yes] = path.match(/^(POST|PUT|DELETE) \/schedule\/entries(?:\/([a-v0-9]{26,60}(?:_[0-9TZ]{8,20})?)(\/accept)?)?$/) ?? []

  if (method === 'POST' && !id || method === 'PUT' && id && !yes) {
    const body = await read(12_000), entry = readEntry(body, settings.zone)
    if (typeof entry === 'string') return json({ message: entry }, 400)
    let old = null
    if (id) { const r = await google(env, 'one', { id }); if (r.error) return trouble(r); old = r.entry; if (old.kind !== entry.kind) return json({ message: 'That could not be read.' }, 400) }
    const target = id ?? newId(), made = fromEntry(entry, { ...about, id: target, old })
    const moved = old && (old.start !== entry.start || old.end !== entry.end)
    const r = await google(env, 'save', { id: target, change: Boolean(id), ...made, mails: old && old.kind === 'meeting' ? mails(old, `${moved ? 'New time' : 'Changed'}: ${old.title}`, said(body)) : [] })
    if (r.error) return trouble(r)
    await book.changed()
    return json({ entry: r.entry, mailed: r.mailed }, id ? 200 : 201)
  }
  if (method === 'POST' && yes) {
    const body = await read(4000), one = await google(env, 'one', { id })
    if (one.error) return trouble(one)
    if (one.entry.kind !== 'request') return json({ message: 'This was already answered.' }, 409)
    const r = await google(env, 'save', { id, change: true, ...accepted(one.entry, about), mails: mails(one.entry, `Yes: ${one.entry.data.typeName}`, said(body)) })
    if (r.error) return trouble(r)
    await book.changed()
    return json({ entry: r.entry, mailed: r.mailed })
  }
  if (method === 'DELETE' && id && !yes) {
    const body = await read(4000)
    const r = await google(env, 'remove', { id, tell: true })
    if (r.error) return trouble(r)
    await book.changed()
    const e = r.entry, date = when(e.start, e.end, e.data.zone || settings.zone)
    // nobody was invited to a request, so Google tells nobody. This mail does
    const words = e.kind === 'request' ? `Hello ${e.data.name},\n\n${said(body) || 'thank you for asking. Unfortunately I cannot make it.'}\n\nThis is about: ${e.data.typeName}, ${date}.` : said(body)
    const [mail] = mails(e, e.kind === 'request' ? `About your request: ${e.data.typeName}` : `Cancelled: ${e.title}`, words)
    const sent = mail ? await google(env, 'mail', mail) : null
    return json({ removed: true, mailed: mail ? Boolean(sent.sent) : null })
  }
  return json({ message: 'Nothing is here.' }, 404)
}
