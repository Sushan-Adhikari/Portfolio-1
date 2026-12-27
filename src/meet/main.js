// The page at /meet/: free times from the server, in the visitor's time zone, and a short form.
import '../fonts.css'
import './style.css'
import { SERVER, TURNSTILE_SITE_KEY } from '../config.js'
import { initAnalytics, track } from '../lib/analytics.js'
import { make, twice } from '../lib/dom.js'
import { showCheck } from '../lib/turnstile.js'
import { both, byDay, cityOf, longDay, monthName, timeOf, weeks, zoneList } from './times.js'

const app = document.getElementById('app')
let zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
let offer = null // what the server has free
let length = 0, month = '', day = '', start = 0
let check = null, token = ''
const typed = { name: '', email: '', topic: '' }

async function ask(path, method = 'GET', body) {
  const reply = await fetch(SERVER + path, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body && JSON.stringify(body) }).catch(() => null)
  if (!reply) throw new Error('The server cannot be reached. Please check your connection.')
  const answer = await reply.json().catch(() => ({ message: 'The server had a problem.' }))
  if (!reply.ok) throw Object.assign(new Error(answer.message), answer)
  return answer
}

const page = (title, ...rest) => app.replaceChildren(make('p', { className: 'home' }, make('a', { href: '/' }, 'Sushan Adhikari')), make('h1', {}, title), ...rest.filter(Boolean))
const writeInstead = () => make('p', {}, 'You can also ', make('a', { href: '/#contact' }, 'write a message'), '.')
const failed = (e, again) => page('That did not work', make('p', { attributes: { role: 'alert' } }, e.message), make('p', {}, (() => { const b = make('button', { type: 'button' }, 'Try again'); b.onclick = again; return b })()), writeInstead())

// ---- choosing ----

const now = () => offer.times.find((t) => t.length === length)
const free = () => byDay(now().starts, zone)

async function load() {
  page('Book a meeting', make('p', { className: 'soft', attributes: { role: 'status' } }, 'Looking for free times...'))
  try {
    offer = await ask('/times')
    if (!offer.on) return page('Book a meeting', make('p', {}, offer.message), writeInstead())
    length ||= offer.times[0].length
    show()
  } catch (e) { failed(e, load) }
}

function show(focus) {
  check?.remove(); check = null; token = ''
  const days = free(), months = [...new Set([...days.keys()].map((d) => d.slice(0, 7)))]
  if (!days.has(day)) { day = [...days.keys()][0] ?? ''; month = day.slice(0, 7); start = 0 }
  if (start && !days.get(day).includes(start)) start = 0
  const choice = offer.times.length > 1 && make('fieldset', { className: 'lengths' }, make('legend', {}, 'How long'), offer.times.map((t) => {
    const r = make('input', { type: 'radio', name: 'length', checked: t.length === length }); r.onchange = () => { length = t.length; show('.lengths :checked') }
    return make('label', {}, r, `${t.length} minutes`)
  }))
  const pick = make('select', { id: 'zone' }, zoneList(zone, offer.zone).map(([z, name]) => make('option', { value: z, selected: z === zone }, name))); pick.onchange = () => { zone = pick.value; show('#zone') }
  page('Book a meeting',
    make('p', { className: 'lead' }, offer.note || 'A video call with me, Sushan. Pick a time, and Google sends you an invitation with the link.'),
    make('div', { className: 'options' }, choice, make('div', { className: 'zone' }, make('label', { htmlFor: 'zone' }, 'Your time zone'), pick)),
    days.size ? make('div', { className: 'board' }, calendar(days, months), times(days), form()) : make('p', {}, 'Everything is taken in the next weeks. Please look again in a few days, or ', make('a', { href: '/#contact' }, 'write a message'), '.'),
  )
  if (focus) app.querySelector(focus)?.focus()
}

function calendar(days, months) {
  const at = months.indexOf(month), turn = (step, name) => { const b = make('button', { type: 'button', className: 'turn', ariaLabel: name, disabled: !months[at + step] }, step < 0 ? '‹' : '›'); b.onclick = () => { month = months[at + step]; day = [...days.keys()].find((d) => d.startsWith(month)); start = 0; show(`.turn[aria-label="${name}"]:enabled, .cal [aria-pressed="true"]`) }; return b }
  const busy = byDay(now().taken, zone)
  const cell = (d) => {
    if (!d) return make('td')
    const n = days.get(d)?.length, number = String(Number(d.slice(8)))
    if (!n) return make('td', {}, busy.has(d) ? make('span', { className: 'full', title: 'Busy' }, number, make('i', {}, ' busy')) : make('span', {}, number))
    const b = make('button', { type: 'button', ariaPressed: String(d === day), ariaLabel: `${longDay(days.get(d)[0], zone)}, ${n} free ${n === 1 ? 'time' : 'times'}` }, number)
    b.onclick = () => { day = d; start = 0; show('.times button'); app.querySelector('.times').scrollIntoView({ block: 'nearest' }) }
    return make('td', {}, b)
  }
  return make('div', { className: 'cal' }, make('div', { className: 'month' }, turn(-1, 'Month before'), make('h2', {}, monthName(month)), turn(1, 'Next month')),
    make('table', {}, make('thead', {}, make('tr', {}, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((n) => make('th', { scope: 'col' }, n)))), make('tbody', {}, weeks(month).map((w) => make('tr', {}, w.map(cell))))))
}

function times(days) {
  return make('div', { className: 'times' }, make('h2', {}, longDay(days.get(day)[0], zone)), make('ul', {}, [...days.get(day), ...(byDay(now().taken, zone).get(day) ?? [])].sort((a, b) => a - b).map((s) => {
    if (!days.get(day).includes(s)) return make('li', { className: 'taken' }, make('s', {}, timeOf(s, zone)), ' Busy')
    const b = make('button', { type: 'button', ariaPressed: String(s === start) }, timeOf(s, zone)); b.onclick = () => { start = s; show(typed.name ? '#send' : '#name') }
    return make('li', {}, b)
  })))
}

function form() {
  if (!start) return make('p', { className: 'hint soft' }, 'Pick a time to continue.')
  const field = (id, label, more = {}, tag = 'input') => { const f = make(tag, { id, name: id, required: true, value: typed[id], ...more }); f.oninput = () => { typed[id] = f.value }; return make('div', { className: 'field' }, make('label', { htmlFor: id }, label), f) }
  const { mine, theirs } = both(start, length, zone, offer.zone), box = make('div', { className: 'check' }), says = make('p', { className: 'says', attributes: { role: 'alert' } }), send = make('button', { id: 'send' }, 'Book this time')
  const f = make('form', {}, make('h2', {}, `${longDay(start, zone)}, ${mine}`), theirs ? make('p', { className: 'soft' }, `${theirs}.`) : null,
    field('name', 'Your name', { autocomplete: 'name', maxLength: 80, minLength: 2 }), field('email', 'Your email', { type: 'email', autocomplete: 'email', maxLength: 120 }),
    field('topic', 'What would you like to talk about?', { rows: 3, maxLength: 400, minLength: 5 }, 'textarea'), box, send, says,
    make('p', { className: 'small soft' }, 'Your name, email and topic go into my Google Calendar and mail. This site does not keep them.'))
  let waiting = false // the button was pressed before the check had finished
  const idle = (text) => { waiting = false; send.disabled = false; send.textContent = 'Book this time'; says.textContent = text }
  const blocked = () => idle('The check that you are a person did not load. Please turn off your blocker for this page.')
  showCheck(box, { siteKey: TURNSTILE_SITE_KEY, onToken: (t) => { token = t; if (t && waiting) { waiting = false; f.requestSubmit() } }, onError: blocked }).then((c) => { if (box.isConnected) check = c; else c.remove() }).catch(blocked)
  f.onsubmit = async (e) => {
    e.preventDefault()
    send.disabled = true; send.textContent = 'Booking...'; says.textContent = ''
    if (!token) { waiting = true; return }
    try {
      const { meeting } = await ask('/meetings', 'POST', { ...typed, start, length, zone, token })
      track('link', 'Meetings / Booked')
      history.replaceState(null, '', `?m=${meeting.id}`)
      made(meeting, true)
    } catch (problem) {
      if (problem.taken) { offer = await ask('/times').catch(() => offer); start = 0; show('.times button'); app.querySelector('.hint')?.replaceChildren(problem.message); return }
      check?.reset(); idle(problem.message)
    }
  }
  return f
}

// ---- a meeting that is made ----

function made(m, fresh) {
  const { mine } = both(m.start, (m.end - m.start) / 60e3, zone, zone), past = m.end < Date.now()
  page(fresh ? 'See you then' : past ? 'This meeting is over' : 'Your meeting',
    make('p', { className: 'lead' }, make('b', {}, `${longDay(m.start, zone)}, ${mine}`), ` (time in ${cityOf(zone)})`),
    fresh ? make('p', {}, `Google has sent an invitation to ${m.email}. If it does not arrive in a few minutes, look in the spam folder, or keep the address of this page.`) : make('p', {}, `With ${m.name}, about: ${m.topic}`),
    m.meet && !past ? make('p', {}, make('a', { className: 'button', href: m.meet, target: '_blank', rel: 'noopener' }, 'Open Google Meet')) : null,
    m.start > Date.now() ? make('p', {}, 'Does the time not suit you any more? ', twice('Cancel the meeting', 'Press again to cancel it', async () => { await ask(`/meetings/${m.id}`, 'DELETE'); page('Cancelled', make('p', {}, 'The meeting is out of both calendars.'), make('p', {}, make('a', { href: '/meet/' }, 'Pick another time'))) })) : null)
}

async function look(id) {
  page('Your meeting', make('p', { className: 'soft', attributes: { role: 'status' } }, 'Looking it up...'))
  try { made((await ask(`/meetings/${id}`)).meeting) } catch (e) { page('Your meeting', make('p', { attributes: { role: 'alert' } }, e.message), make('p', {}, make('a', { href: '/meet/' }, 'Pick a time'))) }
}

const id = new URLSearchParams(location.search).get('m')
if (!SERVER || !TURNSTILE_SITE_KEY) page('Book a meeting', make('p', {}, 'Meetings cannot be booked at the moment.'), writeInstead())
else if (/^[a-v0-9]{26,60}$/.test(id ?? '')) look(id)
else { load(); initAnalytics(); track('link', 'Meetings / Page opened') }
