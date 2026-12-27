import assert from 'node:assert/strict'
import { test } from 'node:test'
import { freeStarts, starts, local, moment, readRequest, readSettings, USUAL } from '../src/slots.js'

const utc = (s) => Date.parse(`${s}Z`), none = { busy: [], booked: [] }
const only = (more) => ({ ...USUAL, on: true, week: { 0: [], 1: [], 2: [['19:00', '21:00']], 3: [], 4: [], 5: [], 6: [] }, notice: 1, ahead: 7, gap: 0, ...more }) // Tuesdays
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
  assert.deepEqual(shown(freeStarts(only(), none, 30, NOW)), ['2027-01-05 19:00', '2027-01-05 19:30', '2027-01-05 20:00', '2027-01-05 20:30'])
  assert.deepEqual(shown(freeStarts(only(), none, 60, NOW)), ['2027-01-05 19:00', '2027-01-05 19:30', '2027-01-05 20:00'])
  assert.equal(freeStarts(only(), none, 15, NOW).length, 8)
})

test('the calendar, the gap, the notice, days off and full days are respected', () => {
  const lesson = [utc('2027-01-05T13:45'), utc('2027-01-05T14:15')] // 19:30 to 20:00
  assert.deepEqual(shown(freeStarts(only(), { busy: [lesson] }, 30, NOW)), ['2027-01-05 19:00', '2027-01-05 20:00', '2027-01-05 20:30'])
  const all = starts(only(), { busy: [lesson] }, 30, NOW)
  assert.deepEqual(shown(all.taken), ['2027-01-05 19:30'], 'taken times are named without a reason')
  assert.equal(starts(only({ most: 1 }), { busy: [], booked: [utc('2027-01-05T04:00')] }, 30, NOW).taken.length, 4, 'a full day is taken')
  assert.deepEqual(shown(freeStarts(only({ gap: 10 }), { busy: [lesson] }, 30, NOW)), ['2027-01-05 20:30'])
  assert.deepEqual(shown(freeStarts(only({ notice: 32 }), none, 30, NOW)), ['2027-01-05 20:00', '2027-01-05 20:30'])
  assert.deepEqual(freeStarts(only({ off: ['2027-01-05'] }), none, 30, NOW), [])
  const two = [utc('2027-01-05T04:00'), utc('2027-01-05T05:00')]
  assert.equal(freeStarts(only({ most: 2 }), { busy: [], booked: two }, 30, NOW).length, 0)
  assert.equal(freeStarts(only({ most: 3 }), { busy: [], booked: two }, 30, NOW).length, 4)
})

test('every free time is inside the hours and free, for random calendars in several zones', () => {
  let seed = 7; const random = (n) => { seed = (seed * 48271) % 2147483647; return seed % n }
  for (let i = 0; i < 300; i++) {
    const zone = ['Asia/Kathmandu', 'America/New_York', 'Europe/Berlin', 'Australia/Lord_Howe'][random(4)], from = 6 + random(8), to = from + 1 + random(8)
    const settings = only({ zone, ahead: 14, gap: random(3) * 10, week: Object.fromEntries([...Array(7).keys()].map((d) => [d, [[`${String(from).padStart(2, '0')}:00`, `${String(to).padStart(2, '0')}:00`]]])) })
    const now = NOW + random(400) * 86400e3, length = [15, 30, 45, 60][random(4)]
    const busy = Array.from({ length: random(12) }, () => { const a = now + random(14 * 96) * 900e3; return [a, a + (1 + random(8)) * 900e3] })
    for (const t of freeStarts(settings, { busy }, length, now)) {
      const [day, start] = local(t, zone), [sameDay, end] = local(t + length * 60e3, zone)
      assert.ok(day === sameDay && start >= settings.week[0][0][0] && end <= settings.week[0][0][1])
      assert.ok(t >= now + settings.notice * 3600e3)
      assert.ok(busy.every(([a, b]) => t >= b + settings.gap * 60e3 || t + length * 60e3 <= a - settings.gap * 60e3))
    }
  }
})

test('settings and requests are checked', () => {
  assert.deepEqual(readSettings(USUAL), USUAL)
  assert.match(readSettings({ ...USUAL, zone: 'Asia/Atlantis' }), /unknown/)
  assert.match(readSettings({ ...USUAL, week: { 1: [['20:00', '19:00']] } }), /^Monday/)
  assert.match(readSettings({ ...USUAL, week: { 1: [['10:00', '12:00'], ['11:00', '13:00']] } }), /overlap/)
  assert.match(readSettings({ ...USUAL, lengths: [] }), /length/)
  assert.match(readSettings({ ...USUAL, off: ['soon'] }), /not a date/)
  assert.match(readSettings(null), /read/)
  const wish = { start: NOW, length: 30, name: 'Asha <b>', email: 'asha@example.com', topic: 'Your  paper on\ntranslation', zone: 'Europe/Berlin' }
  assert.deepEqual(readRequest(wish, USUAL), { ...wish, name: 'Asha b', topic: 'Your paper on translation' })
  assert.match(readRequest({ ...wish, topic: 'Win now at www.example.com' }, USUAL), /links/)
  assert.match(readRequest({ ...wish, length: 60 }, USUAL), /time/)
  assert.match(readRequest({ ...wish, email: 'a@b.c, d@e.f' }, USUAL), /email/)
})
