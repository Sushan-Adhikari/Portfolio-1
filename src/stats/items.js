// Puts everything of the calendar into one shape, and lays out one day. No page in here, so it is easy to test.
import { moment, nextDate, weekday } from '../../worker/src/slots.js'
import { dayOf } from '../meet/times.js'

export const KINDS = { class: 'Class', meeting: 'Meeting', busy: 'Duty', request: 'Request', other: 'Google Calendar' }

/** Entries of the portfolio and everything else, sorted. `day` marks whole days, which have dates instead of times. */
export function items({ entries = [], others = [] }) {
  const own = entries.map((e) => ({ id: e.id, of: e.of, kind: e.kind, title: e.kind === 'meeting' && e.data.name ? e.data.name : e.kind === 'request' ? `${e.data.name}?` : e.data.subject || e.title, place: e.place || (e.meet ? 'Google Meet' : ''), start: e.start, end: e.end, blocks: !(e.kind === 'request' && e.data.way === 'propose'), entry: e }))
  const rest = others.map((o) => ({ id: o.id, kind: 'other', title: o.title, place: o.place || (o.meet ? 'Google Meet' : ''), day: o.day, start: o.from, end: o.to, blocks: o.blocks, entry: o }))
  return [...own, ...rest].sort((a, b) => (a.day ? 0 : a.start) - (b.day ? 0 : b.start))
}

export const weekOf = (date) => Array.from({ length: 7 }, (_, i) => nextDate(date, i - weekday(date))) // weeks start on Sunday in Nepal

/** What lies on `date`: { whole, timed }, where timed ones have from and to in minutes, and a lane when they overlap. */
export function onDay(all, date, zone) {
  const low = moment(date, '00:00', zone) ?? moment(date, '01:00', zone), high = moment(nextDate(date), '00:00', zone) ?? low + 864e5, whole = [], timed = []
  for (const i of all) {
    if (i.day) { if (i.start <= date && i.end > date) whole.push(i); continue }
    if (i.start >= high || i.end <= low) continue
    if (i.start <= low && i.end >= high) { whole.push(i); continue }
    timed.push({ ...i, from: Math.max(0, (i.start - low) / 60e3), to: Math.min(1440, (i.end - low) / 60e3) })
  }
  let group = [], until = -1
  const close = () => { const lanes = Math.max(0, ...group.map((g) => g.lane + 1)); for (const g of group) g.lanes = lanes; group = [] }
  for (const t of timed) {
    if (t.from >= until) { close(); until = -1 }
    const taken = new Set(group.filter((g) => g.to > t.from).map((g) => g.lane))
    t.lane = 0; while (taken.has(t.lane)) t.lane++
    group.push(t); until = Math.max(until, t.to)
  }
  close()
  return { whole, timed }
}

/** What is in the way of a new time, without the entry itself. */
export const clashes = (all, start, end, id = '') => all.filter((i) => !i.day && i.blocks && i.start < end && i.end > start && (!id || (i.id !== id && i.of !== id)))
/** The next thing that is not over, within a day. */
export const next = (all, now) => all.find((i) => !i.day && i.kind !== 'request' && i.end > now && i.start < now + 864e5 && i.end - i.start < 864e5) ?? null
export const rule = (text) => { const [, days, u] = /BYDAY=([A-Z,]+).*?UNTIL=(\d{8}T\d{6}Z)/.exec(text) ?? []; return days ? { days: days.split(',').map((d) => ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'].indexOf(d)), until: Date.parse(u.replace(/(....)(..)(..)T(..)(..)(..)Z/, '$1-$2-$3T$4:$5:$6Z')) } : null }
/** Only the first week of something that repeats, as `all` is sorted. */
export const once = (all) => { const seen = new Set(); return all.filter((i) => !i.of || (!seen.has(i.of) && seen.add(i.of))) }
export { dayOf }
