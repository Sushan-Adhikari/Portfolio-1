// The page at /meet/: free times from the server, in the visitor's time zone, and a short form.
import '../fonts.css'
import './style.css'
import { atNight } from '../../worker/src/slots.js'
import { SERVER, TURNSTILE_SITE_KEY } from '../config.js'
import { initAnalytics, track } from '../lib/analytics.js'
import { make, twice } from '../lib/dom.js'
import { showCheck } from '../lib/turnstile.js'
import { both, byDay, cityOf, longDay, monthName, peopleIn, timeOf, weeks, zoneList } from './times.js'

const app = document.getElementById('app'), search = new URLSearchParams(location.search)
let zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
let offer = null // what the server offers: kinds of meetings, and times for each way and length
let kind = null, how = '', length = 0, month = '', day = '', start = 0
let check = null, token = ''
const typed = { name: '', email: '', others: [], detail: '', note: '', date: '', time: '', long: '60', place: '' }
const HOW = { online: 'Online', person: 'In person' }

async function ask(path, method = 'GET', body) {
  const reply = await fetch(SERVER + path, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body && JSON.stringify(body) }).catch(() => null)
  if (!reply) throw new Error('The server cannot be reached. Please check your connection.')
  const answer = await reply.json().catch(() => ({ message: 'The server had a problem.' }))
  if (!reply.ok) throw Object.assign(new Error(answer.message), answer)
  return answer
}

const page = (title, ...rest) => app.replaceChildren(make('p', { className: 'home' }, make('a', { href: '/' }, 'Sushan Adhikari')), make('h1', {}, title), ...rest.filter(Boolean), make('p', { className: 'back' }, make('a', { href: '/' }, 'Back to my website')))
const writeInstead = () => make('p', {}, 'You can also ', make('a', { href: '/#contact' }, 'write a message'), '.')
const failed = (e, again) => page('That did not work', make('p', { attributes: { role: 'alert' } }, e.message), make('p', {}, (() => { const b = make('button', { type: 'button' }, 'Try again'); b.onclick = again; return b })()), writeInstead())

// ---- choosing ----

const NONE = { free: [], taken: [] }
const now = () => {
  const all = offer.times[`${how} ${length}`] ?? NONE, day = (list) => (offer.night ? list.filter((t) => !atNight(t, how, zone, offer.zone)) : list)
  return { free: day(all.free), taken: day(all.taken) }
}
const refresh = async () => { offer = await ask(`/times?for=${encodeURIComponent(search.get('for') ?? '')}`) }

async function load() {
  page('Book a meeting', make('p', { className: 'soft', attributes: { role: 'status' } }, 'Looking for free times...'))
  try {
    await refresh()
    if (!offer.on) return page('Book a meeting', make('p', {}, offer.message), writeInstead())
    if (offer.types.length === 1) kind = offer.types[0]
    settle(); show()
  } catch (e) { failed(e, load) }
}

/** Keeps the way and the length when the kind of meeting has them, and takes its first ones otherwise. */
function settle() {
  const k = kind ?? offer.types.find((t) => t.way !== 'propose')
  if (!k) return
  if (!k.how.includes(how)) how = k.how[0]
  if (!k.lengths.includes(length)) length = k.lengths[0]
}

const radios = (title, name, options, now, choose) => options.length > 1 && make('fieldset', { className: 'choice' }, make('legend', {}, title), options.map(([value, label]) => {
  const r = make('input', { type: 'radio', name, checked: value === now }); r.onchange = () => { choose(value); show(`[name="${name}"]:checked`) }
  return make('label', {}, r, label)
}))

function show(focus) {
  check?.remove(); check = null; token = ''
  const only = offer.types.length === 1, propose = kind?.way === 'propose'
  const about = make('select', { id: 'kind' }, make('option', { value: '', disabled: true, selected: !kind }, 'Please choose'), offer.types.map((t) => make('option', { value: t.id, selected: t === kind }, t.name)))
  about.onchange = () => { kind = offer.types.find((t) => t.id === about.value); settle(); show('#kind') }
  const shape = kind ?? offer.types.find((t) => t.way !== 'propose')
  const pick = make('select', { id: 'zone' }, zoneList(zone, offer.zone).map(([z, name]) => make('option', { value: z, selected: z === zone }, name))); pick.onchange = () => { zone = pick.value; show('#zone') }
  page(only ? kind.name : 'Book a meeting',
    make('p', { className: 'lead' }, (only && kind.about) || offer.note || 'With me, Sushan. Choose what it is about, pick a free time, and Google sends you an invitation.'),
    make('div', { className: 'options' },
      only ? null : make('div', { className: 'zone' }, make('label', { htmlFor: 'kind' }, 'What is it about?'), about, kind?.about ? make('p', { className: 'small soft' }, kind.about) : null),
      shape && radios('How', 'how', shape.how.map((h) => [h, HOW[h]]), how, (h) => { how = h }),
      shape && !propose && radios('How long', 'length', shape.lengths.map((l) => [l, `${l} minutes`]), length, (l) => { length = l }),
      make('div', { className: 'zone' }, make('label', { htmlFor: 'zone' }, 'Times are shown for'), pick)),
    !propose && how === 'person' && offer.place ? make('p', { className: 'where' }, 'We meet here: ', make('b', {}, offer.place), '.') : null,
    propose ? make('div', { className: 'alone' }, form()) : board())
  if (focus) app.querySelector(focus)?.focus()
}

function board() {
  const days = byDay(now().free, zone), months = [...new Set([...days.keys()].map((d) => d.slice(0, 7)))]
  if (!days.has(day)) { day = [...days.keys()][0] ?? ''; month = day.slice(0, 7); start = 0 }
  if (start && !days.get(day).includes(start)) start = 0
  if (!days.size) return make('p', {}, 'Nothing is free in the next weeks. Please look again in a few days, or ', make('a', { href: '/#contact' }, 'write a message'), '.')
  return make('div', { className: 'board' }, calendar(days, months), times(days), start && kind ? form() : make('p', { className: 'hint soft' }, start ? make('a', { href: '#kind' }, 'Please choose above what it is about.') : 'Pick a time to continue.'))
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
    const b = make('button', { type: 'button', ariaPressed: String(s === start) }, timeOf(s, zone)); b.onclick = () => { start = s; show(!kind ? '#kind' : typed.name ? '#send' : '#name') }
    return make('li', {}, b)
  })))
}

/** Everybody else, each with an email and, if they like, a name. */
function others() {
  const list = make('ul', { className: 'others' }), add = make('button', { type: 'button', className: 'quiet' }, 'Add another person')
  const draw = (focus) => {
    list.replaceChildren(...typed.others.map((person, i) => {
      const field = (key, more) => { const f = make('input', { value: person[key], ...more }); f.oninput = () => { person[key] = f.value }; return f }
      const name = field('name', { maxLength: 60, ariaLabel: `Name of person ${i + 2}, can be empty`, placeholder: 'Name (optional)' })
      const email = field('email', { type: 'email', required: true, maxLength: 120, ariaLabel: `Email of person ${i + 2}`, placeholder: 'Email' })
      const away = make('button', { type: 'button', className: 'quiet', ariaLabel: `Remove person ${i + 2}` }, 'Remove')
      // several people can be pasted at once, as they stand in a mail
      for (const f of [name, email]) f.onpaste = (e) => {
        const all = peopleIn(e.clipboardData.getData('text'))
        if (all.length < 2 && !all[0]?.name) return
        e.preventDefault(); typed.others.splice(i, 1, ...all); typed.others.length = Math.min(8, typed.others.length); draw()
      }
      away.onclick = () => { typed.others.splice(i, 1); draw(); add.focus() }
      return make('li', {}, name, email, away)
    }))
    add.hidden = typed.others.length >= 8
    if (focus) list.lastChild?.querySelector('input').focus()
  }
  add.onclick = () => { typed.others.push({ name: '', email: '' }); draw(true) }
  draw()
  return make('div', { className: 'field' }, make('b', {}, 'Who else joins?'), list, make('p', { className: 'small soft' }, 'Everybody gets the invitation. ', add))
}

const LONG = [['30', '30 minutes'], ['60', '1 hour'], ['120', '2 hours'], ['180', '3 hours'], ['240', '4 hours'], ['360', '6 hours'], ['480', 'The whole day']]

function form() {
  const propose = kind.way === 'propose', word = { book: 'Book this time', ask: 'Ask for this time', propose: 'Send the invitation' }[kind.way]
  const field = (id, label, more = {}, tag = 'input') => { const f = make(tag, { id, name: id, required: true, value: typed[id], ...more }); f.oninput = () => { typed[id] = f.value }; return make('div', { className: 'field' }, make('label', { htmlFor: id }, label, more.required === false ? make('span', { className: 'soft' }, ' (can be empty)') : null), f) }
  const { mine, theirs } = start ? both(start, length, zone, offer.zone) : {}, box = make('div', { className: 'check' }), says = make('p', { className: 'says', attributes: { role: 'alert' } }), send = make('button', { id: 'send' }, word)
  const long = make('select', { id: 'long' }, LONG.map(([v, name]) => make('option', { value: v, selected: v === typed.long }, name))); long.onchange = () => { typed.long = long.value }
  const f = make('form', {},
    propose ? make('div', { className: 'when' }, field('date', 'Date', { type: 'date', min: new Date().toISOString().slice(0, 10) }), field('time', 'Starts at', { type: 'time' }), make('div', { className: 'field' }, make('label', { htmlFor: 'long' }, 'Takes'), long)) : [make('h2', {}, `${longDay(start, zone)}, ${mine}`), theirs ? make('p', { className: 'soft' }, `${theirs}.`) : null],
    propose ? (how === 'person' ? field('place', 'Where', { maxLength: 200, minLength: 3 }) : field('place', 'Link to join', { maxLength: 200, required: false })) : null,
    kind.question ? field('detail', kind.question, { maxLength: 120, minLength: 2 }) : null,
    field('name', 'Your name', { autocomplete: 'name', maxLength: 80, minLength: 2 }), field('email', 'Your email', { type: 'email', autocomplete: 'email', maxLength: 120 }), others(),
    field('note', 'A note for me', { rows: 3, maxLength: 800, required: false }, 'textarea'), box, send, says,
    make('p', { className: 'small soft' }, kind.way === 'book' ? '' : 'I answer by mail. ', 'Only I read the note. What you write here goes into my Google Calendar and mail.'))
  let waiting = false // the button was pressed before the check had finished
  const idle = (text) => { waiting = false; send.disabled = false; send.textContent = word; says.textContent = text }
  const blocked = () => idle('The check that you are a person did not load. Please turn off your blocker for this page.')
  showCheck(box, { siteKey: TURNSTILE_SITE_KEY, onToken: (t) => { token = t; if (t && waiting) { waiting = false; f.requestSubmit() } }, onError: blocked }).then((c) => { if (box.isConnected) check = c; else c.remove() }).catch(blocked)
  f.onsubmit = async (e) => {
    e.preventDefault()
    send.disabled = true; send.textContent = 'One moment...'; says.textContent = ''
    if (!token) { waiting = true; return }
    const { long: minutes, ...rest } = typed
    try {
      const { meeting } = await ask('/meetings', 'POST', { ...rest, type: kind.id, how, start, length: propose ? Number(minutes) : length, zone, token })
      track('link', 'Meetings / Booked')
      history.replaceState(null, '', `?m=${meeting.id}`)
      made(meeting, true)
    } catch (problem) {
      if (problem.taken) { await refresh().catch(() => {}); start = 0; show('.times button'); app.querySelector('.hint')?.replaceChildren(problem.message); return }
      check?.reset(); idle(problem.message)
    }
  }
  return f
}

// ---- a meeting that is made ----

function made(m, fresh) {
  const { mine } = both(m.start, (m.end - m.start) / 60e3, zone, zone), past = m.end < Date.now(), all = m.others.length > (m.email ? 0 : 1)
  const title = m.waiting ? (fresh ? `Thank you, ${m.name}. Your request is with me` : 'Waiting for my answer') : fresh ? `Hi ${m.name}, see you then` : past ? 'This meeting is over' : m.title
  const guests = [m.email ? { name: m.name, email: m.email } : null, ...m.others].filter(Boolean), list = guests.length ? make('ul', { className: 'guests' }, guests.map((g) => make('li', {}, g.name ? [make('b', {}, g.name), ', '] : null, g.email))) : null
  const link = /^https?:\/\/\S+$/.test(m.place) ? make('a', { href: m.place, target: '_blank', rel: 'noopener' }, m.place) : m.place
  page(title,
    make('p', { className: 'lead' }, make('b', {}, `${longDay(m.start, zone)}, ${mine}`), ` (time in ${cityOf(zone)})`),
    m.place ? make('p', {}, m.how === 'online' ? 'Link: ' : 'Place: ', link) : null,
    m.detail && !fresh ? make('p', {}, m.detail) : null,
    m.waiting ? make('p', {}, `I will answer to ${m.email}. When I say yes, Google sends the invitation${all ? ' to all of you:' : '.'}`) : list ? make('p', {}, fresh ? 'Google has sent an invitation to:' : 'Invited:') : null,
    m.waiting && !all ? null : list,
    fresh && !m.waiting ? make('p', {}, 'If it does not arrive in a few minutes, look in the spam folder, or keep the address of this page.') : null,
    m.waiting ? make('p', {}, 'You can keep the address of this page to look again.') : null,
    m.meet && !past ? make('p', {}, make('a', { className: 'button', href: m.meet, target: '_blank', rel: 'noopener' }, 'Open Google Meet')) : null,
    m.start > Date.now() ? make('p', {}, m.waiting ? 'Not needed any more? ' : 'Does the time not suit you any more? ', twice(m.waiting ? 'Take the request back' : all ? 'Cancel for everybody' : 'Cancel the meeting', 'Press again to be sure', async () => { await ask(`/meetings/${m.id}`, 'DELETE'); page('Cancelled', make('p', {}, m.waiting ? 'Your request is taken back.' : 'The meeting is out of all calendars.'), make('p', {}, make('a', { href: '/meet/' }, 'Pick another time'))) })) : null)
}

async function look(id) {
  page('Your meeting', make('p', { className: 'soft', attributes: { role: 'status' } }, 'Looking it up...'))
  try { made((await ask(`/meetings/${id}`)).meeting) } catch (e) { page('Your meeting', make('p', { attributes: { role: 'alert' } }, e.message), make('p', {}, make('a', { href: '/meet/' }, 'Pick a time'))) }
}

const id = search.get('m')
if (!SERVER || !TURNSTILE_SITE_KEY) page('Book a meeting', make('p', {}, 'Meetings cannot be booked at the moment.'), writeInstead())
else if (/^[a-v0-9]{26,60}$/.test(id ?? '')) look(id)
else { load(); initAnalytics(); track('link', 'Meetings / Page opened') }
