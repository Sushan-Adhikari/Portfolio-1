import assert from 'node:assert/strict'
import { test } from 'node:test'
import { clashes, items, next, onDay, rule, weekOf } from '../src/stats/items.js'

const Z = 'Asia/Kathmandu', at = (d, t) => Date.parse(`${d}T${t}:00+05:45`), DAY = '2027-01-05'
const own = (id, kind, from, to, more = {}) => ({ id, kind, start: at(DAY, from), end: at(DAY, to), title: id, place: '', guests: [], data: {}, ...more })
const all = items({
  entries: [own('a', 'class', '10:00', '11:00', { of: 'series', place: 'Block 9, Room 204' }), own('b', 'busy', '10:30', '12:00'), own('c', 'meeting', '12:00', '12:30', { data: { name: 'Asha' }, meet: 'x' }), own('d', 'request', '14:00', '16:00', { data: { name: 'Bibek', way: 'propose' } })],
  others: [{ id: 'h', title: 'Holiday', day: true, from: '2027-01-05', to: '2027-01-06' }, { id: 't', title: 'Trip', from: at('2027-01-04', '20:00'), to: at('2027-01-06', '08:00'), blocks: true }, { id: 'n', title: 'Night bus', from: at(DAY, '22:00'), to: at('2027-01-06', '03:00'), blocks: false }],
})

test('a day shows everything, with things side by side when they overlap', () => {
  const { whole, timed } = onDay(all, DAY, Z), lanes = Object.fromEntries(timed.map((t) => [t.id, [t.from, t.to, t.lane, t.lanes]]))
  assert.deepEqual(whole.map((w) => w.title), ['Holiday', 'Trip'])
  assert.deepEqual(lanes, { a: [600, 660, 0, 2], b: [630, 720, 1, 2], c: [720, 750, 0, 1], d: [840, 960, 0, 1], n: [1320, 1440, 0, 1] })
  assert.deepEqual(onDay(all, '2027-01-06', Z).timed.map((t) => [t.id, t.from, t.to]), [['t', 0, 480], ['n', 0, 180]])
  assert.equal(onDay(all, '2027-01-06', Z).whole.length, 0, 'a holiday ends before the date Google gives')
})

test('names, places and weeks', () => {
  assert.deepEqual(all.filter((i) => 'cd'.includes(i.id)).map((i) => [i.title, i.place]), [['Asha', 'Google Meet'], ['Bibek?', '']])
  assert.deepEqual([weekOf(DAY)[0], weekOf(DAY)[6]], ['2027-01-03', '2027-01-09'], 'Sunday first')
})

test('what is in the way, and what comes next', () => {
  const ids = (from, to, id) => clashes(all, at(DAY, from), at(DAY, to), id).map((i) => i.id).filter((i) => i !== 't')
  assert.deepEqual(ids('10:00', '10:30'), ['a'])
  assert.deepEqual(ids('10:00', '10:30', 'series'), [], 'a class does not clash with itself')
  assert.deepEqual([ids('14:00', '15:00'), ids('22:00', '23:00')], [[], []], 'an open invitation and free things do not block')
  assert.equal(next(all, at(DAY, '10:15')).id, 'a')
  assert.equal(next(all, at(DAY, '11:15')).id, 'b')
  assert.equal(next(all, at(DAY, '13:00')).id, 'n')
})

test('the rule of a class is read back', () => {
  assert.deepEqual(rule('RRULE:FREQ=WEEKLY;BYDAY=TU,TH;UNTIL=20270430T181459Z'), { days: [2, 4], until: Date.UTC(2027, 3, 30, 18, 14, 59) })
  assert.equal(rule(''), null)
})
