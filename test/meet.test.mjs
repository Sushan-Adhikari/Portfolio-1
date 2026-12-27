import assert from 'node:assert/strict'
import { test } from 'node:test'
import { both, byDay, cityOf, monthName, peopleIn, weeks } from '../src/meet/times.js'

const utc = (s) => Date.parse(`${s}Z`)

test('times fall on the day of the visitor', () => {
  const starts = [utc('2027-01-05T18:30'), utc('2027-01-05T13:15')]
  assert.deepEqual([...byDay(starts, 'Asia/Kathmandu').keys()], ['2027-01-05', '2027-01-06'])
  assert.deepEqual([...byDay(starts, 'America/New_York')], [['2027-01-05', [starts[1], starts[0]]]])
})

test('both clocks are told, and only one when they agree', () => {
  assert.deepEqual(both(utc('2027-01-05T13:15'), 30, 'America/New_York', 'Asia/Kathmandu'), { mine: '08:15 to 08:45', theirs: '19:00 in Kathmandu' })
  assert.equal(both(utc('2027-01-05T13:15'), 30, 'Asia/Kathmandu', 'Asia/Kathmandu').theirs, '')
  assert.equal(both(utc('2027-01-05T19:00'), 30, 'America/New_York', 'Asia/Kathmandu').theirs, '00:45 on Wednesday in Kathmandu')
  assert.equal(cityOf('Asia/Katmandu'), 'Kathmandu')
})

test('people can be pasted as they stand in a mail', () => {
  assert.deepEqual(peopleIn('Asha Rai <asha@example.com>, "Bibek KC" <b@example.com>; c@example.com'), [{ name: 'Asha Rai', email: 'asha@example.com' }, { name: 'Bibek KC', email: 'b@example.com' }, { name: '', email: 'c@example.com' }])
  assert.deepEqual(peopleIn('a@example.com b@example.com\nc@example.com').map((p) => p.email), ['a@example.com', 'b@example.com', 'c@example.com'])
  assert.deepEqual(peopleIn('Asha Rai'), [])
})

test('months are laid out from Monday', () => {
  const w = weeks('2027-02')
  assert.deepEqual([w.length, w[0][0], w.at(-1)[6]], [4, '2027-02-01', '2027-02-28'])
  assert.deepEqual(weeks('2028-02').flat().filter(Boolean).length, 29)
  assert.equal(weeks('2026-11')[0][6], '2026-11-01')
  assert.equal(monthName('2027-01'), 'January 2027')
})
