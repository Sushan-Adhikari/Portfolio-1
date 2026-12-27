import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fromEntry, ended, everyWeek, recurrence, weekly } from '../src/events.js'
import { atNight, freeStarts, local, moment, offers, readEntry, readRequest, readSettings, starts, upgrade, USUAL, without, weeklyStarts } from '../src/slots.js'
import { declined, remember, reminders } from '../src/watch.js'

const utc = (s) => Date.parse(`${s}Z`), none = { busy: [], booked: [] }
const only = (more) => ({ ...USUAL, on: true, week: { 0: [], 1: [], 2: [['19:00', '21:00', 'online']], 3: [], 4: [], 5: [], 6: [] }, notice: 1, ahead: 7, gap: 0, ...more }) // Tuesdays
const NOW = utc('2027-01-04T06:00') // a Monday
const shown = (list, zone = 'Asia/Kathmandu') => list.map((t) => local(t, zone).join(' '))

test('clocks: Nepal is 5:45 ahead, and summer time is followed', () => {
  assert.equal(moment('2027-01-05', '19:00', 'Asia/Kathmandu'), utc('2027-01-05T13:15'))
  assert.equal(moment('2027-01-05', '09:00', 'America/New_York'), utc('2027-01-05T14:00'))
  assert.equal(moment('2027-07-06', '09:00', 'America/New_York'), utc('2027-07-06T13:00'))
  assert.equal(moment('2027-03-14', '02:30', 'America/New_York'), null, 'this time is skipped that night')
  assert.deepEqual(local(utc('2027-01-05T18:15'), 'Asia/Kathmandu'), ['2027-01-06', '00:00'])
})

test('free times lie in the week, end in time, and start every half hour', () => {
  assert.deepEqual(shown(freeStarts(only(), none, { length: 30 }, NOW)), ['2027-01-05 19:00', '2027-01-05 19:30', '2027-01-05 20:00', '2027-01-05 20:30'])
  assert.deepEqual(shown(freeStarts(only(), none, { length: 60 }, NOW)), ['2027-01-05 19:00', '2027-01-05 19:30', '2027-01-05 20:00'])
  assert.equal(freeStarts(only(), none, { length: 15 }, NOW).length, 8)
})

test('the calendar, the gap, the notice, days off and full days are respected', () => {
  const lesson = [utc('2027-01-05T13:45'), utc('2027-01-05T14:15')] // 19:30 to 20:00
  assert.deepEqual(shown(freeStarts(only(), { busy: [lesson] }, { length: 30 }, NOW)), ['2027-01-05 19:00', '2027-01-05 20:00', '2027-01-05 20:30'])
  const all = starts(only(), { busy: [lesson] }, { length: 30 }, NOW)
  assert.deepEqual(shown(all.taken), ['2027-01-05 19:30'], 'taken times are named without a reason')
  assert.equal(starts(only({ most: 1 }), { busy: [], booked: [utc('2027-01-05T04:00')] }, { length: 30 }, NOW).taken.length, 4, 'a full day is taken')
  assert.deepEqual(shown(freeStarts(only({ gap: 10 }), { busy: [lesson] }, { length: 30 }, NOW)), ['2027-01-05 20:30'])
  assert.deepEqual(shown(freeStarts(only({ notice: 32 }), none, { length: 30 }, NOW)), ['2027-01-05 20:00', '2027-01-05 20:30'])
  assert.deepEqual(freeStarts(only({ off: ['2027-01-05'] }), none, { length: 30 }, NOW), [])
  const two = [utc('2027-01-05T04:00'), utc('2027-01-05T05:00')]
  assert.equal(freeStarts(only({ most: 2 }), { busy: [], booked: two }, { length: 30 }, NOW).length, 0)
  assert.equal(freeStarts(only({ most: 3 }), { busy: [], booked: two }, { length: 30 }, NOW).length, 4)
})

test('every free time is inside the hours and free, for random calendars in several zones', () => {
  let seed = 7; const random = (n) => { seed = (seed * 48271) % 2147483647; return seed % n }
  for (let i = 0; i < 300; i++) {
    const zone = ['Asia/Kathmandu', 'America/New_York', 'Europe/Berlin', 'Australia/Lord_Howe'][random(4)], from = 6 + random(8), to = from + 1 + random(8)
    const settings = only({ zone, ahead: 14, gap: random(3) * 10, week: Object.fromEntries([...Array(7).keys()].map((d) => [d, [[`${String(from).padStart(2, '0')}:00`, `${String(to).padStart(2, '0')}:00`, 'both']]])) })
    const now = NOW + random(400) * 86400e3, length = [15, 30, 45, 60][random(4)]
    const busy = Array.from({ length: random(12) }, () => { const a = now + random(14 * 96) * 900e3; return [a, a + (1 + random(8)) * 900e3] })
    for (const t of freeStarts(settings, { busy }, { length }, now)) {
      const [day, start] = local(t, zone), [sameDay, end] = local(t + length * 60e3, zone)
      assert.ok(day === sameDay && start >= settings.week[0][0][0] && end <= settings.week[0][0][1])
      assert.ok(t >= now + settings.notice * 3600e3)
      assert.ok(busy.every(([a, b]) => t >= b + settings.gap * 60e3 || t + length * 60e3 <= a - settings.gap * 60e3))
    }
  }
})

test('hours can be only online or only in person, and extra hours count for one date, even on a day off', () => {
  const s = only({ week: { ...only().week, 2: [['10:00', '11:00', 'person'], ['19:00', '20:00', 'both']] }, extra: [{ date: '2027-01-06', from: '15:00', to: '16:00', how: 'person' }], off: ['2027-01-06'] })
  assert.deepEqual(shown(freeStarts(s, none, { length: 60, how: 'person' }, NOW)), ['2027-01-05 10:00', '2027-01-05 19:00', '2027-01-06 15:00'])
  assert.deepEqual(shown(freeStarts(s, none, { length: 60, how: 'online' }, NOW)), ['2027-01-05 19:00'])
  assert.deepEqual([offers(s, 'person'), offers(USUAL, 'person')], [true, false])
})

test('settings are checked, and older ones still work', () => {
  assert.deepEqual(readSettings(USUAL), USUAL)
  const { types, extra, place, remind, ...older } = USUAL // as the first version kept them
  const up = upgrade({ ...older, lengths: [45], week: { 1: [['10:00', '12:00']] } })
  assert.deepEqual([up.week[1], up.week[2], up.types[0].lengths, up.lengths], [[['10:00', '12:00', 'online']], [], [45], undefined])
  assert.equal(typeof readSettings(up), 'object')
  assert.match(readSettings({ ...USUAL, zone: 'Asia/Atlantis' }), /unknown/)
  assert.match(readSettings({ ...USUAL, week: { 1: [['20:00', '19:00', 'both']] } }), /^Monday/)
  assert.match(readSettings({ ...USUAL, week: { 1: [['10:00', '12:00', 'both'], ['11:00', '13:00', 'both']] } }), /overlap/)
  assert.match(readSettings({ ...USUAL, types: [] }), /kind of meeting/)
  assert.match(readSettings({ ...USUAL, types: [types[0], { ...types[0], id: 'x' }] }), /two kinds/)
  assert.match(readSettings({ ...USUAL, types: [{ ...types[0], lengths: [] }] }), /length/)
  assert.match(readSettings({ ...USUAL, place: '', extra: [{ date: '2027-01-06', from: '15:00', to: '16:00', how: 'person' }] }), /where/)
  assert.match(readSettings({ ...USUAL, off: ['soon'] }), /not a date/)
  assert.match(readSettings(null), /read/)
  assert.deepEqual([extra, remind.meetings > 0, place.length > 0], [[], true, true])
})

test('nobody books in their own night, and in person the clock of the owner counts', () => {
  const two = moment('2027-01-05', '02:00', 'Asia/Kathmandu') // 15:15 the day before in New York
  const night = (how, zone, at = two) => atNight(at, how, zone, 'Asia/Kathmandu')
  assert.deepEqual([night('online', 'Asia/Kathmandu'), night('online', 'Asia/Kolkata'), night('online', 'America/New_York'), night('person', 'America/New_York')], [true, true, false, true])
  assert.equal(night('online', 'Asia/Kathmandu', moment('2027-01-05', '06:00', 'Asia/Kathmandu')), false)
  const wish = { type: 'career-advice', how: 'online', start: two, length: 30, name: 'Asha', email: 'a@example.com', zone: 'Asia/Kathmandu' }
  assert.match(readRequest(wish, USUAL, NOW), /night/)
  assert.equal(readRequest({ ...wish, zone: 'America/New_York' }, USUAL, NOW).start, two)
  assert.equal(readRequest(wish, { ...USUAL, night: false }, NOW).start, two)
})

test('requests are checked', () => {
  const wish = { type: 'project-supervision', how: 'online', start: NOW, length: 30, name: 'Asha <b>', email: 'asha@example.com', others: ['Bibek@example.com', '', 'asha@example.com', 'bibek@example.com'], detail: 'Crop  prices', note: 'See https://example.com/draft', zone: 'Europe/Berlin' }
  const read = (more) => readRequest({ ...wish, ...more }, USUAL, NOW)
  assert.deepEqual(read(), { type: 'project-supervision', way: 'book', how: 'online', length: 30, start: NOW, place: '', name: 'Asha b', email: 'asha@example.com', others: [{ name: '', email: 'bibek@example.com' }], detail: 'Crop prices', note: wish.note, zone: 'Europe/Berlin' })
  assert.match(read({ detail: 'Win now at www.example.com' }), /links/)
  assert.match(read({ length: 60 }), /time/)
  assert.match(read({ email: 'a@b.c, d@e.f' }), /email/)
  assert.deepEqual(read({ others: [{ name: ' Bibek | Rai', email: 'Bibek@example.com' }, { name: '', email: 'c@example.com' }, { name: '', email: '' }] }).others, [{ name: 'Bibek Rai', email: 'bibek@example.com' }, { name: '', email: 'c@example.com' }])
  assert.match(read({ others: [{ name: 'Bibek', email: '' }] }), /addresses/)
  assert.match(read({ others: [{ name: 'www.example.com', email: 'b@example.com' }] }), /names/)
  assert.match(read({ others: ['someone'] }), /addresses/)
  assert.match(read({ others: Array.from({ length: 9 }, (_, i) => `a${i}@example.com`) }), /eight/)
  assert.match(read({ detail: '' }), /Name of your project/)
  assert.match(read({ type: 'dinner' }), /about/)
  assert.equal(read({ how: 'person' }).place, USUAL.place)
  const event = { type: 'event-invitation', how: 'person', date: '2027-02-10', time: '14:00', length: 120, place: 'CV Raman Hall', zone: 'Asia/Kathmandu' }
  assert.deepEqual([read(event).start, read(event).place], [utc('2027-02-10T08:15'), 'CV Raman Hall'])
  assert.match(read({ ...event, place: '' }), /where/)
  assert.match(read({ ...event, date: '2026-02-10' }), /over/)
})

test('classes, duties and meetings of the owner', () => {
  const zone = 'Asia/Kathmandu', lesson = readEntry({ kind: 'class', title: 'COMP 307', group: 'CE 3rd year', block: '9', room: '204', date: '2027-01-04', from: '10:00', to: '11:00', days: [2, 4], until: '2027-04-30' }, zone)
  assert.equal(lesson.start, moment('2027-01-05', '10:00', zone), 'the first one is on a Tuesday, not on the Monday that was entered')
  const made = fromEntry(lesson, { id: 'x', site: 'https://a.b', zone })
  assert.deepEqual([made.event.summary, made.event.location, made.event.recurrence[0], made.tell], ['COMP 307, CE 3rd year', 'Block 9, Room 204', 'RRULE:FREQ=WEEKLY;BYDAY=TU,TH;UNTIL=20270430T181459Z', false])
  assert.match(readEntry({ kind: 'class', title: 'X', date: '2027-01-04', from: '10:00', to: '11:00', days: [], until: '2027-04-30' }, zone), /day of the week/)
  const exam = readEntry({ kind: 'busy', title: 'Exam duty', whole: true, date: '2027-01-04', last: '2027-01-06' }, zone)
  assert.equal(exam.end - exam.start, 3 * 86400e3)
  const talk = readEntry({ kind: 'meeting', title: 'Plan', how: 'online', date: '2027-01-04', from: '10:00', to: '11:00', guests: ['a@example.com'] }, zone)
  assert.equal(fromEntry(talk, { id: 'x', site: 'https://a.b', zone, place: 'here' }).meet, true)
  assert.match(readEntry({ kind: 'busy', title: 'X', date: '2027-01-04', from: '10:00', to: '11:00', guests: ['a@example.com'] }, zone), /guests/)
})

test('a meeting is not in its own way when it is moved', () => {
  assert.deepEqual(without([[0, 10], [20, 30]], 4, 6), [[0, 4], [6, 10], [20, 30]])
  assert.deepEqual(without([[4, 6]], 4, 6), [])
})

test('what is worth a notification', () => {
  const at = NOW + 3600e3, e = (id, kind, start, answers = []) => ({ id, kind, start, end: start + 1800e3, guests: answers.map((answer) => ({ answer })) })
  const known = remember([e('a', 'meeting', at), e('b', 'class', at), e('c', 'request', at)])
  assert.deepEqual(reminders(known, { meetings: 30, others: 15 }, [], NOW).map((r) => [r.id, (at - r.at) / 60e3]), [['a', 30], ['b', 15]])
  assert.deepEqual(reminders(known, { meetings: 30, others: 0 }, [`a@${at}`], NOW), [])
  assert.deepEqual(declined(known, [e('a', 'meeting', at, ['declined', 'accepted']), e('new', 'meeting', at, ['declined'])]).map((x) => x.id), ['a'])
  assert.doesNotMatch(JSON.stringify(known), /title|email|name/)
})

test('weekly times are free nearly every week, and say which weeks are left out', () => {
  const zone = 'Asia/Kathmandu', now = moment('2027-01-01', '08:00', zone), at = (d, t = '17:00') => moment(d, t, zone)
  const s = { ...structuredClone(USUAL), week: { ...USUAL.week, 0: [], 1: [], 2: [['17:00', '18:00', 'online']], 3: [], 4: [], 5: [] }, gap: 10, semester: '2027-03-31', off: ['2027-01-26'] }
  const all = (busy = [], more = {}) => weeklyStarts({ ...s, ...more }, { busy, booked: [] }, { length: 30, how: 'online' }, now)
  const [five, half] = all()
  assert.deepEqual([five.start, five.last, five.count, five.skip], [at('2027-01-05'), at('2027-03-30'), 12, [at('2027-01-26')]])
  assert.equal(half.start, at('2027-01-05', '17:30'))
  // busy in the first and in one other week
  const one = (d) => [at(d), at(d, '17:20')]
  assert.deepEqual(all([one('2027-01-05'), one('2027-02-16')])[0], { start: at('2027-01-12'), last: at('2027-03-30'), count: 10, skip: [at('2027-01-26'), at('2027-02-16')] })
  // busy in half of the weeks: only the other time is left, and that one keeps its gap
  assert.equal(all(['2027-01-05', '2027-01-12', '2027-01-19', '2027-02-02', '2027-02-09'].map((d) => [at(d), at(d, '17:10')])).length, 1)
  assert.deepEqual(all([], { semester: '' }), [])
  assert.deepEqual(all([], { semester: '2027-01-10' }), [], 'too late in the semester')
  assert.deepEqual(weeklyStarts(s, { busy: [], booked: [] }, { length: 30, how: 'person' }, now), [])
})

test('weekly times in words, and as rules of a calendar', () => {
  const zone = 'Asia/Kathmandu', at = (d) => moment(d, '17:00', zone), w = { start: at('2027-01-05'), last: at('2027-03-30'), skip: [at('2027-01-26')] }
  assert.deepEqual(recurrence(w, zone), ['RRULE:FREQ=WEEKLY;BYDAY=TU;UNTIL=20270330T111500Z', 'EXDATE:20270126T111500Z'])
  assert.equal(everyWeek(weekly(w), w.start, w.start + 30 * 60e3, zone), 'every Tuesday, 17:00 to 17:30, from 5 January to 30 March, not on 26 January')
  const over = ended({ start: w.start, data: weekly(w) }, zone, at('2027-02-10'))
  assert.deepEqual(over.event.recurrence, ['RRULE:FREQ=WEEKLY;BYDAY=TU;UNTIL=20270210T111500Z', 'EXDATE:20270126T111500Z'])
  assert.deepEqual(ended({ start: w.start, data: weekly(w) }, zone, at('2027-05-10')).data, { last: String(w.last) }, 'nothing is made longer')
})
