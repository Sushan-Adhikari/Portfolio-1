// The owner's whole calendar: classes, duties, meetings, and everything else from Google. Visitors never see this.
import { local, nextDate } from '../../worker/src/slots.js'
import { make } from '../lib/dom.js'
import { dayOf, monthName, timeOf } from '../meet/times.js'
import { ask } from './door.js'
import { edit, look, span } from './entry.js'
import { items, KINDS, next, onDay, weekOf } from './items.js'

const NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], HOUR = 52, wide = matchMedia('(min-width: 861px)')
let data = null, at = '', stale = 0, redraw = () => {}

wide.addEventListener('change', () => redraw())
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - stale > 60e3) redraw(true) })
setInterval(() => { if (!document.hidden) redraw(Date.now() - stale > 5 * 60e3) }, 60e3)

/** Asks the server, or takes what this device has kept when there is no connection. */
async function load(query = '') {
  try {
    const fresh = await ask(`/schedule${query}`)
    if (!query) { try { localStorage.setItem('panel-calendar', JSON.stringify({ ...fresh, kept: Date.now() })) } catch { /* no room for it */ } }
    return fresh
  } catch (e) {
    const kept = e.offline && !query && JSON.parse(localStorage.getItem('panel-calendar') ?? 'null')
    if (kept) return kept
    throw e
  }
}

export async function showCalendar(place) {
  data = await load(); stale = Date.now()
  if (!place.isConnected) return
  if (!data.connected) {
    place.replaceChildren(make('header', { className: 'top' }, make('div', {}, make('h1', {}, 'Google Calendar is not connected'), make('p', { className: 'sum' }, 'Run this once in the Terminal: ', make('code', {}, 'cd ~/Desktop/Project/cloudflare-setup && node setup.mjs google')))))
    return
  }
  at ||= dayOf(Date.now(), data.settings.zone)
  const says = make('p', { className: 'told', attributes: { role: 'status' } })
  const done = async (text, date) => { if (date) at = date; says.textContent = text; await redraw(true) }
  let busy = false
  redraw = async (again) => {
    if (!place.isConnected) { redraw = () => {}; return }
    if (again && !busy) { busy = true; try { data = await load(); stale = Date.now() } catch (e) { says.textContent = e.message } finally { busy = false } }
    if (place.isConnected) draw(place, says, done)
  }
  draw(place, says, done)
}

function draw(place, says, done) {
  const { settings: { zone }, problem, kept } = data, all = items(data), now = Date.now(), with_ = { zone, done, data }, today = dayOf(now, zone)
  const scroll = place.querySelector('.grid')?.scrollTop, soon = next(all, now)
  const add = make('button', { type: 'button' }, 'New'); add.onclick = () => edit({ ...with_, date: at })
  const title = !soon ? 'Nothing more today' : soon.start <= now ? `Now: ${soon.title}` : `${dayOf(soon.start, zone) === today ? 'Next' : 'Tomorrow'}: ${soon.title}`
  const requests = all.filter((i) => i.kind === 'request' && i.end > now), ahead = all.filter((i) => i.kind === 'meeting' && i.end > now)
  const entry = (i) => { const b = make('button', { type: 'button', className: 'quiet' }, i.kind === 'request' ? 'Answer' : 'Open'); b.onclick = () => look(i, with_); return make('li', {}, make('time', { dateTime: new Date(i.start).toISOString() }, span(i.start, i.end, zone)), make('div', {}, make('p', {}, make('b', {}, i.entry.data.name || i.entry.title), i.entry.data.typeName ? `, ${i.entry.data.typeName}` : ''), make('p', { className: 'read' }, [i.entry.data.detail === i.entry.title ? '' : i.entry.data.detail, i.place].filter(Boolean).join('. ')), b)) }
  place.replaceChildren(...[
    make('header', { className: 'top beside' }, make('div', {}, make('h1', {}, title), make('p', { className: 'sum' }, soon ? [soon.start <= now ? `Until ${timeOf(soon.end, zone)}` : `${timeOf(soon.start, zone)} to ${timeOf(soon.end, zone)}`, soon.entry.data?.group, soon.place].filter(Boolean).join(', ') : 'Classes, duties, meetings and your Google calendars, all in one place.')), add),
    kept ? make('p', { className: 'warn' }, `No connection. This is how it was on ${span(kept, kept, zone).split(' to ')[0]}.`) : null,
    problem ? make('p', { className: 'warn', attributes: { role: 'alert' } }, problem) : null, says,
    requests.length ? make('section', { className: 'asked' }, make('h2', {}, requests.length === 1 ? '1 request waits for your answer' : `${requests.length} requests wait for your answer`), make('ul', { className: 'visits' }, requests.map(entry))) : null,
    week(all, with_), make('ul', { className: 'legend' }, Object.entries(KINDS).map(([k, name]) => make('li', {}, make('i', { className: k }), name))),
    ahead.length ? make('section', { className: 'part' }, make('header', {}, make('h2', {}, 'Meetings ahead')), make('div', { className: 'body' }, make('ul', { className: 'visits when-wide' }, ahead.map(entry)))) : null,
  ].filter(Boolean))
  const grid = place.querySelector('.grid')
  grid.scrollTop = scroll ?? Math.max(0, ((at === today ? Number(local(now, zone)[1].slice(0, 2)) : 8) - 1.5) * HOUR)
}

function week(all, with_) {
  const { zone } = with_, days = weekOf(at), shown = wide.matches ? days : [at], [today, clock] = local(Date.now(), zone)
  const go = async (date) => {
    at = date
    const w = weekOf(at), low = Date.parse(w[0]) - 864e5, high = Date.parse(w[6]) + 2 * 864e5
    if (low < data.from || high > data.to) { // outside of what is loaded: fetch these weeks and keep both
      try { const more = await load(`?from=${low}&to=${high}`), join = (a, b) => [...new Map([...a, ...b].map((e) => [`${e.calendar ?? ''}${e.id}`, e])).values()]; data = { ...data, entries: join(data.entries, more.entries), others: join(data.others, more.others) } } catch (e) { with_.done(e.message); return }
    }
    redraw()
  }
  const turn = (step, name, sign) => { const b = make('button', { type: 'button', className: 'move', ariaLabel: name }, sign); b.onclick = () => go(nextDate(at, step)); return b }
  const back = make('button', { type: 'button', className: 'quiet', disabled: at === today }, 'Today'); back.onclick = () => go(today)
  const pick = make('input', { type: 'date', value: at, ariaLabel: 'Go to a date' }); pick.onchange = () => { if (pick.value) go(pick.value) }
  const parts = new Map(days.map((d) => [d, onDay(all, d, zone)]))
  const open = (i, more = {}, ...inside) => { const b = make('button', { type: 'button', ...more }, inside); b.onclick = (e) => { e.stopPropagation(); look(all.find((x) => x.id === i.id && x.kind === i.kind), with_) }; return b }
  const head = days.map((d) => { const b = make('button', { type: 'button', ariaPressed: String(d === at), className: d === today ? 'today' : '' }, make('span', {}, NAMES[days.indexOf(d)]), make('b', {}, String(Number(d.slice(8)))), parts.get(d).timed.length || parts.get(d).whole.length ? make('i', { title: 'Something is on this day' }) : null); b.onclick = () => go(d); return b })
  const column = (d) => {
    const { timed } = parts.get(d), col = make('div', { className: 'column', ariaLabel: d }, timed.map((i) => open(i, { className: `item ${i.kind}`, style: { top: `${i.from / 60 * HOUR}px`, height: `${Math.max(22, (i.to - i.from) / 60 * HOUR - 2)}px`, left: `calc(${100 * i.lane / i.lanes}% + 1px)`, width: `calc(${100 / i.lanes}% - 3px)` } }, make('b', {}, i.title), i.to - i.from >= 40 ? make('span', {}, i.place || timeOf(i.start, zone)) : null, i.entry.data?.group && i.to - i.from >= 75 ? make('span', {}, i.entry.data.group) : null)))
    if (d === today) col.append(make('i', { className: 'now', style: { top: `${(Number(clock.slice(0, 2)) + Number(clock.slice(3)) / 60) * HOUR}px` } }))
    col.onclick = (e) => { const h = Math.floor((e.clientY - col.getBoundingClientRect().top) / HOUR); edit({ ...with_, date: d, from: `${String(Math.min(22, h)).padStart(2, '0')}:00` }) }
    return col
  }
  const off = new Set(data.settings.off), whole = shown.some((d) => off.has(d) || parts.get(d).whole.length)
  return make('section', { className: 'week-view', ariaLabel: 'Calendar', attributes: { style: `--days:${shown.length}` } },
    make('div', { className: 'steer' }, make('h2', {}, monthName(at.slice(0, 7))), make('div', { className: 'do' }, back, turn(-7, 'Week before', '‹'), turn(7, 'Next week', '›'), pick)),
    make('div', { className: 'heads' }, head),
    whole ? make('div', { className: 'whole' }, shown.map((d) => make('div', {}, off.has(d) ? make('span', { className: 'item off' }, 'No meetings') : null, parts.get(d).whole.map((i) => open(i, { className: `item ${i.kind}` }, i.title))))) : null,
    make('div', { className: 'grid', tabIndex: 0 }, make('div', { className: 'clock' }, Array.from({ length: 24 }, (_, h) => make('span', { style: { top: `${h * HOUR}px` } }, h ? `${String(h).padStart(2, '0')}:00` : ''))), shown.map(column)))
}
