// When and for what people can book, and the links to send them.
import { LENGTHS } from '../../worker/src/slots.js'
import { make, twice } from '../lib/dom.js'
import { cityOf, zoneList } from '../meet/times.js'
import { ask } from './door.js'

const DAYS = [[0, 'Sunday'], [1, 'Monday'], [2, 'Tuesday'], [3, 'Wednesday'], [4, 'Thursday'], [5, 'Friday'], [6, 'Saturday']]
const HOW = [['both', 'Online or in person'], ['online', 'Only online'], ['person', 'Only in person']]
const WAYS = [['book', 'It is booked at once'], ['ask', 'I say yes or no first'], ['propose', 'They name the time and place, and I say yes or no']]
const section = (title, note, ...content) => make('section', { className: 'part' }, make('header', {}, make('h2', {}, title), note ? make('p', {}, note) : null), make('div', { className: 'body' }, content))
const SITE = 'https://www.sushanadhikari.com.np/meet/'

const VIEWS = ['Links', 'Times', 'Kinds', 'Rules']
let view = VIEWS[0]
let kept = null // changes that are not saved stay while another part of the panel is looked at: { before, s }
export const hoursUnsaved = () => Boolean(kept)

export async function showHours(place) {
  const { settings, connected } = await ask('/schedule?from=' + (Date.now() - 1000) + '&to=' + Date.now())
  if (!place.isConnected) return
  if (kept?.before !== JSON.stringify(settings)) kept = null
  const s = kept?.s ?? structuredClone(settings), says = make('p', { className: 'says', attributes: { role: 'status' } }), save = make('button', {}, 'Save'), drop = make('button', { type: 'button', className: 'quiet' }, 'Discard')
  drop.onclick = (e) => { e.stopPropagation(); kept = null; showHours(place) } // the form would keep the changes again
  const form = make('form', { className: 'hours' }, ...parts(s, settings), make('div', { className: 'bar-bottom', hidden: !kept }, says, make('div', { className: 'do' }, drop, save)))
  const bar = form.lastChild, changed = () => { if (!form.isConnected) return; const same = JSON.stringify(s) === JSON.stringify(settings); kept = same ? null : { before: JSON.stringify(settings), s }; bar.hidden = same; says.textContent = 'Not saved yet.' }
  if (kept) says.textContent = 'Not saved yet.'
  for (const kind of ['input', 'change', 'click']) form.addEventListener(kind, () => queueMicrotask(changed))
  form.onsubmit = async (e) => {
    e.preventDefault(); save.disabled = true
    try {
      await ask('/schedule', 'PUT', s); kept = null
      await showHours(place)
      place.querySelector('.told').textContent = s.on ? 'Saved. People can book now.' : 'Saved. Booking is off.'; scrollTo({ top: 0 })
    } catch (problem) { says.textContent = problem.message } finally { save.disabled = false }
  }
  // a closed part of the page can hold a field that is not filled in, and the browser cannot point at it there
  form.addEventListener('invalid', (e) => { choose(e.target.closest('[data-view]').dataset.view); const d = e.target.closest('details'); if (d) d.open = true }, true)
  // booking is switched at once, without the changes that are not saved yet
  const title = make('h1', {}), told = make('p', { className: 'told', attributes: { role: 'status' } }), on = make('input', { type: 'checkbox', checked: settings.on, disabled: !connected, ariaLabel: 'People can book', attributes: { role: 'switch' } })
  const name = () => { title.textContent = !connected ? 'Google Calendar is not connected' : settings.on ? 'People can book' : 'Booking is off' }
  on.onchange = async () => {
    on.disabled = true
    try { await ask('/schedule', 'PUT', { ...settings, on: on.checked }); settings.on = s.on = on.checked; told.textContent = on.checked ? 'Your links show free times now.' : 'Your links say that meetings cannot be booked at the moment.' } catch (e) { on.checked = settings.on; told.textContent = e.message }
    on.disabled = false; name(); changed()
  }
  const menu = make('div', { className: 'periods', role: 'group', ariaLabel: 'What to change' }, VIEWS.map((v) => { const b = make('button', { type: 'button' }, v); b.onclick = () => choose(v); return b }))
  function choose(v) {
    view = v
    for (const b of menu.children) b.ariaPressed = String(b.textContent === v)
    for (const p of form.querySelectorAll('[data-view]')) p.hidden = p.dataset.view !== v
  }
  name(); choose(view)
  place.replaceChildren(make('header', { className: 'top beside' }, make('div', {}, title, told), make('label', { className: 'switch' }, on)), menu, form)
}

function parts(s, saved) {
  const part = (v, title, note, ...content) => { const e = section(title, note, ...content); e.dataset.view = v; return e }
  const number = (o, key, min, max) => { const i = make('input', { id: `m-${key}`, type: 'number', min, max, required: true, value: o[key] }); i.oninput = () => { o[key] = i.valueAsNumber }; return i }
  const row = (label, field, after) => make('div', { className: 'row' }, make('label', { htmlFor: field.id }, label), make('span', {}, field, after ? [' ', after] : ''))
  const choice = (options, now, label, change) => { const c = make('select', { ariaLabel: label }, options.map(([v, name]) => make('option', { value: v, selected: v === now }, name))); c.onchange = () => change(c.value); return c }
  const time = (o, k, label) => { const t = make('input', { type: 'time', required: true, value: o[k], ariaLabel: label }); t.oninput = () => { o[k] = t.value }; return t }
  const text = (o, key, label, more = {}, tag = 'input') => { const f = make(tag, { id: `m-${key}-${o.id ?? ''}`, value: o[key], ...more }); f.oninput = () => { o[key] = f.value }; return make('div', { className: 'field' }, make('label', { htmlFor: f.id }, label), f) }
  const button = (label, action, className = 'quiet', name) => { const b = make('button', { type: 'button', className, ...(name ? { ariaLabel: name } : {}) }, label); b.onclick = action; return b }

  const protect = make('input', { type: 'checkbox', checked: s.night }); protect.onchange = () => { s.night = protect.checked; checkNight() }

  const links = () => [['Everything', '', 'Your free times, and all kinds of meetings to choose from'], ...saved.types.map((t) => [t.name, `?for=${t.id}`, t.listed ? '' : 'Only people with this link see it']), ...(saved.semester ? saved.types.filter((t) => t.weekly).map((t) => [`${t.name}, every week`, `?for=${t.id}&every=week`, 'For teams who want the same time until the semester ends. You say yes or no first']) : [])].map(([name, query, about]) => {
    const url = SITE + query, copy = button('Copy', async () => { await navigator.clipboard.writeText(url); copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy' }, 2000) }, 'second', `Copy the link for ${name}`)
    return make('li', {}, make('div', {}, make('b', {}, name), about ? make('p', { className: 'read' }, about) : null, make('a', { href: `/meet/${query}`, target: '_blank' }, url.replace('https://www.', ''))), make('div', { className: 'do' }, copy, navigator.share ? button('Send', () => navigator.share({ title: 'Book a time with Sushan', url }).catch(() => {}), 'second', `Send the link for ${name}`) : null))
  })

  // hours after midnight are for people far away, but "12:00 AM" is also easily chosen when noon is meant
  const night = make('p', { className: 'night', attributes: { role: 'status' } })
  const checkNight = () => {
    const at = DAYS.filter(([d]) => s.week[d]?.some(([a, b]) => a < '06:00' || (b && b <= '06:00'))).map(([, name]) => name)
    night.textContent = !at.length ? '' : s.night ? `Before 6 in the morning on ${at.join(', ')}: only offered online, to people for whom it is not night then.` : `People can book in the night on ${at.join(', ')} (before 6 in the morning).`
  }
  /** The day from midnight to midnight, with the hours in it. */
  const strip = (spans) => {
    const at = (t) => (Number(t.slice(0, 2)) * 60 + Number(t.slice(3))) / 14.4
    return make('div', { className: 'strip', ariaHidden: 'true' }, spans.filter(([a, b]) => a && b && a < b).map(([a, b, how]) => make('i', { className: how, style: { left: `${at(a)}%`, width: `${at(b) - at(a)}%` } })))
  }
  const week = make('ul', { className: 'week' })
  for (const kind of ['input', 'change']) week.addEventListener(kind, () => { checkNight(); [...week.children].forEach((li, d) => li.querySelector('.strip').replaceWith(strip(s.week[d]))) })
  const drawWeek = () => { checkNight(); week.replaceChildren(...DAYS.map(([d, name]) => {
    const spans = s.week[d] ??= []
    return make('li', {}, make('div', { className: 'day-name' }, make('b', {}, name), strip(spans)), make('div', {}, spans.map((x, i) => make('span', { className: 'span' }, time(x, 0, `${name}, from`), 'to', time(x, 1, `${name}, until`), choice(HOW, x[2], `${name}, how`, (v) => { x[2] = v }), button('Remove', () => { spans.splice(i, 1); drawWeek() }, 'quiet', `Remove this time on ${name}`))),
      button(spans.length ? 'Add' : 'Add a time', () => { const last = spans.at(-1)?.[1]; spans.push(last && last < '22:00' ? [last, `${String(Number(last.slice(0, 2)) + 1).padStart(2, '0')}${last.slice(2)}`, 'both'] : ['10:00', '17:00', 'both']); drawWeek() }, 'quiet', `Add a time on ${name}`),
      spans.length && d === 0 ? button('Same from Sunday to Friday', () => { for (let i = 1; i < 6; i++) s.week[i] = structuredClone(spans); drawWeek() }) : null))
  })) }
  drawWeek()

  const extra = make('ul', { className: 'week' })
  const drawExtra = () => extra.replaceChildren(...s.extra.map((x, i) => {
    const date = make('input', { type: 'date', required: true, value: x.date, ariaLabel: 'Date' }); date.oninput = () => { x.date = date.value }
    return make('li', { className: 'one' }, make('div', {}, make('span', { className: 'span' }, date, time(x, 'from', 'From'), 'to', time(x, 'to', 'Until'), choice(HOW, x.how, 'How', (v) => { x.how = v }), button('Remove', () => { s.extra.splice(i, 1); drawExtra() }))))
  }))
  drawExtra()

  const off = make('div', { className: 'chips' }), date = make('input', { type: 'date', id: 'm-off' })
  const drawOff = () => off.replaceChildren(...s.off.sort().map((d) => button([new Date(`${d}T12:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }), ' ×'].join(''), () => { s.off = s.off.filter((x) => x !== d); drawOff() }, 'chip', `Remove ${d}`)))
  date.onchange = () => { if (date.value && !s.off.includes(date.value)) { s.off.push(date.value); drawOff() } date.value = '' }
  drawOff()

  const types = make('ul', { className: 'types' })
  const drawTypes = (open) => types.replaceChildren(...s.types.map((t, i) => {
    const title = make('span', {}, t.name || 'New kind'), listed = make('input', { type: 'checkbox', checked: t.listed }), move = (step) => { s.types.splice(i + step, 0, ...s.types.splice(i, 1)); drawTypes() }
    listed.onchange = () => { t.listed = listed.checked }
    const name = text(t, 'name', 'Name', { required: true, maxLength: 60 }); name.addEventListener('input', () => { title.textContent = t.name || 'New kind' })
    return make('li', {}, make('details', { open: i === open }, make('summary', {}, title), make('div', { className: 'inside' }, name, text(t, 'about', 'One sentence about it (can be empty)', { maxLength: 200 }), text(t, 'question', 'What to ask them, such as "Name of your project" (can be empty)', { maxLength: 100 }),
      make('div', { className: 'field' }, make('b', {}, 'Where'), choice(HOW, t.how, 'Where', (v) => { t.how = v })), make('div', { className: 'field' }, make('b', {}, 'When somebody sends it'), choice(WAYS, t.way, 'When somebody sends it', (v) => { t.way = v; drawTypes(i) })),
      t.way === 'propose' ? null : make('fieldset', {}, make('legend', {}, 'Lengths to choose from'), LENGTHS.map((l) => { const c = make('input', { type: 'checkbox', checked: t.lengths.includes(l) }); c.onchange = () => { t.lengths = c.checked ? [...t.lengths, l].sort((a, b) => a - b) : t.lengths.filter((x) => x !== l) }; return make('label', { className: 'mine' }, c, `${l} minutes`) })),
      t.way === 'propose' ? null : make('label', { className: 'mine' }, (() => { const c = make('input', { type: 'checkbox', checked: t.weekly }); c.onchange = () => { t.weekly = c.checked }; return c })(), 'They can also ask for the same time every week'),
      make('label', { className: 'mine' }, listed, 'Show it in the list (otherwise only people with its link see it)'),
      make('div', { className: 'do' }, i ? button('Move up', () => move(-1)) : null, i < s.types.length - 1 ? button('Move down', () => move(1)) : null, s.types.length > 1 ? twice('Remove', 'Press again to remove', async () => { s.types.splice(i, 1); drawTypes() }) : null))))
  }))
  drawTypes()

  const zone = make('select', { id: 'm-zone' }, zoneList(s.zone).map(([z, name]) => make('option', { value: z, selected: z === s.zone }, name))); zone.onchange = () => { s.zone = zone.value }
  return [
    part('Links', 'Links to send', 'Send one to a student, a colleague or a professor. They see when you are free, never what you are doing.', make('ul', { className: 'links' }, links())),
    part('Times', 'Every week', ['Set these wide. Your classes, duties and whatever else is in Google Calendar are taken out by themselves.', make('br'), `Times are for ${cityOf(s.zone)}, visitors see their own.`], make('div', { className: 'scale', ariaHidden: 'true' }, make('div', {}, ['00', '06', '12', '18', '24'].map((h) => make('span', {}, h))), make('p', {}, make('i', { className: 'online' }), 'Online ', make('i', { className: 'both' }), 'Online or in person ', make('i', { className: 'person' }), 'In person')), week, night),
    part('Times', 'Only on one date', 'More hours on a single day, also on a day off.', extra, button('Add hours', () => { s.extra.push({ date: '', from: '10:00', to: '12:00', how: 'both' }); drawExtra() }, 'second')),
    part('Times', 'Days off', 'No meetings on these dates.', off, make('div', { className: 'row' }, make('label', { htmlFor: 'm-off' }, 'Add a date'), date)),
    part('Kinds', 'Kinds of meetings', 'People choose one of these first.', types, button('Add a kind', () => { s.types.push({ id: '', name: '', about: '', question: '', lengths: [30], how: 'both', way: 'book', listed: true, weekly: false }); drawTypes(s.types.length - 1); types.lastChild.querySelector('input').focus() }, 'second')),
    part('Rules', 'Rules', null, row('Book at the latest', number(s, 'notice', 1, 336), 'hours before'), row('Book at the earliest', number(s, 'ahead', 1, 60), 'days before'), row('Free time around other things', number(s, 'gap', 0, 120), 'minutes'), row('At most', number(s, 'most', 1, 20), 'meetings a day'), row('Time zone', zone), make('label', { className: 'mine' }, protect, 'Nobody can book in their own night (midnight to 6)')),
    part('Rules', 'The same time every week', 'A team picks a time once and keeps it until this day. You always say yes or no first. Days off and weeks in which you are busy are left out. Leave the date empty, and nobody can ask for it.', row('Last day of the semester', (() => { const d = make('input', { type: 'date', id: 'm-semester', value: s.semester }); d.oninput = () => { s.semester = d.value }; return d })()), make('p', { className: 'read' }, s.types.some((t) => t.weekly) ? `Switched on for ${s.types.filter((t) => t.weekly).map((t) => t.name).join(', ')}. You can change that under Kinds.` : 'No kind of meeting allows it yet. Switch it on under Kinds.')),
    part('Rules', 'Reminders on your phone', '0 means never. Switch notifications on under App.', row('Before a meeting', Object.assign(number(s.remind, 'meetings', 0, 1440)), 'minutes'), row('Before a class or duty', number(s.remind, 'others', 0, 1440), 'minutes')),
    part('Rules', 'Words on the page', null, text(s, 'place', 'Where people meet you in person', { maxLength: 200 }), text(s, 'note', 'Text at the top of the page (can be empty)', { rows: 2, maxLength: 400, placeholder: 'With me, Sushan. Choose what it is about, pick a free time, and Google sends you an invitation.' }, 'textarea')),
  ]
}
