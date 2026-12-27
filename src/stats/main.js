// The owner's panel at /stats/: the calendar, hours for meetings, visits, and the text of the site. It asks worker/ and needs the password.
import '../fonts.css'
import './style.css'
import { SERVER } from '../config.js'
import { make } from '../lib/dom.js'
import { showCalendar } from './calendar.js'
import { enter, onRefused, signedIn, signOut } from './door.js'
import { showEditor, unsaved } from './editor.js'
import { hoursUnsaved, showHours } from './hours.js'
import { icon } from './icons.js'
import { isApp, showPhone } from './phone.js'
import { leaveVisits, mine, showVisits } from './visits.js'

const PARTS = { meetings: ['Calendar', showCalendar], hours: ['Hours', showHours], visits: ['Visits', showVisits], edit: ['Edit site', showEditor], phone: ['App', showPhone] }
const app = document.getElementById('app')
let waiting = 0 // requests without an answer, shown in the menu

function door(message = '') {
  leaveVisits(); app.classList.remove('panel')
  if (!SERVER) {
    app.replaceChildren(make('section', { className: 'door' }, make('h1', {}, 'Panel'), make('p', {}, 'The server is not switched on yet. Until then GoatCounter has the numbers.'), make('p', {}, make('a', { href: 'https://sushan-adhikari.goatcounter.com' }, 'Open GoatCounter'))), mine())
    return
  }
  const field = make('input', { type: 'password', autocomplete: 'current-password', id: 'password', required: true }), says = make('p', { attributes: { role: 'alert' } }, message), open = make('button', {}, 'Open')
  const stay = make('input', { type: 'checkbox', checked: isApp() })
  const form = make('form', { className: 'door' }, make('h1', {}, 'Panel'), make('label', { htmlFor: 'password' }, 'Password'), field, make('label', { className: 'mine' }, stay, 'Stay signed in on this device'), open, says)
  form.onsubmit = async (e) => {
    e.preventDefault()
    open.disabled = true; says.textContent = ''
    try { await enter(field.value, stay.checked); show() } catch (problem) { if (form.isConnected) { open.disabled = false; says.textContent = problem.message } }
  }
  app.replaceChildren(form)
  field.focus()
}

function show() {
  leaveVisits()
  const now = PARTS[location.hash.slice(1)] ? location.hash.slice(1) : 'meetings', place = make('div', { id: 'place' })
  const leave = make('button', { type: 'button' }, 'Sign out'); leave.onclick = signOut
  document.title = `${PARTS[now][0]} - Panel`
  app.classList.add('panel')
  app.replaceChildren(make('nav', { ariaLabel: 'Panel' },
    make('ul', {}, Object.entries(PARTS).map(([id, [name]]) => make('li', {}, make('a', { href: `#${id}`, ariaCurrent: id === now ? 'page' : null }, icon(id), make('span', {}, name), id === 'meetings' ? make('b', { className: 'count' }) : null)))),
    make('div', { className: 'out' }, make('a', { href: '/' }, 'Website'), make('a', { href: '/meet/' }, 'Booking page'), leave)), place)
  count(waiting)
  place.append(make('p', { className: 'nothing', attributes: { role: 'status' } }, 'One moment...'))
  PARTS[now][1](place).catch((e) => { if (place.isConnected) place.replaceChildren(make('p', { className: 'nothing', attributes: { role: 'alert' } }, e.message)) })
}

function count(n) {
  waiting = n
  const sign = app.querySelector('.count')
  if (sign) { sign.hidden = !n; sign.textContent = n || ''; sign.ariaLabel = `, ${n} waiting` }
}
addEventListener('waiting', (e) => count(e.detail))

onRefused(door)
addEventListener('hashchange', () => { if (signedIn()) show() })
addEventListener('beforeunload', (e) => { if (unsaved() || hoursUnsaved()) e.preventDefault() })
if (signedIn() && SERVER) show()
else door()
