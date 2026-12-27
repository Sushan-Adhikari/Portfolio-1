// Meetings that are booked, and when people can book.
import { make, twice } from '../lib/dom.js'
import { both, cityOf, longDay, zoneList } from '../meet/times.js'
import { ask } from './door.js'

const DAYS = [[1, 'Monday'], [2, 'Tuesday'], [3, 'Wednesday'], [4, 'Thursday'], [5, 'Friday'], [6, 'Saturday'], [0, 'Sunday']]
const ANSWERS = { accepted: 'Accepted the invitation.', declined: 'Declined the invitation.', tentative: 'Answered "maybe".', needsAction: 'Has not answered the invitation yet.' }
const part = (title, note, ...content) => make('section', { className: 'part' }, make('header', {}, make('h2', {}, title), note ? make('p', {}, note) : null), make('div', { className: 'body' }, content))

export async function showMeetings(place) {
  const { settings, connected, meetings, problem } = await ask('/schedule')
  if (!place.isConnected) return
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone, next = meetings.filter((m) => m.end > Date.now())
  const title = !connected ? 'Google Calendar is not connected' : !settings.on ? 'Booking is off' : next.length ? `${next.length} ${next.length === 1 ? 'meeting' : 'meetings'} ahead` : 'No meetings ahead'
  place.replaceChildren(
    make('header', { className: 'top' }, make('div', {}, make('h1', {}, title), make('p', { className: 'sum' }, connected ? ['People book at ', make('a', { href: '/meet/', target: '_blank' }, 'www.sushanadhikari.com.np/meet'), '. You can put this link into a mail.'] : ['Run this once in the Terminal: ', make('code', {}, 'cd ~/Desktop/Project/cloudflare-setup && node setup.mjs google')]))),
    problem ? make('p', { className: 'warn', attributes: { role: 'alert' } }, problem) : '',
    connected ? part('Booked', 'From Google Calendar. Things you change there count here too.', next.length ? make('ul', { className: 'visits' }, next.map((m) => meeting(m, zone, place))) : make('p', { className: 'nothing' }, 'Nobody has booked a time that is still ahead.')) : '',
    part('When you have time', 'Whatever else is in your Google calendars is left out by itself.', hours(settings, connected, place)),
  )
}

function meeting(m, zone, place) {
  const { mine } = both(m.start, (m.end - m.start) / 60e3, zone, zone), theirs = m.zone ? both(m.start, 30, zone, m.zone).theirs : ''
  return make('li', {}, make('time', { dateTime: new Date(m.start).toISOString() }, longDay(m.start, zone), make('br'), mine),
    make('div', {}, make('p', {}, make('b', {}, m.name), ', ', make('a', { href: `mailto:${encodeURIComponent(m.email).replace('%40', '@')}` }, m.email), theirs ? `. For them it is ${theirs}` : '', '.'), make('p', {}, m.topic), make('p', { className: 'read' }, ANSWERS[m.answer] ?? ''),
      make('p', { className: 'do' }, m.meet ? make('a', { href: m.meet, target: '_blank', rel: 'noopener' }, 'Google Meet') : null, m.link ? make('a', { href: m.link, target: '_blank', rel: 'noopener' }, 'Open in the calendar') : null, twice('Cancel', 'Press again to cancel and tell them', async () => { await ask(`/schedule/${m.id}`, 'DELETE'); await showMeetings(place) }))))
}

function hours(settings, connected, place) {
  const s = structuredClone(settings), says = make('p', { className: 'says', attributes: { role: 'status' } }), save = make('button', {}, 'Save')
  const row = (label, field, after) => make('div', { className: 'row' }, make('label', { htmlFor: field.id }, label), make('span', {}, field, after ? [' ', after] : ''))
  const number = (key, min, max) => { const i = make('input', { id: `m-${key}`, type: 'number', min, max, required: true, value: s[key] }); i.oninput = () => { s[key] = i.valueAsNumber }; return i }
  const on = make('input', { type: 'checkbox', checked: s.on, disabled: !connected }); on.onchange = () => { s.on = on.checked }
  const zone = make('select', { id: 'm-zone' }, zoneList(s.zone).map(([z, name]) => make('option', { value: z, selected: z === s.zone }, name))); zone.onchange = () => { s.zone = zone.value }
  const note = make('textarea', { id: 'm-note', rows: 2, maxLength: 400, value: s.note, placeholder: 'A video call with me, Sushan. Pick a time, and Google sends you an invitation with the link.' }); note.oninput = () => { s.note = note.value }

  const week = make('ul', { className: 'week' })
  const drawWeek = () => week.replaceChildren(...DAYS.map(([d, name]) => {
    const spans = s.week[d] ??= [], add = make('button', { type: 'button', className: 'quiet', ariaLabel: `Add a time on ${name}` }, spans.length ? 'Add' : 'Add a time')
    add.onclick = () => { const last = spans.at(-1)?.[1]; spans.push(last && last < '22:00' ? [last, `${String(Number(last.slice(0, 2)) + 1).padStart(2, '0')}${last.slice(2)}`] : ['19:00', '21:00']); drawWeek() }
    return make('li', {}, make('b', {}, name), make('div', {}, spans.map((span, i) => {
      const time = (k, label) => { const t = make('input', { type: 'time', required: true, value: span[k], ariaLabel: `${name}, ${label}` }); t.oninput = () => { span[k] = t.value }; return t }
      const away = make('button', { type: 'button', className: 'quiet', ariaLabel: `Remove this time on ${name}` }, 'Remove'); away.onclick = () => { spans.splice(i, 1); drawWeek() }
      return make('span', { className: 'span' }, time(0, 'from'), 'to', time(1, 'until'), away)
    }), add))
  }))
  drawWeek()

  const off = make('div', { className: 'chips' }), date = make('input', { type: 'date', id: 'm-off' }), addDay = make('button', { type: 'button', className: 'second' }, 'Add')
  const drawOff = () => off.replaceChildren(...s.off.sort().map((d) => { const b = make('button', { type: 'button', className: 'chip', ariaLabel: `Remove ${d}` }, new Date(`${d}T12:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }), ' ×'); b.onclick = () => { s.off = s.off.filter((x) => x !== d); drawOff() }; return b }))
  addDay.onclick = () => { if (date.value && !s.off.includes(date.value)) { s.off.push(date.value); drawOff() } date.value = '' }
  drawOff()

  const form = make('form', { className: 'hours' },
    make('label', { className: 'mine' }, on, connected ? 'People can book meetings' : 'People can book meetings (connect Google Calendar first)'),
    make('p', { className: 'read' }, `Times are in the zone of ${cityOf(s.zone)}. Visitors see them in their own.`), week,
    make('fieldset', {}, make('legend', {}, 'Lengths people can choose'), [15, 30, 45, 60].map((l) => { const c = make('input', { type: 'checkbox', checked: s.lengths.includes(l) }); c.onchange = () => { s.lengths = c.checked ? [...s.lengths, l] : s.lengths.filter((x) => x !== l) }; return make('label', { className: 'mine' }, c, `${l} minutes`) })),
    row('Book at the latest', number('notice', 1, 336), 'hours before'), row('Book at the earliest', number('ahead', 1, 60), 'days before'), row('Free time around other things', number('gap', 0, 120), 'minutes'), row('At most', number('most', 1, 12), 'meetings a day'),
    row('Time zone', zone), row('Days off', date, addDay), off, row('Text on the page', note), make('div', { className: 'do' }, save, says))
  form.onsubmit = async (e) => {
    e.preventDefault(); save.disabled = true; says.textContent = ''
    try {
      if (date.value) addDay.onclick()
      await ask('/schedule', 'PUT', s)
      await showMeetings(place)
      const done = place.querySelector('.says'); if (done) { done.textContent = 'Saved.'; done.scrollIntoView({ block: 'nearest' }) }
    } catch (problem) { says.textContent = problem.message; save.disabled = false }
  }
  return form
}
