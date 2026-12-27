// Which times can be booked. No network in here, so it is easy to test.
const MINUTE = 60_000, HOUR = 60 * MINUTE
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export const USUAL = {
  on: false,
  zone: 'Asia/Kathmandu',
  lengths: [30],
  week: { 0: [['19:00', '21:00']], 1: [['19:00', '21:00']], 2: [['19:00', '21:00']], 3: [['19:00', '21:00']], 4: [['19:00', '21:00']], 5: [['19:00', '21:00']], 6: [] },
  notice: 24, // hours before a meeting in which it cannot be booked any more
  ahead: 28, // days that are shown
  gap: 10, // free minutes before and after everything else in the calendar
  most: 3, // meetings on one day
  off: [], // dates without meetings, such as 2027-01-01
  note: '',
}

const clocks = new Map()
function clock(zone) {
  if (!clocks.has(zone)) clocks.set(zone, new Intl.DateTimeFormat('en-CA', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }))
  return clocks.get(zone)
}
/** What a clock in `zone` shows at `at`, as ['2027-01-05', '19:30']. */
export function local(at, zone) {
  const p = Object.fromEntries(clock(zone).formatToParts(at).map((x) => [x.type, x.value]))
  return [`${p.year}-${p.month}-${p.day}`, `${p.hour}:${p.minute}`]
}
/** The moment a clock in `zone` shows `date` and `time`, or null when that time is skipped in spring. */
export function moment(date, time, zone) {
  const want = Date.parse(`${date}T${time}:00Z`)
  let at = want
  for (let i = 0; i < 3; i++) { const [d, t] = local(at, zone); at += want - Date.parse(`${d}T${t}:00Z`) }
  const [d, t] = local(at, zone)
  return d === date && t === time ? at : null
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/, DATE = /^\d{4}-\d{2}-\d{2}$/
/** Returns clean settings, or a sentence that says what is wrong. */
export function readSettings(b) {
  if (!b || typeof b !== 'object') return 'That could not be read.'
  const zone = String(b.zone ?? '')
  try { clock(zone) } catch { return 'That time zone is unknown.' }
  if (!zone) return 'Please choose a time zone.'
  const whole = (v, low, high) => Number.isInteger(v) && v >= low && v <= high
  const lengths = [...new Set(Array.isArray(b.lengths) ? b.lengths : [])].sort((x, y) => x - y)
  if (!lengths.length || !lengths.every((l) => [15, 30, 45, 60].includes(l))) return 'Please choose at least one length.'
  const week = {}
  for (let d = 0; d < 7; d++) {
    const spans = b.week?.[d] ?? []
    if (!Array.isArray(spans) || spans.length > 6) return `${DAYS[d]} has too many times.`
    for (const s of spans) if (!Array.isArray(s) || !TIME.test(s[0]) || !TIME.test(s[1]) || s[0] >= s[1]) return `${DAYS[d]}: a time has to end after it starts, on the same day.`
    week[d] = spans.map(([x, y]) => [x, y]).sort((x, y) => (x[0] < y[0] ? -1 : 1))
    if (week[d].some((s, i) => i && s[0] < week[d][i - 1][1])) return `${DAYS[d]} has times that overlap.`
  }
  if (!whole(b.notice, 1, 336)) return 'The notice has to be between 1 and 336 hours.'
  if (!whole(b.ahead, 1, 60)) return 'People can book between 1 and 60 days ahead.'
  if (!whole(b.gap, 0, 120)) return 'The gap has to be between 0 and 120 minutes.'
  if (!whole(b.most, 1, 12)) return 'There can be between 1 and 12 meetings on a day.'
  const off = Array.isArray(b.off) ? [...new Set(b.off)].sort() : []
  if (off.length > 200 || !off.every((d) => DATE.test(d) && !Number.isNaN(Date.parse(d)))) return 'A day off is not a date.'
  return { on: b.on === true, zone, lengths, week, notice: b.notice, ahead: b.ahead, gap: b.gap, most: b.most, off, note: String(b.note ?? '').trim().slice(0, 400) }
}

/**
 * All starts for a meeting of `length` minutes within the owner's hours, as { free, taken }.
 * `busy` has [from, to] and `booked` the starts of meetings made here. Why a time is taken is not said.
 */
export function starts(settings, { busy, booked = [] }, length, now) {
  const { zone, week, notice, ahead, gap, most, off } = settings, free = [], taken = [], step = Math.min(30, length)
  const first = now + notice * HOUR, perDay = new Map()
  for (const b of booked) { const [d] = local(b, zone); perDay.set(d, (perDay.get(d) ?? 0) + 1) }
  const [today] = local(now, zone)
  for (let i = 0; i <= ahead; i++) {
    const noon = new Date(Date.parse(`${today}T12:00:00Z`) + i * 24 * HOUR), date = noon.toISOString().slice(0, 10)
    if (off.includes(date)) continue
    const full = (perDay.get(date) ?? 0) >= most
    for (const [from, to] of week[noon.getUTCDay()] ?? []) {
      const [h, m] = from.split(':').map(Number), [eh, em] = to.split(':').map(Number)
      for (let t = h * 60 + m; t + length <= eh * 60 + em; t += step) {
        const at = moment(date, `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`, zone)
        if (at === null || at < first) continue
        const end = at + length * MINUTE
        const clash = busy.some(([a, b]) => at < b + gap * MINUTE && end > a - gap * MINUTE)
        ;(full || clash ? taken : free).push(at)
      }
    }
  }
  return { free, taken }
}
export const freeStarts = (...all) => starts(...all).free

/** Returns the request of a visitor, or a sentence that says what is wrong with it. */
export function readRequest(b, settings) {
  const one = (v, most) => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, most) // eslint-disable-line no-control-regex
  const r = { start: Number(b?.start), length: Number(b?.length), name: one(b?.name, 80), email: one(b?.email, 120), topic: one(b?.topic, 400), zone: one(b?.zone, 60) }
  if (!Number.isSafeInteger(r.start) || !settings.lengths.includes(r.length)) return 'Please choose a time.'
  if (r.name.length < 2) return 'Please write your name.'
  if (!/^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]{2,}$/.test(r.email)) return 'Please enter a valid email address.'
  if (r.topic.length < 5) return 'Please write in a few words what you would like to talk about.'
  if (/https?:\/\/|www\./i.test(`${r.name} ${r.topic}`)) return 'Please leave links out. You can send them after the invitation arrives.'
  return r
}
