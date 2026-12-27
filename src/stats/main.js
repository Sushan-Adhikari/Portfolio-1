// The panel at /stats/: who visited, from where, and what they clicked. It asks worker/ and needs the password.
import '../fonts.css'
import './style.css'
import { SERVER } from '../config.js'
import { LAND } from './land.js'
import { ago, countryName, groupPlaces, groupProjects, length, percent, sentence, trend } from './words.js'

const PERIODS = [[7, '7 days'], [30, '30 days'], [90, '90 days'], [365, 'A year']]
const app = document.getElementById('app')
const tip = make('div', { id: 'tip', hidden: true })
document.body.append(tip)

let password = sessionStorage.getItem('panel') ?? ''
let days = 30
let timer = 0
let all = false // whether every visit is shown

function make(tag, props = {}, ...children) {
  const { dataset, style, ...rest } = props, e = Object.assign(document.createElement(tag), rest)
  Object.assign(e.dataset, dataset); Object.assign(e.style, style)
  e.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false))
  return e
}
function draw(tag, attributes, ...children) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [k, v] of Object.entries(attributes)) e.setAttribute(k, v)
  e.append(...children)
  return e
}
/** Shows `text` next to the pointer, or next to the element for the keyboard. */
function explain(element, text) {
  const show = (x, y) => {
    tip.textContent = text; tip.hidden = false
    const w = tip.offsetWidth
    tip.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, x - w / 2))}px`; tip.style.top = `${Math.max(8, y - tip.offsetHeight - 12)}px`
  }
  element.addEventListener('pointermove', (e) => show(e.clientX, e.clientY))
  element.addEventListener('focus', () => { const r = element.getBoundingClientRect(); show(r.x + r.width / 2, r.y) })
  for (const end of ['pointerleave', 'blur']) element.addEventListener(end, () => { tip.hidden = true })
  return element
}

async function ask(path, method = 'GET') {
  const reply = await fetch(SERVER + path, { method, headers: { Authorization: `Bearer ${password}` } }).catch(() => null)
  if (!reply) throw new Error('The server cannot be reached.')
  const body = await reply.json()
  if (!reply.ok) throw Object.assign(new Error(body.message), { status: reply.status })
  return body
}

// ---- signing in ----

function door(message = '') {
  clearInterval(timer)
  if (!SERVER) {
    app.replaceChildren(make('section', { className: 'door' }, make('h1', {}, 'Visitors'), make('p', {}, 'The server that counts visits is not switched on yet. Until then GoatCounter has the numbers.'), make('p', {}, make('a', { href: 'https://sushan-adhikari.goatcounter.com' }, 'Open GoatCounter'))), mine())
    return
  }
  const field = make('input', { type: 'password', autocomplete: 'current-password', id: 'password', required: true })
  const form = make('form', { className: 'door' }, make('h1', {}, 'Visitors'), make('label', { htmlFor: 'password' }, 'Password'), field, make('button', {}, 'Open'), make('p', { role: 'alert' }, message))
  form.onsubmit = (e) => { e.preventDefault(); password = field.value; load() }
  app.replaceChildren(form)
  field.focus()
}

async function load() {
  try {
    const report = await ask(`/report?days=${days}&offset=${-new Date().getTimezoneOffset()}`)
    sessionStorage.setItem('panel', password)
    show(report)
    clearInterval(timer)
    timer = setInterval(() => { if (document.visibilityState === 'visible' && !document.activeElement?.closest('details')) load() }, 60_000)
  } catch (e) {
    if (e.status === 401 || e.status === 429) { sessionStorage.removeItem('panel'); door(password ? e.message : '') } else if (app.querySelector('#fresh')) app.querySelector('#fresh').textContent = e.message
    else door(e.message)
  }
}

// ---- the parts ----

const part = (title, note, ...content) => make('section', { className: 'part' }, make('header', {}, make('h2', {}, title), note ? make('p', {}, note) : null), make('div', { className: 'body' }, content))
const nothing = (text) => make('p', { className: 'nothing' }, text)

/** Names with a bar behind each number. */
function bars(rows, most = Math.max(1, ...rows.map((r) => r.value))) {
  return make('ul', { className: 'bars' }, rows.map((r) => make('li', {}, make('span', { className: 'name' }, r.name), make('span', { className: 'bar' }, make('i', { style: { width: `${(100 * r.value) / most}%` } })), make('span', { className: 'number' }, r.shown ?? String(r.value)))))
}

function map(places) {
  const svg = draw('svg', { viewBox: '-170 -80 350 138', role: 'img', 'aria-label': 'World map with a dot for every place visits came from. The list below has the same numbers.' }, draw('path', { d: LAND, class: 'land' }))
  const most = Math.max(1, ...places.map((p) => p.opens))
  for (const p of places.filter((p) => p.lat !== null)) {
    const dot = draw('circle', { cx: p.lon, cy: -p.lat, r: 1.3 + 4.2 * Math.sqrt(p.opens / most), class: 'dot' })
    svg.append(explain(dot, `${[p.city || p.region, countryName(p.country)].filter(Boolean).join(', ')}: ${p.opens} ${p.opens === 1 ? 'visit' : 'visits'}`))
  }
  return make('div', { className: 'map' }, svg)
}

function countries(places, all) {
  return make('div', { className: 'countries' }, groupPlaces(places).map((c) => make('details', {}, make('summary', {}, make('span', { className: 'name' }, countryName(c.country) || 'Unknown'), make('span', { className: 'number' }, `${c.opens}`), make('span', { className: 'share' }, percent(c.opens, all))),
    make('ul', {}, c.cities.map((p) => make('li', {}, make('span', {}, [p.city, p.region].filter((x, i, a) => x && a.indexOf(x) === i).join(', ') || 'City not known'), make('span', { className: 'number' }, `${p.opens}`), make('span', { className: 'share' }, ago(p.last))))))))
}

function daily(list) {
  const most = Math.max(4, ...list.map((d) => d.opens)), date = (d) => new Date(`${d}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  const chart = make('div', { className: 'daily', dataset: { many: list.length > 100 } }, list.map((d) => explain(make('div', {}, make('i', { style: { height: `${(100 * d.opens) / most}%` } })), `${date(d.day)}: ${d.opens} ${d.opens === 1 ? 'visit' : 'visits'}, ${d.people} ${d.people === 1 ? 'visitor' : 'visitors'}`)))
  const middle = list[Math.floor(list.length / 2)]
  return make('figure', {}, make('div', { className: 'plot' }, make('span', { className: 'top' }, String(most)), chart), make('div', { className: 'dates' }, make('span', {}, date(list[0].day)), make('span', {}, date(middle.day)), make('span', {}, 'Today')))
}

function projects(clicks) {
  const rows = groupProjects(clicks), cell = (n) => make('td', { className: n ? '' : 'none' }, String(n))
  if (!rows.length) return nothing('Nobody has opened a project in this time.')
  const most = rows[0].total
  return make('table', {}, make('thead', {}, make('tr', {}, ['Project', 'Clicks', 'Live demo', 'Code', 'Other'].map((t) => make('th', { scope: 'col' }, t)))),
    make('tbody', {}, rows.map((r) => make('tr', {}, make('th', { scope: 'row' }, r.name, make('span', { className: 'bar' }, make('i', { style: { width: `${(100 * r.total) / most}%` } }))), make('td', {}, make('b', {}, String(r.total))), cell(r.demo), cell(r.code), cell(r.other)))))
}

function visits(list) {
  const rows = list.map((v) => {
    const clicked = v.did.filter((d) => d.kind !== 'section'), read = v.did.filter((d) => d.kind === 'section')
    return make('li', {}, make('time', { dateTime: new Date(v.at).toISOString(), title: new Date(v.at).toLocaleString('en-GB') }, ago(v.at)),
      make('div', {}, make('p', {}, make('b', {}, [v.city, countryName(v.country)].filter(Boolean).join(', ') || 'Place not known'), `. ${sentence(v)}`),
        clicked.length ? make('p', { className: 'clicked' }, `Clicked ${clicked.map((c) => c.name.replace(' / ', ', ') + (c.times > 1 ? ` (${c.times} times)` : '')).join('; ')}`) : null,
        read.length ? make('p', { className: 'read' }, `Read ${read.map((r) => r.name).join(', ')}`) : null))
  })
  const ol = make('ol', { className: 'visits' }, rows.slice(0, 12)), more = make('button', { type: 'button', className: 'quiet' }, `Show the last ${rows.length}`)
  more.onclick = () => { all = true; ol.append(...rows.slice(12)); more.remove() }
  if (all) more.onclick()
  return [ol, !all && rows.length > 12 ? more : null]
}

function letters(messages) {
  if (!messages.length) return nothing('No messages.')
  return messages.map((m) => {
    const remove = make('button', { type: 'button', className: 'quiet' }, 'Delete')
    remove.onclick = async () => { // a second press deletes
      if (remove.textContent === 'Delete') { remove.textContent = 'Delete for good?'; setTimeout(() => { if (remove.isConnected) remove.textContent = 'Delete' }, 4000); return }
      try { await ask(`/messages/${m.id}`, 'DELETE'); load() } catch (e) { remove.textContent = e.message }
    }
    return make('article', { className: 'letter' }, make('h3', {}, m.subject), make('p', { className: 'from' }, `${m.name}, ${m.email}. ${ago(m.at)}${m.place ? ` from ${m.place}` : ''}`), make('p', { className: 'text' }, m.body),
      make('p', { className: 'do' }, make('a', { href: `mailto:${encodeURIComponent(m.email).replace('%40', '@')}?subject=${encodeURIComponent(`Re: ${m.subject}`)}` }, 'Answer by email'), remove))
  })
}

/** Lets the owner leave out this browser. */
function mine() {
  const box = make('input', { type: 'checkbox', checked: localStorage.getItem('skipgc') === 't' })
  box.onchange = () => { if (box.checked) localStorage.setItem('skipgc', 't'); else localStorage.removeItem('skipgc') }
  return make('label', { className: 'mine' }, box, 'Do not count my own visits from this browser')
}

function show(r) {
  const chosen = PERIODS.find(([n]) => n === days)[1].toLowerCase()
  const menu = make('div', { className: 'periods', role: 'group', ariaLabel: 'Time' }, PERIODS.map(([n, name]) => { const b = make('button', { type: 'button', ariaPressed: String(n === days) }, name); b.onclick = () => { days = n; load() }; return b }))
  const others = r.clicks.filter((c) => c.kind !== 'project'), open = [...app.querySelectorAll('.countries details[open] .name')].map((e) => e.textContent)
  const inbox = part('Messages', 'Sent with the contact form.', letters(r.messages))
  const count = (n, one, many) => `${n.toLocaleString('en')} ${n === 1 ? one : many}`
  app.replaceChildren(
    make('header', { className: 'top' }, make('div', {}, make('p', { id: 'fresh' }, `www.sushanadhikari.com.np, ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`), make('h1', {}, `${count(r.opens, 'visit', 'visits')} by ${count(r.people, 'visitor', 'visitors')} in ${days === 365 ? 'a year' : chosen}`), make('p', { className: 'sum' }, [trend(r.opens, r.before, r.first, days), r.seconds ? `Half of them stayed ${length(r.seconds)} or longer.` : ''].filter(Boolean).join(' '))), menu),
    make('section', { className: 'where' }, r.places.length ? [map(r.places), countries(r.places, r.opens)] : nothing('No visits in this time.')),
    r.messages.length ? inbox : '',
    part('Visits per day', null, daily(r.days)),
    part('Projects', 'Links people opened, counted every time.', projects(r.clicks)),
    part('Other links', null, others.length ? bars(others.slice(0, 15).map((c) => ({ name: c.name.replace(' / ', ', '), value: c.times }))) : nothing('None in this time.')),
    part('Sections read', 'Share of visits in which a section was in the middle of the screen for two seconds.', r.sections.length ? bars(r.sections.map((s) => ({ name: s.name, value: s.opens, shown: percent(s.opens, r.opens) })), r.opens) : nothing('None in this time.')),
    part('Where they came from', make('span', {}, 'Add ', make('code', {}, '?from=cv'), ' to a link you share, and it gets its own row.'), r.sources.length ? bars(r.sources.map((s) => ({ name: s.name, value: s.opens }))) : nothing('None in this time.')),
    part('Devices', null, make('div', { className: 'three' }, [r.devices, r.systems, r.browsers].map((g) => bars(g.slice(0, 6).map((d) => ({ name: d.name, value: d.opens, shown: percent(d.opens, r.opens) })), r.opens || 1)))),
    part('Latest visits', null, r.recent.length ? visits(r.recent) : nothing('None in this time.')),
    r.messages.length ? '' : inbox,
    part('How this is counted', null, make('p', {}, 'Every time the page is opened is a visit. Visitors are told apart for one day by a code made from their network address and browser, which cannot be turned back. Someone who returns tomorrow counts as new, and people who share one connection and browser version count as one.'), make('p', {}, 'The country is nearly always right. The city is where the internet provider connects, often the nearest big one. With a VPN both are wrong. Known bots are left out, and so are people whose browser blocks counting.'), mine(), make('p', {}, make('a', { href: 'https://sushan-adhikari.goatcounter.com' }, 'Compare with GoatCounter')), (() => { const b = make('button', { type: 'button', className: 'quiet' }, 'Sign out'); b.onclick = () => { password = ''; sessionStorage.removeItem('panel'); door() }; return b })()),
  )
  for (const d of app.querySelectorAll('.countries details')) d.open = open.includes(d.querySelector('.name').textContent)
}

if (password && SERVER) load()
else door()
