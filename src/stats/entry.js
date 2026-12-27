// The windows for looking at something in the calendar, and for entering or changing it.
import { company, everyWeek } from '../../worker/src/events.js'
import { moment, nextDate, weekday } from '../../worker/src/slots.js'
import { make, twice } from '../lib/dom.js'
import { both, dayOf, longDay, timeOf } from '../meet/times.js'
import { ask } from './door.js'
import { clashes, items, KINDS, rule } from './items.js'

const ANSWERS = { accepted: 'accepted', declined: 'declined', tentative: 'maybe', needsAction: 'no answer yet' }
const SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const span = (start, end, zone) => (dayOf(start, zone) === dayOf(end - 1, zone) ? `${longDay(start, zone)}, ${timeOf(start, zone)} to ${timeOf(end, zone)}` : `${longDay(start, zone)} ${timeOf(start, zone)} to ${longDay(end, zone)} ${timeOf(end, zone)}`)
const link = (href, text) => make('a', { href, target: '_blank', rel: 'noopener' }, text)

function dialog(title, ...content) {
  const close = make('button', { type: 'button', className: 'quiet' }, 'Close'), box = make('dialog', { className: 'window', ariaLabel: title }, make('div', { className: 'head' }, make('h2', {}, title), close), content)
  close.onclick = () => box.close()
  box.onclick = (e) => { if (e.target === box && !box.querySelector('form')) box.close() } // beside the window, unless something is typed there
  box.onclose = () => box.remove()
  document.body.append(box); box.showModal()
  return box
}

/** Shows one thing with what can be done about it. `done` is called with a sentence after a change. */
export function look(item, { zone, done, data }) {
  const e = item.entry, d = e.data ?? {}, facts = [], fact = (name, ...value) => { if (value.some(Boolean)) facts.push(make('dt', {}, name), make('dd', {}, value)) }
  if (item.day) fact('When', new Date(`${item.start}T12:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }))
  else fact('When', span(e.start ?? e.from, e.end ?? e.to, zone))
  const weekly = Boolean(d.weekly && e.of)
  if (weekly) fact('Repeats', item.kind === 'request' ? everyWeek(d, e.start, e.end, zone).replace('every', 'Every') : `Every week until ${longDay(Number(d.last), zone)}`)
  if (d.zone && d.zone !== zone && item.start) { const { theirs } = both(item.start, 30, zone, d.zone); if (theirs) fact('For them', theirs) }
  fact('Class', d.group); fact('With', d.teacher)
  fact('Where', /^https?:\/\/\S+$/.test(e.place) ? link(e.place, e.place) : e.place)
  fact('About', d.typeName, d.typeName && d.detail ? ': ' : '', d.typeName && d.detail)
  if (item.kind === 'request') fact('From', `${d.name}, `, make('a', { href: `mailto:${d.email}` }, d.email), d.others ? `, with ${company(d).map((p) => (p.name ? `${p.name} (${p.email})` : p.email)).join(', ')}` : '')
  else if (e.guests?.length) fact('People', make('ul', {}, e.guests.map((g) => make('li', {}, g.name ? `${g.name}, ` : '', make('a', { href: `mailto:${g.email}` }, g.email), `: ${ANSWERS[g.answer] ?? g.answer}`))))
  fact(d.name ? 'Note for you' : 'Note', d.note || d.agenda || e.note); fact('Calendar', e.calendar)

  const told = item.kind === 'request' || e.guests?.length > 0, say = make('textarea', { rows: 2, maxLength: 1000, id: 'say' }), act = make('div', { className: 'do' })
  const run = (work, text) => async () => { const r = await work(); box.close(); await done(r?.mailed === false ? `${text} Google could not send your message, please write to them yourself.` : text) }
  const whole = weekly && item.kind === 'request' ? e.of : item.id // a request for every week gets one answer
  const remove = () => ask(`/schedule/entries/${whole}`, 'DELETE', { say: say.value })
  if (item.kind === 'request') {
    const yes = make('button', { type: 'button' }, 'Accept and invite'); yes.onclick = async () => { yes.disabled = true; try { await run(() => ask(`/schedule/entries/${whole}/accept`, 'POST', { say: say.value }), 'Accepted. Google sends the invitations.')() } catch (x) { yes.disabled = false; says.textContent = x.message } }
    act.append(yes, twice('Decline', 'Press again to decline', run(remove, 'Declined, and told them.')))
  } else if (item.kind !== 'other') {
    if (e.meet) act.append(link(e.meet, 'Google Meet'))
    const change = make('button', { type: 'button', className: 'second' }, item.kind === 'class' ? 'Change every week' : weekly ? 'Move or change this week' : item.kind === 'meeting' ? 'Move or change' : 'Change')
    change.onclick = async () => {
      change.disabled = true
      try { const whole = e.of && !weekly ? (await ask('/schedule/classes')).classes.find((c) => c.id === e.of) : e; box.close(); edit({ entry: whole ?? e, zone, done, data }) } catch (x) { change.disabled = false; says.textContent = x.message }
    }
    act.prepend(change)
    act.append(twice(item.kind === 'class' ? 'Leave out this one' : weekly ? 'Cancel this week' : item.kind === 'meeting' ? 'Cancel the meeting' : 'Remove', told ? 'Press again to cancel and tell them' : 'Press again to be sure', run(remove, item.kind === 'class' ? 'This class is out. The other weeks stay.' : told ? 'Cancelled, and told them.' : 'Removed.')))
    if (weekly) { // first the two ways to move it, then the two ways to cancel it
      const all = make('button', { type: 'button', className: 'second' }, 'Move every week'); all.onclick = () => { box.close(); edit({ entry: { ...e, id: e.of }, every: true, zone, done, data }) }
      change.after(all)
      act.append(twice('Cancel every week', 'Press again to end them all', run(() => ask(`/schedule/entries/${e.of}`, 'DELETE', { say: say.value, every: true }), 'Cancelled from now on, and told them.')))
      if (e.meet) act.append(act.querySelector('a'))
    }
  } else if (e.meet) act.append(link(e.meet, 'Google Meet'))
  if (item.day && item.end > dayOf(Date.now(), zone)) { // such as a national holiday
    const dates = []; for (let x = item.start; x < item.end && dates.length < 40; x = nextDate(x)) dates.push(x)
    const off = dates.every((x) => data.settings.off.includes(x)), b = make('button', { type: 'button', className: 'second' }, off ? 'Allow meetings again' : dates.length > 1 ? 'No meetings on these days' : 'No meetings on this day')
    b.onclick = async () => {
      b.disabled = true
      try { // the newest settings, because this window may have been open for long
        const { settings } = await ask(`/schedule?from=${Date.now() - 1000}&to=${Date.now()}`), kept = settings.off.filter((x) => !dates.includes(x))
        await ask('/schedule', 'PUT', { ...settings, off: off ? kept : [...kept, ...dates] }); box.close(); await done(off ? 'People can book then again.' : 'Nobody can book then. Your classes stay in the calendar.')
      } catch (x) { b.disabled = false; says.textContent = x.message }
    }
    act.append(b)
  }
  if (e.link) act.append(link(e.link, 'Open in Google Calendar'))
  const says = make('p', { className: 'warn', attributes: { role: 'alert' } })
  const box = dialog(item.kind === 'request' ? `Request from ${d.name}` : e.title, make('p', { className: `tag ${item.kind}` }, KINDS[item.kind]), make('dl', {}, facts),
    told && item.start > Date.now() ? make('div', { className: 'field' }, make('label', { htmlFor: 'say' }, 'A message to them ', make('small', {}, '(can be empty)')), say) : null, act, says)
}

const soon = (zone) => { const t = Date.now() + 3600e3; return [dayOf(t, zone), `${timeOf(t, zone).slice(0, 2)}:00`] }
const plus = (time, minutes) => { const t = Math.min(1439, Number(time.slice(0, 2)) * 60 + Number(time.slice(3)) + minutes); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}` }

/** An entry as the form and the server know it. */
function values(entry, zone) {
  const d = entry.data ?? {}, weekly = entry.rule ? rule(entry.rule) : null
  const whole = entry.end - entry.start >= 864e5 && timeOf(entry.start, zone) === '00:00' && timeOf(entry.end, zone) === '00:00'
  return { kind: entry.kind, title: d.subject || entry.title, date: dayOf(entry.start, zone), from: whole ? '09:00' : timeOf(entry.start, zone), to: whole ? '17:00' : timeOf(entry.end, zone), whole, last: dayOf(entry.end - 1, zone), how: d.how ?? 'person', place: entry.kind === 'meeting' ? entry.place : d.where ?? '', group: d.group ?? '', block: d.block ?? '', room: d.room ?? '', teacher: d.teacher ?? '', note: d.agenda ?? (d.name ? d.detail : d.note) ?? '', guests: entry.guests.map((g) => g.email), days: weekly?.days ?? [], until: weekly ? dayOf(weekly.until, zone) : '' }
}

/** The form for a class, a duty or a meeting. With `entry` it changes that one. */
export function edit({ entry, date, from, zone, done, data, every: series }) {
  const [day, hour] = soon(zone), before = entry && values(entry, zone)
  const v = entry
    ? { ...before }
    : { kind: 'class', title: '', date: date ?? day, from: from ?? hour, to: plus(from ?? hour, 60), whole: false, last: date ?? day, how: 'online', place: '', group: '', block: '', room: '', teacher: '', note: '', guests: [], days: [weekday(date ?? day)], until: localStorage.getItem('panel-semester') ?? '' }
  const body = make('div', { className: 'fields' }), warn = make('p', { className: 'clash', attributes: { role: 'status' } }), says = make('p', { className: 'warn', attributes: { role: 'alert' } }), save = make('button', {}, 'Save')

  let turn = 0
  const compare = async () => {
    const mine = ++turn; warn.textContent = ''
    if (v.whole || !v.date || !v.from || !v.to) return
    const start = moment(v.date, v.from, zone), end = moment(v.date, v.to, zone)
    if (!start || !end || end <= start) return
    const seen = start > data.from && end < data.to ? data : await ask(`/schedule?from=${start - 864e5}&to=${end + 864e5}`).catch(() => null)
    if (mine !== turn || !seen) return
    const at = clashes(items(seen), start, end, entry?.id)
    warn.textContent = at.length ? `At this time you have ${at.map((i) => `${i.title} (${timeOf(i.start, zone)} to ${timeOf(i.end, zone)})`).join(', ')}. You can still save.` : ''
  }
  const field = (key, label, more = {}, tag = 'input') => {
    const f = make(tag, { id: `e-${key}`, value: v[key], ...more }); f.oninput = () => { v[key] = f.value; if (['date', 'from', 'to'].includes(key)) compare() }
    return make('div', { className: 'field' }, make('label', { htmlFor: f.id }, label, more.required ? null : make('small', {}, ' (can be empty)')), f)
  }
  const tick = (label, checked, change) => { const c = make('input', { type: 'checkbox', checked }); c.onchange = () => change(c.checked); return make('label', { className: 'mine' }, c, label) }
  const radio = (name, options, key, after) => make('fieldset', { className: 'pick' }, make('legend', {}, name), options.map(([value, label]) => { const r = make('input', { type: 'radio', name: key, checked: v[key] === value }); r.onchange = () => { v[key] = value; after() }; return make('label', { className: 'mine' }, r, label) }))

  const draw = () => {
    const place = make('div', { className: 'pair' }, field('block', 'Block', { maxLength: 40 }), field('room', 'Room', { maxLength: 40 })), times = make('div', { className: 'pair' }, field('from', 'From', { type: 'time', required: true }), field('to', 'Until', { type: 'time', required: true }))
    const guests = make('textarea', { id: 'e-guests', rows: 2, value: v.guests.join('\n'), placeholder: 'One address on each line' }); guests.oninput = () => { v.guests = guests.value.split(/[\s,;]+/).filter(Boolean) }
    const say = field('say', 'A message to them', { rows: 2, maxLength: 1000, value: v.say ?? '' }, 'textarea')
    body.replaceChildren(...{
      class: () => [field('title', 'Subject', { required: true, maxLength: 120, placeholder: 'COMP 307 Operating Systems' }), field('group', 'Which class', { maxLength: 60, placeholder: 'CE 3rd year, group A' }), place, field('teacher', 'With', { maxLength: 80, placeholder: 'The professor you help' }),
        make('fieldset', { className: 'pick' }, make('legend', {}, 'Every'), SHORT.map((n, i) => tick(n, v.days.includes(i), (on) => { v.days = on ? [...v.days, i] : v.days.filter((x) => x !== i) }))), times,
        make('div', { className: 'pair' }, field('date', 'First day', { type: 'date', required: true }), field('until', 'Last day of the semester', { type: 'date', required: true })), field('note', 'Note', { rows: 2, maxLength: 800 }, 'textarea')],
      busy: () => [field('title', 'What', { required: true, maxLength: 120, placeholder: 'Exam duty' }), field('group', 'Which class', { maxLength: 60 }), place, tick('Whole days', v.whole, (on) => { v.whole = on; draw(); compare() }),
        v.whole ? make('div', { className: 'pair' }, field('date', 'First day', { type: 'date', required: true }), field('last', 'Last day', { type: 'date', required: true })) : [field('date', 'Date', { type: 'date', required: true }), times], field('note', 'Note', { rows: 2, maxLength: 800 }, 'textarea')],
      meeting: () => [field('title', 'Title', { required: true, maxLength: 120 }), field('date', 'Date', { type: 'date', required: true }), times, radio('How', [['online', 'Online, with Google Meet'], ['person', 'In person']], 'how', () => { v.place = ''; draw() }),
        field('place', v.how === 'person' ? `Where, if not at ${data.settings.place}` : 'Another link instead of Google Meet', { maxLength: 200 }), make('div', { className: 'field' }, make('label', { htmlFor: 'e-guests' }, 'Invite', make('small', {}, ' (can be empty)')), guests), field('note', 'What everybody should know', { rows: 2, maxLength: 800 }, 'textarea'), entry?.guests.length ? say : null],
    }[v.kind]().flat().filter(Boolean))
  }
  // when the semester ends on another day, all classes usually do
  let all = false
  const every = make('label', { className: 'mine', hidden: true }, (() => { const c = make('input', { type: 'checkbox' }); c.onchange = () => { all = c.checked }; return c })(), 'Use this last day for all my classes')
  if (entry?.rule) body.addEventListener('input', () => { every.hidden = v.until === before.until })
  const others = async () => {
    const { classes } = await ask('/schedule/classes'); let n = 0
    for (const c of classes.filter((x) => x.id !== entry.id && dayOf(rule(x.rule).until, zone) !== v.until && dayOf(x.start, zone) <= v.until)) { await ask(`/schedule/entries/${c.id}`, 'PUT', { ...values(c, zone), until: v.until }); n++ }
    return n
  }
  const kinds = entry ? null : radio('Kind', [['class', 'Class, every week'], ['busy', 'Exam duty or other busy time'], ['meeting', 'Meeting']], 'kind', () => { draw(); compare() })
  const form = make('form', { className: 'entry' }, kinds, body, every, warn, make('div', { className: 'do' }, save, says))
  form.onsubmit = async (e) => {
    e.preventDefault(); save.disabled = true; says.textContent = ''
    try {
      const r = await ask(entry ? `/schedule/entries/${entry.id}` : '/schedule/entries', entry ? 'PUT' : 'POST', { ...v, guests: v.kind === 'meeting' ? v.guests : [] })
      if (v.kind === 'class') localStorage.setItem('panel-semester', v.until)
      const more = all && !every.hidden ? await others() : 0
      box.close()
      await done((r.entry.guests.length ? 'Saved. Google tells everybody.' : more ? `Saved, and changed ${more} other ${more === 1 ? 'class' : 'classes'}.` : 'Saved.') + (r.mailed === false ? ' Your message could not be sent.' : ''), dayOf(r.entry.start, zone))
    } catch (x) { says.textContent = x.message; save.disabled = false }
  }
  draw(); compare()
  if (series) form.prepend(make('p', { className: 'read' }, 'The new day and time count from the date below until the semester ends. Weeks in which you are not free are left out. Meetings that are over stay in your calendar.'))
  const box = dialog(series ? 'Move every week' : entry ? 'Change' : 'New', form)
  body.querySelector('input')?.focus()
}
