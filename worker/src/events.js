// Turns wishes and entries into events of Google Calendar, and into the words of the mails.
import { DAYS } from './slots.js'

const word = (at, zone, options) => new Intl.DateTimeFormat('en-GB', { timeZone: zone, ...options }).format(at)
const day = (at, zone) => word(at, zone, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '')
const time = (at, zone) => word(at, zone, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
export const when = (start, end, zone) => (day(start, zone) === day(end - 1, zone) ? `${day(start, zone)}, ${time(start, zone)} to ${time(end, zone)}` : `${day(start, zone)}, ${time(start, zone)}, to ${day(end, zone)}, ${time(end, zone)}`)
const date = (at, zone) => word(at, zone, { day: 'numeric', month: 'long' })
/** "every Tuesday, 17:00 to 17:30, from 5 January to 9 March, not on 26 January" */
export const everyWeek = (d, start, end, zone) => [`every ${word(start, zone, { weekday: 'long' })}`, `${time(start, zone)} to ${time(end, zone)}`, `from ${date(Number(d.first), zone)} to ${date(Number(d.last), zone)}`, d.skip && `not on ${d.skip.split(' ').map((s) => date(Number(s), zone)).join(', ')}`].filter(Boolean).join(', ')
/** When something is, or on which day of every week. */
export const whenever = (d, start, end, zone) => (d.weekly ? everyWeek(d, start, end, zone) : when(start, end, zone))
const stamp = (at) => new Date(at).toISOString().replace(/[-:]|\.\d+/g, '')
/** A weekly time as rules of a calendar. `weeks` comes from weeksFrom in slots.js. */
export const recurrence = ({ start, last, skip }, zone) => [`RRULE:FREQ=WEEKLY;BYDAY=${word(start, zone, { weekday: 'short' }).slice(0, 2).toUpperCase()};UNTIL=${stamp(last)}`, ...(skip.length ? [`EXDATE:${skip.map(stamp).join(',')}`] : [])]
/** What an entry keeps about its weeks. Google only keeps text. */
export const weekly = ({ start, last, skip }) => ({ weekly: 'yes', first: String(start), last: String(last), skip: skip.join(' ') })
/** The rules of a weekly entry that ends now. The weeks before stay in the calendar. */
export const ended = ({ start, data }, zone, now) => ({ event: { recurrence: recurrence({ start, last: Math.min(now, Number(data.last)), skip: data.skip.split(' ').filter(Boolean).map(Number).filter((s) => s < now) }, zone) }, data: { last: String(Math.min(now, Number(data.last))) } })
const at = (moment, zone) => ({ dateTime: new Date(moment).toISOString(), timeZone: zone })
const people = (list) => list.map(({ name, email }) => (name ? { email, displayName: name } : { email }))
/** The others of a wish, as { name, email }. A calendar entry only keeps text, so names and addresses are two lists in it. */
export const company = (d) => { const names = (d.names ?? '').split('|'); return (d.others ?? '').split(' ').filter(Boolean).map((email, i) => ({ name: names[i] ?? '', email })) }
const lines = (...all) => all.filter((l) => l !== null && l !== undefined && l !== false).join('\n')

const page = (site, id) => `Look at it or cancel it: ${site}/meet/?m=${id}`
const names = { online: 'online', person: 'in person' }

/** What everybody sees who is invited. */
function invitation({ typeName, detail, name, owner, how, place, id, site }) {
  return { summary: `${typeName}: ${name} and ${owner}`, description: lines(detail || null, detail ? '' : null, page(site, id)), location: place, transparency: 'opaque', how }
}

/** The visitor's wish as an event. With way "book" everybody is invited at once, otherwise only the owner sees it. */
export function fromWish(w, kind, { id, site, owner, zone, weeks }) {
  const data = { kind: w.way === 'book' ? 'meeting' : 'request', type: kind.id, typeName: kind.name, way: w.way, how: w.how, name: w.name, email: w.email, others: w.others.map((p) => p.email).join(' '), names: w.others.map((p) => p.name).join('|'), detail: w.detail, note: w.note, zone: w.zone, ...(weeks ? weekly(weeks) : {}) }
  const end = w.start + w.length * 60_000, base = { start: at(w.start, zone), end: at(end, zone), ...(weeks ? { recurrence: recurrence(weeks, zone) } : {}) }
  if (w.way === 'book') {
    const { how, ...event } = invitation({ ...data, owner, place: w.place, id, site })
    return { event: { ...event, ...base, attendees: people([w, ...w.others]) }, data, meet: how === 'online', tell: true }
  }
  // an invitation to somewhere does not make the owner busy before the answer
  return { event: { ...base, summary: `Request: ${kind.name}, ${w.name}${weeks ? ', every week' : ''}`, description: 'Answer it in the panel. Nobody is invited yet.', location: w.place, transparency: w.way === 'propose' ? 'transparent' : 'opaque' }, data, meet: undefined, tell: false }
}

/** A request that the owner accepts becomes a meeting. */
export function accepted(entry, { site, owner }) {
  const d = entry.data, { how, ...event } = invitation({ ...d, owner, place: entry.place, id: entry.id, site })
  return { event: { ...event, attendees: people([d, ...company(d)]) }, data: { kind: 'meeting' }, meet: how === 'online' && !entry.place, tell: true }
}

/** A meeting, class or duty that the owner enters. `old` is the entry before, when it is changed. */
export function fromEntry(e, { id, site, zone, old, place }) {
  const event = { summary: e.title, start: at(e.start, zone), end: at(e.end, zone), location: e.kind === 'meeting' && e.how === 'person' ? e.place || place : e.place }
  if (e.kind === 'class') event.recurrence = [`RRULE:FREQ=WEEKLY;BYDAY=${e.days.map((d) => DAYS[d].slice(0, 2).toUpperCase()).join(',')};UNTIL=${stamp(e.until)}`]
  if (e.kind !== 'meeting') {
    // "9" becomes "Block 9", and "Block 9" stays
    const named = (word, value) => value && (/^\d/.test(value) || value.length < 3 ? `${word} ${value}` : value)
    const place = [named('Block', e.block), named('Room', e.room), e.place].filter(Boolean).join(', ')
    return { event: { ...event, summary: [e.title, e.group].filter(Boolean).join(', '), location: place, description: lines(e.teacher && `With ${e.teacher}`, e.note || null), transparency: 'opaque' }, data: { kind: e.kind, subject: e.title, group: e.group, block: e.block, room: e.room, teacher: e.teacher, where: e.place, note: e.note }, tell: false }
  }
  // names that Google already knows stay
  const known = new Map((old?.guests ?? []).map((g) => [g.email.toLowerCase(), { email: g.email, ...(g.name && { displayName: g.name }), ...(g.answer && { responseStatus: g.answer }) }]))
  const moved = old && (old.start !== e.start || old.end !== e.end)
  const attendees = e.guests.map((email) => { const g = known.get(email) ?? { email }; return moved ? { ...g, responseStatus: 'needsAction' } : g })
  const booked = Boolean(old?.data.email)
  return { event: { ...event, description: lines(e.note || null, e.note ? '' : null, page(site, id)), transparency: 'opaque', attendees }, data: { kind: 'meeting', how: e.how, agenda: e.note, ...(booked ? {} : { name: '', detail: e.title }) }, meet: e.how === 'online' && !event.location, tell: attendees.length > 0 || Boolean(old?.guests.length) }
}

/** The mail to the owner about something a visitor did. */
export function letter(what, d, start, end, { zone, site, place }) {
  const by = whenever(d, start, end, zone)
  const subject = { meeting: `New meeting: ${d.name}, ${by}`, request: `Please answer: ${d.typeName}, ${d.name}`, cancelled: `Cancelled: ${d.name}, ${by}` }[what]
  return { subject, replyTo: d.email, body: lines(`${d.typeName}, ${names[d.how] ?? d.how}`, by, place && `Place: ${place}`, '', `${d.name}, ${d.email}`, d.others && `With: ${company(d).map((p) => (p.name ? `${p.name} (${p.email})` : p.email)).join(', ')}`, d.detail && `\n${d.detail}`, d.note && `\nNote for you:\n${d.note}`, '', `${site}/stats/#meetings`) }
}
