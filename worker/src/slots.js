// Hours, kinds of meetings, and which times can be booked. No network in here, so it is easy to test. The panel uses it too.
const MINUTE = 60_000, HOUR = 60 * MINUTE
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const LENGTHS = [15, 30, 45, 60, 90]

// one kind lets teams keep the same time every week, once the owner has set the end of the semester
const WEEKLY = 'project-supervision'
const type = (id, name, about, question, lengths, way = 'book') => ({ id, name, about, question, lengths, how: 'both', way, listed: true, weekly: id === WEEKLY })
export const USUAL = {
  on: false,
  zone: 'Asia/Kathmandu',
  week: { 0: [['19:00', '21:00', 'online']], 1: [['19:00', '21:00', 'online']], 2: [['19:00', '21:00', 'online']], 3: [['19:00', '21:00', 'online']], 4: [['19:00', '21:00', 'online']], 5: [['19:00', '21:00', 'online']], 6: [] },
  extra: [], // hours on one date only: { date, from, to, how }
  off: [], // dates without meetings, such as 2027-01-01
  notice: 24, // hours before a meeting in which it cannot be booked any more
  ahead: 28, // days that are shown
  gap: 10, // free minutes before and after everything else in the calendar
  most: 3, // meetings on one day
  night: true, // nobody is offered a time in their own night, so hours after midnight are for people far away
  semester: '', // the last day for weekly times, such as 2027-03-31. Empty: nobody can have one
  note: '',
  place: 'Department of Computer Science and Engineering, Kathmandu University, Dhulikhel', // for meetings in person
  // way: "book" is fixed at once, "ask" waits for the owner's yes, and with "propose" the visitor names the time and place
  types: [
    type('project-supervision', 'Project supervision', 'For teams whose project I supervise. Add everyone who joins.', 'Name of your project', [30]),
    type('research-discussion', 'Research discussion', 'A paper, an idea, or working together.', 'What is it about?', [30, 60]),
    type('career-advice', 'Career advice', 'Studies abroad, applications, or first jobs.', '', [30]),
    type('sharing-insights', 'Sharing insights', 'You know something I should know, or the other way round.', 'What is it about?', [30]),
    type('event-invitation', 'Invitation to an event', 'Name the time and the place, and I will answer.', 'Name of the event', [60], 'propose'),
    type('something-else', 'Something else', '', 'What is it about?', [30], 'ask'),
  ],
  remind: { meetings: 30, others: 15 }, // minutes before, on the owner's phone. 0 is never
}

const clocks = new Map()
function clock(zone) {
  if (!clocks.has(zone)) clocks.set(zone, new Intl.DateTimeFormat('en-CA', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }))
  return clocks.get(zone)
}
export function isZone(zone) { try { clock(zone); return Boolean(zone) } catch { return false } }
/** What a clock in `zone` shows at `at`, as ['2027-01-05', '19:30']. */
export function local(at, zone) {
  const p = Object.fromEntries(clock(zone).formatToParts(at).map((x) => [x.type, x.value]))
  return [`${p.year}-${p.month}-${p.day}`, `${p.hour}:${p.minute}`]
}
/** The moment a clock in `zone` shows `date` and `time`, or null when that time is skipped in spring. */
export function moment(date, time, zone) {
  const want = Date.parse(`${date}T${time}:00Z`)
  if (Number.isNaN(want)) return null
  let at = want
  for (let i = 0; i < 3; i++) { const [d, t] = local(at, zone); at += want - Date.parse(`${d}T${t}:00Z`) }
  const [d, t] = local(at, zone)
  return d === date && t === time ? at : null
}
export const nextDate = (date, days = 1) => new Date(Date.parse(`${date}T12:00:00Z`) + days * 24 * HOUR).toISOString().slice(0, 10)
export const weekday = (date) => new Date(`${date}T12:00:00Z`).getUTCDay()

export const isTime = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t)
export const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d
const HOW = ['both', 'online', 'person'], WAYS = ['book', 'ask', 'propose']
const whole = (v, low, high) => Number.isInteger(v) && v >= low && v <= high
const line = (v, most) => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, most) // eslint-disable-line no-control-regex
const lines = (v, most) => String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f<>]/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, most) // eslint-disable-line no-control-regex
export const slug = (name) => name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40).replace(/-$/, '')

/** Settings as they are kept, filled up with what newer versions added. */
export function upgrade(kept) {
  if (!kept) return structuredClone(USUAL)
  const s = { ...structuredClone(USUAL), ...kept }
  // the first version had two numbers for each span, and only met online
  s.week = Object.fromEntries(DAYS.map((_, d) => [d, (s.week[d] ?? []).map(([a, b, how]) => [a, b, how ?? 'online'])]))
  if (!kept.types && kept.lengths) s.types.forEach((t) => { if (t.way !== 'propose') t.lengths = kept.lengths })
  s.types = s.types.map((t) => ({ ...t, weekly: t.weekly ?? t.id === WEEKLY }))
  delete s.lengths
  return s
}

/** Returns clean settings, or a sentence that says what is wrong. */
export function readSettings(b) {
  if (!b || typeof b !== 'object') return 'That could not be read.'
  if (!isZone(String(b.zone ?? ''))) return 'That time zone is unknown.'
  const week = {}
  for (let d = 0; d < 7; d++) {
    const spans = b.week?.[d] ?? []
    if (!Array.isArray(spans) || spans.length > 8) return `${DAYS[d]} has too many times.`
    for (const s of spans) if (!Array.isArray(s) || !isTime(s[0]) || !isTime(s[1]) || s[0] >= s[1] || !HOW.includes(s[2])) return `${DAYS[d]}: a time has to end after it starts, on the same day.`
    week[d] = spans.map(([x, y, how]) => [x, y, how]).sort((x, y) => (x[0] < y[0] ? -1 : 1))
    if (week[d].some((s, i) => i && s[0] < week[d][i - 1][1])) return `${DAYS[d]} has times that overlap.`
  }
  const extra = (Array.isArray(b.extra) ? b.extra : []).map((e) => ({ date: e?.date, from: e?.from, to: e?.to, how: e?.how }))
  if (extra.length > 60 || extra.some((e) => !isDate(e.date) || !isTime(e.from) || !isTime(e.to) || e.from >= e.to || !HOW.includes(e.how))) return 'Extra hours need a date, and have to end after they start.'
  if (!whole(b.notice, 1, 336)) return 'The notice has to be between 1 and 336 hours.'
  if (!whole(b.ahead, 1, 60)) return 'People can book between 1 and 60 days ahead.'
  if (!whole(b.gap, 0, 120)) return 'The gap has to be between 0 and 120 minutes.'
  if (!whole(b.most, 1, 20)) return 'There can be between 1 and 20 meetings on a day.'
  const off = Array.isArray(b.off) ? [...new Set(b.off)].sort() : []
  if (off.length > 200 || !off.every(isDate)) return 'A day off is not a date.'
  if (!Array.isArray(b.types) || !b.types.length || b.types.length > 20) return 'There has to be at least one kind of meeting, and at most 20.'
  const types = []
  for (const t of b.types) {
    const name = line(t?.name, 60), id = /^[a-z0-9]+(-[a-z0-9]+)*$/.test(t?.id ?? '') && t.id.length <= 40 ? t.id : slug(name)
    if (!name || !id) return 'Every kind of meeting needs a name in Latin letters.'
    const lengths = [...new Set(Array.isArray(t.lengths) ? t.lengths : [])].sort((x, y) => x - y)
    if (!lengths.length || !lengths.every((l) => LENGTHS.includes(l))) return `${name}: please choose at least one length.`
    if (!HOW.includes(t.how) || !WAYS.includes(t.way)) return `${name} has a choice that is unknown.`
    if (types.some((o) => o.id === id || o.name === name)) return `There are two kinds called ${name}.`
    types.push({ id, name, about: line(t.about, 200), question: line(t.question, 100), lengths, how: t.how, way: t.way, listed: t.listed !== false, weekly: t.weekly === true && t.way !== 'propose' })
  }
  const semester = b.semester || ''
  if (semester && !isDate(semester)) return 'The last day of the semester is not a date.'
  const place = line(b.place, 200), remind = { meetings: b.remind?.meetings, others: b.remind?.others }
  if (!whole(remind.meetings, 0, 1440) || !whole(remind.others, 0, 1440)) return 'A reminder can come up to 1440 minutes before.'
  if (!place && ([...Object.values(week).flat().map((s) => s[2]), ...extra.map((e) => e.how)].some((h) => h !== 'online'))) return 'Please say where people meet you in person.'
  return { on: b.on === true, zone: b.zone, week, extra, off, notice: b.notice, ahead: b.ahead, gap: b.gap, most: b.most, night: b.night !== false, semester, note: lines(b.note, 400), place, types, remind }
}

const fits = (span, how) => span === 'both' || span === how
/** Whether somebody could ever meet this way. */
export const offers = (settings, how) => [...Object.values(settings.week).flat().map((s) => s[2]), ...settings.extra.map((e) => e.how)].some((h) => fits(h, how))

/**
 * All starts for a meeting within the owner's hours, as { free, taken }. Why a time is taken is not said.
 * `busy` has [from, to], and `booked` the starts of meetings.
 */
export function starts(settings, { busy, booked = [] }, { length, how = 'online' }, now) {
  const { zone, week, extra, notice, ahead, gap, most, off } = settings, free = new Set(), taken = new Set(), step = Math.min(30, length)
  const first = now + notice * HOUR, perDay = new Map()
  for (const b of booked) { const [d] = local(b, zone); perDay.set(d, (perDay.get(d) ?? 0) + 1) }
  const [today] = local(now, zone)
  for (let i = 0; i <= ahead; i++) {
    const date = nextDate(today, i), full = (perDay.get(date) ?? 0) >= most
    // extra hours count on a day off as well: they were added for this very date
    const spans = [...(off.includes(date) ? [] : week[weekday(date)] ?? []), ...extra.filter((e) => e.date === date).map((e) => [e.from, e.to, e.how])]
    for (const [from, to, span] of spans) {
      if (!fits(span, how)) continue
      const [h, m] = from.split(':').map(Number), [eh, em] = to.split(':').map(Number)
      for (let t = h * 60 + m; t + length <= eh * 60 + em; t += step) {
        const at = moment(date, `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`, zone)
        if (at === null || at < first) continue
        const end = at + length * MINUTE
        const clash = busy.some(([a, b]) => at < b + gap * MINUTE && end > a - gap * MINUTE)
        ;(full || clash ? taken : free).add(at)
      }
    }
  }
  const sorted = (set) => [...set].sort((a, b) => a - b)
  return { free: sorted(free), taken: sorted(taken).filter((t) => !free.has(t)) }
}
const LONGEST = 240 // days that a weekly time can go on
/**
 * The same time every seven days from `date` on, until the last day. Weeks that are not free are left out, and are in `skip`.
 * Returns { start, last, count, skip, total }, where start and last are free.
 */
export function weeksFrom({ zone, gap, most, off }, { busy, booked = [] }, { date, time, length, until }, first) {
  const perDay = new Map(), all = []
  for (const b of booked) { const [d] = local(b, zone); perDay.set(d, (perDay.get(d) ?? 0) + 1) }
  for (let d = date; d <= until; d = nextDate(d, 7)) {
    const at = moment(d, time, zone)
    if (at === null || at < first) continue
    const end = at + length * MINUTE
    all.push({ at, free: !off.includes(d) && (perDay.get(d) ?? 0) < most && !busy.some(([a, b]) => at < b + gap * MINUTE && end > a - gap * MINUTE) })
  }
  const total = all.length
  while (all.length && !all[0].free) all.shift()
  while (all.length && !all.at(-1).free) all.pop()
  return { start: all[0]?.at, last: all.at(-1)?.at, count: all.filter((w) => w.free).length, skip: all.filter((w) => !w.free).map((w) => w.at), total }
}
/** The last day for weekly times as a date, or '' when there is not enough of the semester left. */
export function weeklyUntil({ semester, zone, notice }, now) {
  const [soon] = local(now + notice * HOUR + 14 * 24 * HOUR, zone), [far] = local(now + LONGEST * 24 * HOUR, zone)
  return semester && semester >= soon ? (semester < far ? semester : far) : ''
}
/** Times that are free in at least three weeks, and in nearly all until the semester ends. One for each day of the week and hour. */
export function weeklyStarts(settings, calendar, { length, how }, now) {
  const { zone, week, notice } = settings, until = weeklyUntil(settings, now), first = now + notice * HOUR, out = [], step = Math.min(30, length)
  if (!until) return out
  const [from] = local(first, zone)
  for (let i = 0; i < 7; i++) {
    const date = nextDate(from, i), seen = new Set()
    for (const [a, b, span] of week[weekday(date)] ?? []) {
      if (!fits(span, how)) continue
      const [h, m] = a.split(':').map(Number), [eh, em] = b.split(':').map(Number)
      for (let t = h * 60 + m; t + length <= eh * 60 + em; t += step) {
        const time = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
        if (seen.has(time)) continue
        seen.add(time)
        const w = weeksFrom(settings, calendar, { date, time, length, until }, first)
        if (w.count >= 3 && w.count >= 0.7 * w.total) out.push({ start: w.start, last: w.last, count: w.count, skip: w.skip })
      }
    }
  }
  return out
}
/** Whether `at` is between midnight and six for a visitor. In person, the owner's clock counts. */
export const atNight = (at, how, zone, home) => local(at, how === 'person' ? home : zone)[1] < '06:00'
export const freeStarts = (...all) => starts(...all).free

/** Cuts [from, to] out of busy times, so that a meeting is not in its own way when it is moved. */
export const without = (busy, from, to) => busy.flatMap(([a, b]) => (b <= from || a >= to ? [[a, b]] : [[a, from], [to, b]].filter(([x, y]) => y > x)))

const EMAIL = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]{2,}$/, LINK = /https?:\/\/|www\./i
/** Addresses without repeats, or null when one of them is not an address. */
export function readEmails(list, most, except = '') {
  const all = [...new Set((Array.isArray(list) ? list : []).map((e) => line(e, 120).toLowerCase()).filter((e) => e && e !== except.toLowerCase()))]
  return all.length <= most && all.every((e) => EMAIL.test(e)) ? all : null
}

/** The others a visitor brings, as { name, email }. The name can be empty. Null when something is not right. */
export function readPeople(list, most, except = '') {
  const all = new Map()
  for (const p of Array.isArray(list) ? list : []) {
    const email = line(p?.email ?? p, 120).toLowerCase(), name = line(String(p?.name ?? '').replaceAll('|', ' '), 60)
    if (email ? !EMAIL.test(email) || LINK.test(name) : name) return null
    if (email && email !== except.toLowerCase() && !all.get(email)?.name) all.set(email, { name, email })
  }
  return all.size <= most ? [...all.values()] : null
}

/** Returns what a visitor wants, or a sentence that says what is wrong with it. */
export function readRequest(b, settings, now) {
  const kind = settings.types.find((t) => t.id === b?.type)
  if (!kind) return 'Please choose what the meeting is about.'
  const r = { type: kind.id, way: kind.way, how: b.how, length: Number(b.length), start: Number(b.start), place: '', name: line(b.name, 80), email: line(b.email, 120), others: readPeople(b.others, 8, line(b.email, 120)), detail: line(b.detail, 120), note: lines(b.note, 800), zone: isZone(String(b.zone ?? '')) ? String(b.zone) : settings.zone }
  if (!['online', 'person'].includes(r.how)) return 'Please choose online or in person.'
  if (b.weekly === true) {
    if (!kind.weekly || !weeklyUntil(settings, now)) return 'This cannot be booked every week.'
    r.weekly = true; r.way = 'ask' // it takes a place for months, so the owner always answers
  }
  if (kind.way === 'propose') {
    r.start = isDate(b.date) && isTime(b.time) ? moment(b.date, b.time, r.zone) : null
    if (r.start === null) return 'Please enter the date and the time.'
    if (r.start < now) return 'This time is already over.'
    if (r.start > now + 366 * 24 * HOUR) return 'Please choose a date within the next year.'
    if (!whole(r.length, 15, 720)) return 'Please say how long it takes.'
    r.place = line(b.place, 200)
    if (r.how === 'person' && r.place.length < 3) return 'Please say where it takes place.'
  } else {
    if (kind.how !== 'both' && kind.how !== r.how) return 'Please choose online or in person.'
    if (!Number.isSafeInteger(r.start) || !kind.lengths.includes(r.length)) return 'Please choose a time.'
    if (settings.night && atNight(r.start, r.how, r.zone, settings.zone)) return 'It is night then. Please choose another time.'
    if (r.how === 'person') r.place = settings.place
  }
  if (r.name.length < 2) return 'Please write your name.'
  if (!EMAIL.test(r.email)) return 'Please enter a valid email address.'
  if (!r.others) return 'One of the other names or addresses is not right, or there are more than eight.'
  if (kind.question && r.detail.length < 2) return `Please fill in: ${kind.question}`
  // Google sends this text to everybody who is invited, so it must not be useful for advertising. The note only goes to the owner
  if (kind.way === 'book' && LINK.test(r.detail)) return 'Please put links into the note, not here.'
  if (LINK.test(r.name)) return 'Please write your name.'
  return r
}

/** Returns a meeting, class or duty that the owner enters, or a sentence that says what is wrong with it. */
export function readEntry(b, zone) {
  const e = { kind: b?.kind, title: line(b?.title, 120), note: lines(b?.note, 800), place: line(b?.place, 200), group: line(b?.group, 60), block: line(b?.block, 40), room: line(b?.room, 40), teacher: line(b?.teacher, 80), how: b?.how === 'online' ? 'online' : 'person', guests: readEmails(b?.guests, 30), days: [], until: '' }
  if (!['meeting', 'busy', 'class'].includes(e.kind)) return 'That could not be read.'
  if (!e.title) return 'Please give it a name.'
  if (!isDate(b.date)) return 'Please enter the date.'
  if (b.whole && e.kind === 'busy') {
    const last = isDate(b.last) ? b.last : b.date
    if (last < b.date) return 'The last day is before the first.'
    e.start = moment(b.date, '00:00', zone); e.end = moment(nextDate(last), '00:00', zone)
  } else {
    if (!isTime(b.from) || !isTime(b.to) || b.from >= b.to) return 'It has to end after it starts, on the same day.'
    e.start = moment(b.date, b.from, zone); e.end = moment(b.date, b.to, zone)
  }
  if (!e.start || !e.end) return 'This time does not exist on that day.'
  if (!e.guests) return 'One of the addresses is not right.'
  if (e.kind !== 'meeting' && e.guests.length) return 'Only meetings can have guests.'
  if (e.kind === 'class') {
    e.days = [...new Set(Array.isArray(b.days) ? b.days : [])].filter((d) => whole(d, 0, 6)).sort()
    if (!e.days.length) return 'Please choose at least one day of the week.'
    if (!isDate(b.until) || b.until < b.date) return 'Please enter the last day of the semester.'
    // the first class has to lie on one of its days
    let date = b.date; while (!e.days.includes(weekday(date))) date = nextDate(date)
    if (date > b.until) return 'There is no such day before the semester ends.'
    e.start = moment(date, b.from, zone); e.end = moment(date, b.to, zone); e.until = moment(nextDate(b.until), '00:00', zone) - 1000
  }
  return e
}
