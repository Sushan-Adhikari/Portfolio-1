// The owner's whole calendar: classes, duties, meetings, and everything else from Google. Visitors never see this.
import { local, nextDate } from '../../worker/src/slots.js'
import { make } from '../lib/dom.js'
import { dayOf, longDay, monthName, timeOf } from '../meet/times.js'
import { ask } from './door.js'
import { edit, look, span } from './entry.js'
import { items, KINDS, next, onDay, once, weekOf } from './items.js'

const NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], HOUR = 52, wide = matchMedia('(min-width: 861px)')
// `alone`: one day over the whole width. Phones always show one
let data = null, at = '', stale = 0, alone = false, redraw = () => {}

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

const EASY = 'T12:00Z' // the middle of a date, for its name
const nameOf = (date) => longDay(Date.parse(date + EASY), 'UTC')
/** "Tomorrow, 17:00 to 17:30", and the date when it is later. */
const soonOr = (start, end, zone, today) => { const d = dayOf(start, zone), near = d === today ? 'Today' : d === nextDate(today) ? 'Tomorrow' : ''; return near && dayOf(end - 1, zone) === d ? `${near}, ${timeOf(start, zone)} to ${timeOf(end, zone)}` : span(start, end, zone) }

function draw(place, says, done) {
  const { settings: { zone }, problem, kept } = data, all = items(data), now = Date.now(), with_ = { zone, done, data }, today = dayOf(now, zone)
  const scroll = place.querySelector('.grid')?.scrollTop, soon = next(all, now)
  const requests = once(all.filter((i) => i.kind === 'request' && i.end > now)), ahead = once(all.filter((i) => i.kind === 'meeting' && i.end > now && i !== soon))
  dispatchEvent(new CustomEvent('waiting', { detail: requests.length }))
  const line = (i, about, more = '') => { const b = make('button', { type: 'button', className: `line ${more}` }, make('span', {}, soonOr(i.start, i.end, zone, today), i.entry.data?.weekly ? ', and every week' : null), make('b', {}, i.entry.data?.name || i.title), about ? make('span', {}, about) : null); b.onclick = () => look(i, with_); return make('li', {}, b) }
  const what = (i) => [i.entry.data.typeName, i.entry.data.detail === i.entry.title ? '' : i.entry.data.detail].filter(Boolean).join(': ')
  const list = (title, className, ...rows) => make('section', { className }, make('h2', {}, title), make('ul', {}, rows))
  const join = soon?.entry.meet && soon.start - now < 30 * 60e3 ? make('a', { className: 'button', href: soon.entry.meet, target: '_blank', rel: 'noopener' }, 'Join Google Meet') : null
  place.replaceChildren(...[
    make('div', { className: 'calendar' }, ...[
      steer(with_, today),
      kept ? make('p', { className: 'warn' }, `No connection. This is how it was on ${span(kept, kept, zone).split(' to ')[0]}.`) : null,
      problem ? make('p', { className: 'warn', attributes: { role: 'alert' } }, problem) : null, says,
      make('aside', {}, ...[
        soon ? list(soon.start <= now ? 'Now' : 'Next', 'soon', line(soon, [soon.place, soon.entry.data?.group].filter(Boolean).join(', '), `item ${soon.kind}`), join) : list('Next', 'soon', make('li', { className: 'nothing' }, 'Nothing in the next 24 hours.')),
        requests.length ? list('Waiting for your answer', 'asked', ...requests.map((i) => line(i, what(i)))) : null,
        ahead.length ? list('Meetings ahead', 'ahead', ...ahead.slice(0, 8).map((i) => line(i, what(i)))) : null,
      ].filter(Boolean)),
      make('div', { className: 'main' }, week(all, with_), make('ul', { className: 'legend' }, Object.entries(KINDS).map(([k, name]) => make('li', {}, make('i', { className: k }), name)))),
    ].filter(Boolean)),
  ])
  const grid = place.querySelector('.grid')
  grid.scrollTop = scroll ?? Math.max(0, ((at === today ? Number(local(now, zone)[1].slice(0, 2)) : 8) - 1.5) * HOUR)
}

/** Shows another date, and fetches its weeks when they are not loaded yet. */
async function go(date, with_) {
  at = date
  const w = weekOf(at), low = Date.parse(w[0]) - 864e5, high = Date.parse(w[6]) + 2 * 864e5
  if (low < data.from || high > data.to) { // fetch these weeks and keep both
    try { const more = await load(`?from=${low}&to=${high}`), join = (a, b) => [...new Map([...a, ...b].map((e) => [`${e.calendar ?? ''}${e.id}`, e])).values()]; data = { ...data, entries: join(data.entries, more.entries), others: join(data.others, more.others) } } catch (e) { with_.done(e.message); return }
  }
  await redraw()
}

/** The line on top: what is shown, how to get somewhere else, and "New". */
function steer(with_, today) {
  const oneDay = alone && wide.matches, by = oneDay ? 1 : 7 // phones have the days of the week below to go from one to the next
  const button = (label, action, more = {}) => { const b = make('button', { type: 'button', ...more }, label); b.onclick = action; return b }
  const pick = make('input', { type: 'date', value: at, tabIndex: -1, ariaLabel: 'Go to a date' }); pick.onchange = () => { if (pick.value) go(pick.value, with_) }
  const month = make('h1', {}, button([oneDay ? nameOf(at) : monthName(at.slice(0, 7)), make('i', {}, ' ▾')], () => { try { pick.showPicker() } catch { pick.focus() } }, { className: 'month', title: 'Go to a date' }), pick)
  const view = (one, name) => button(name, () => { alone = one; redraw() }, { ariaPressed: String(alone === one) })
  return make('header', { className: 'steer' }, month,
    make('div', { className: 'do' }, button('‹', () => go(nextDate(at, -by), with_), { className: 'move', ariaLabel: by === 1 ? 'Day before' : 'Week before' }), button('Today', () => go(today, with_), { className: 'second', disabled: at === today }), button('›', () => go(nextDate(at, by), with_), { className: 'move', ariaLabel: by === 1 ? 'Next day' : 'Next week' })),
    make('div', { className: 'periods', role: 'group', ariaLabel: 'How much to show' }, view(true, 'Day'), view(false, 'Week')),
    button('New', () => edit({ ...with_, date: at }), { className: 'new' }))
}

function week(all, with_) {
  const { zone } = with_, days = weekOf(at), oneDay = alone || !wide.matches, shown = oneDay ? [at] : days, [today, clock] = local(Date.now(), zone)
  const parts = new Map(days.map((d) => [d, onDay(all, d, zone)]))
  const open = (i, more = {}, ...inside) => { const b = make('button', { type: 'button', ...more }, inside); b.onclick = (e) => { e.stopPropagation(); look(all.find((x) => x.id === i.id && x.kind === i.kind), with_) }; return b }
  const head = days.map((d, n) => {
    const b = make('button', { type: 'button', ariaPressed: String(oneDay && d === at), ariaLabel: `${nameOf(d)}${oneDay ? '' : ', show the whole day'}`, className: d === today ? 'today' : '' }, make('span', {}, NAMES[n]), make('b', {}, String(Number(d.slice(8)))), parts.get(d).timed.length || parts.get(d).whole.length ? make('i', { title: 'Something is on this day' }) : null)
    b.onclick = async () => { alone = true; await go(d, with_); document.querySelector('.heads [aria-pressed="true"]')?.focus() }
    return b
  })
  // as many lines as there is room for. A single day has the width for more in each of them
  const inside = (i) => {
    const d = i.entry.data ?? {}, room = Math.floor(((i.to - i.from) / 60 * HOUR - 8) / 17) - 1
    if (!oneDay) return [i.place.replace(/, Room /, ', ') || timeOf(i.start, zone), i.to - i.from >= 75 && d.group].filter(Boolean).slice(0, Math.max(0, room))
    return [[`${timeOf(i.start, zone)} to ${timeOf(i.end, zone)}`, i.place].filter(Boolean).join(', '), d.group, d.teacher && `With ${d.teacher}`, d.typeName && [d.typeName, d.detail].filter(Boolean).join(': '), d.agenda || d.note || i.entry.note].filter(Boolean).slice(0, Math.max(1, room))
  }
  // the name takes the lines that are left, so that the room can always be read
  const name = (i) => make('b', { style: { webkitLineClamp: String(Math.max(1, Math.floor(((i.to - i.from) / 60 * HOUR - 5) / 17) - (oneDay && i.to - i.from < 45 ? 0 : inside(i).length + (i.to - i.from < 90 ? 0 : 1)))) } }, i.title)
  const column = (d) => {
    const col = make('div', { className: 'column', ariaLabel: d }, parts.get(d).timed.map((i) => open(i, { className: `item ${i.kind}${oneDay && i.to - i.from < 45 ? ' short' : i.to - i.from < 90 ? ' tight' : ''}`, style: { top: `${i.from / 60 * HOUR}px`, height: `${Math.max(22, (i.to - i.from) / 60 * HOUR - 2)}px`, left: `calc(${100 * i.lane / i.lanes}% + 1px)`, width: `calc(${100 / i.lanes}% - 3px)` } }, name(i), inside(i).map((t) => make('span', {}, t)))))
    if (d === today) col.append(make('i', { className: 'now', style: { top: `${(Number(clock.slice(0, 2)) + Number(clock.slice(3)) / 60) * HOUR}px` } }))
    col.onclick = (e) => { const h = Math.floor((e.clientY - col.getBoundingClientRect().top) / HOUR); edit({ ...with_, date: d, from: `${String(Math.min(22, h)).padStart(2, '0')}:00` }) }
    return col
  }
  const off = new Set(data.settings.off), whole = shown.some((d) => off.has(d) || parts.get(d).whole.length)
  return make('section', { className: `week-view${oneDay ? ' day' : ''}`, ariaLabel: 'Calendar', attributes: { style: `--days:${shown.length}` } },
    make('div', { className: 'heads' }, head),
    whole ? make('div', { className: 'whole' }, shown.map((d) => make('div', {}, off.has(d) ? make('span', { className: 'item off' }, 'No meetings') : null, parts.get(d).whole.map((i) => open(i, { className: `item ${i.kind}` }, i.title))))) : null,
    make('div', { className: 'grid', tabIndex: 0 }, make('div', { className: 'clock' }, Array.from({ length: 24 }, (_, h) => make('span', { style: { top: `${h * HOUR}px` } }, h ? `${String(h).padStart(2, '0')}:00` : ''))), shown.map(column)))
}
