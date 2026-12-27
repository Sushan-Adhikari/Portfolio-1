import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { Counter, place, reader, readMessage, source } from '../src/counter.js'

const HOUR = 3600e3, DAY = 24 * HOUR, NEPAL = 345
const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'
const KATHMANDU = { country: 'NP', region: 'Bagmati', city: 'Kathmandu', latitude: '27.70169', longitude: '85.32060' }
const make = (at = Date.UTC(2026, 11, 27, 10)) => {
  const db = new DatabaseSync(':memory:'), clock = { at }
  // Cloudflare's exec runs one statement and gives back rows
  const sql = { exec: (query, ...values) => { const s = db.prepare(query), rows = /^\s*SELECT/i.test(query) ? s.all(...values).map((r) => ({ ...r })) : (s.run(...values), []); return { toArray: () => rows } } }
  const counter = new Counter(sql, () => clock.at)
  const open = (n, body = {}, from = {}) => counter.seen({ id: `visit-number-${String(n).padStart(6, '0')}`, ...body }, { address: '1.1.1.1', agent: CHROME, cf: KATHMANDU, own: ['sushanadhikari.com.np'], ...from })
  return { counter, clock, open, db }
}

test('opens are counted once, however many messages a page sends', async () => {
  const { counter, open } = make()
  await open(1); await open(1, { seconds: 40 }); await open(1, { seconds: 95 }); await open(1, { seconds: 60 })
  await open(2)
  await open(3, {}, { address: '2.2.2.2' })
  const r = counter.report(7, NEPAL)
  assert.deepEqual([r.opens, r.people, r.seconds], [3, 2, 95])
  assert.deepEqual(r.days.at(-1), { day: '2026-12-27', opens: 3, people: 2 })
  assert.equal(r.days.length, 7)
})

test('a click counts every time, a section once for each visit', async () => {
  const { counter, open } = make(), cosmira = { kind: 'project', name: 'Cosmira / Live demo' }
  await open(1, { events: [cosmira, cosmira, { kind: 'section', name: 'Research' }] })
  await open(1, { events: [{ kind: 'section', name: 'Research' }, { kind: 'nonsense', name: 'x' }, { kind: 'link', name: '' }, null] })
  await open(2, { events: [cosmira] })
  const r = counter.report(30, NEPAL)
  assert.deepEqual(r.clicks, [{ kind: 'project', name: 'Cosmira / Live demo', times: 3, opens: 2 }])
  assert.deepEqual(r.sections, [{ name: 'Research', opens: 1 }])
  assert.deepEqual(r.recent.find((v) => v.did.length === 2).did.map((d) => [d.name, d.times]), [['Cosmira / Live demo', 2], ['Research', 1]])
})

test('days follow the time zone of the reader', async () => {
  const { counter, open } = make(Date.UTC(2026, 11, 27, 18, 30)) // 00:15 on the 28th in Nepal
  await open(1)
  assert.equal(counter.report(1, NEPAL).days[0].day, '2026-12-28')
  assert.equal(counter.report(1, NEPAL).opens, 1)
  assert.equal(counter.report(1, 0).days[0].day, '2026-12-27')
})

test('the period before is counted for comparison', async () => {
  const { counter, clock, open } = make()
  await open(1); await open(2); clock.at += 7 * DAY; await open(3)
  const r = counter.report(7, NEPAL)
  assert.deepEqual([r.opens, r.before], [1, 2])
})

test('places are grouped by city and rounded', async () => {
  const { counter, open } = make()
  await open(1); await open(2)
  await open(3, {}, { cf: { country: 'IN', region: 'Kerala', city: 'Palakkad', latitude: '10.7732', longitude: '76.6537' } })
  await open(4, {}, { cf: { country: 'XX' } })
  const { places } = counter.report(7, NEPAL)
  assert.deepEqual(places.map((p) => [p.city, p.country, p.lat, p.opens]).sort((a, b) => b[3] - a[3] || (a[0] < b[0] ? 1 : -1)), [['Kathmandu', 'NP', 27.7, 2], ['Palakkad', 'IN', 10.8, 1], ['', '', null, 1]])
  assert.equal(place({ country: 'T1' }).country, '')
})

test('no address is stored, and the code of a person changes every day', async () => {
  const { counter, clock, open, db } = make()
  await open(1); clock.at += DAY; await open(2)
  const people = db.prepare('SELECT DISTINCT person FROM visits').all()
  assert.equal(people.length, 2)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM salt').get().n, 1)
  for (const table of ['visits', 'events', 'salt', 'messages']) assert.ok(!JSON.stringify(db.prepare(`SELECT * FROM ${table}`).all()).includes('1.1.1.1'))
  clock.at += DAY; counter.tidy()
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM salt').get().n, 0)
})

test('bots, floods and unreadable ids are refused', async () => {
  const { counter, clock, open } = make()
  for (const agent of ['Googlebot/2.1', 'LinkedInBot/1.0 (compatible)', 'facebookexternalhit/1.1', `${CHROME} HeadlessChrome/143`, 'curl/8', '']) assert.equal(await open(1, {}, { agent }), 'bot')
  assert.equal(await counter.seen({ id: 'short' }, { address: '1', agent: CHROME, cf: {} }), 'unreadable')
  const results = []; for (let i = 0; i < 60; i++) results.push(await open(i, {}, { address: '3.3.3.3' }))
  assert.equal(results.filter((r) => r === 'counted').length, 40)
  clock.at += HOUR + 1; assert.equal(await open(900, {}, { address: '3.3.3.3' }), 'counted')
})

test('sources get readable names', () => {
  const from = (referrer, tag, agent) => source({ referrer, tag, agent, own: ['sushanadhikari.com.np'] })
  assert.equal(from('https://www.linkedin.com/feed/'), 'LinkedIn')
  assert.equal(from('android-app://com.linkedin.android/'), 'LinkedIn')
  assert.equal(from('https://l.facebook.com/'), 'Facebook')
  assert.equal(from('https://www.google.com.np/'), 'Google')
  assert.equal(from('https://scholar.google.com/'), 'Google Scholar')
  assert.equal(from('https://sushan-adhikari.github.io/fourier/'), 'GitHub')
  assert.equal(from('https://ku.edu.np/people'), 'ku.edu.np')
  assert.equal(from('https://notlinkedin.example/'), 'notlinkedin.example')
  assert.equal(from('https://www.sushanadhikari.com.np/'), 'Directly')
  assert.equal(from(''), 'Directly')
  assert.equal(from('', '', `${CHROME} [LinkedInApp]`), 'LinkedIn')
  assert.equal(from('https://www.google.com/', 'CV <b>'), 'Link: cv b')
})

test('browsers and devices', () => {
  assert.deepEqual(reader(CHROME), { system: 'Windows', browser: 'Chrome', device: 'Computer' })
  assert.deepEqual(reader('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1'), { system: 'iOS', browser: 'Safari', device: 'Phone' })
  assert.deepEqual(reader('Mozilla/5.0 (Linux; Android 16; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'), { system: 'Android', browser: 'Chrome', device: 'Tablet' })
  assert.equal(reader(`${CHROME} Edg/143.0`).browser, 'Edge')
})

test('messages are checked, kept, limited and can be removed', async () => {
  const good = { name: 'Asha', email: 'asha@example.com', subject: 'Hello', message: 'I would like to talk about your paper.' }
  assert.match(readMessage({ ...good, message: 'short' }), /20 characters/)
  assert.match(readMessage({ ...good, email: 'asha' }), /email/)
  assert.match(readMessage({ ...good, message: 'http://a http://b http://c www.d.com buy this now' }), /links/)
  const m = readMessage({ ...good, name: ' Asha\n\u0007 ' })
  assert.equal(m.name, 'Asha')
  const { counter, clock } = make()
  for (let i = 0; i < 3; i++) { assert.ok(await counter.mayWrite('1.1.1.1')); await counter.keep(m, '1.1.1.1', KATHMANDU) }
  assert.equal(await counter.mayWrite('1.1.1.1'), false)
  assert.equal(await counter.mayWrite('2.2.2.2'), true)
  clock.at += 11 * 60e3; assert.equal(await counter.mayWrite('1.1.1.1'), true)
  const [first] = counter.report(7, NEPAL).messages
  assert.deepEqual([first.name, first.place, first.body], ['Asha', 'Kathmandu, NP', good.message])
  assert.equal('person' in first, false)
  counter.remove(first.id); assert.equal(counter.report(7, NEPAL).messages.length, 2)
})

test('old visits are thrown away', async () => {
  const { counter, clock, open, db } = make()
  await open(1, { events: [{ kind: 'link', name: 'CV / View' }] }); clock.at += 401 * DAY; await open(2); counter.tidy()
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM visits').get().n, 1)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM events').get().n, 0)
})
