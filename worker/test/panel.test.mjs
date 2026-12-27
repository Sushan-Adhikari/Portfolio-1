// Booking and editing, from the page to the calendar and to the commit. Google and GitHub are pretend ones, see google.mjs and github.mjs.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, test } from 'node:test'
import { local, moment, nextDate, USUAL, weekday } from '../src/slots.js'
import { startGitHub } from './github.mjs'
import { startGoogle } from './google.mjs'
import { startPhone } from './phone.mjs'
import { start, stopAll } from './start.mjs'

const SITE = 'https://www.sushanadhikari.com.np', PASSWORD = 'only for this test', KEY = 'k'.repeat(40), REPO = 'someone/site', TOKEN = 'pretend'
const TEXT = readFileSync(new URL('../../test/content.sample.json', import.meta.url), 'utf8')
let google, github, base, bare
before(async () => {
  [google, github] = await Promise.all([startGoogle(KEY), startGitHub(TOKEN, REPO, TEXT)])
  ;[base, bare] = await Promise.all([
    start(8797, { PANEL_PASSWORD: PASSWORD, TURNSTILE_SECRET: '1x0000000000000000000000000000000AA', GOOGLE_SCRIPT_URL: google.url, GOOGLE_SCRIPT_KEY: KEY, GITHUB_TOKEN: TOKEN, GITHUB_REPO: REPO, GITHUB_API: github.url, PUSH_PLAIN: 'yes' }),
    start(8798, { PANEL_PASSWORD: PASSWORD }),
  ])
})
after(async () => { google.stop(); github.stop(); await stopAll() })

const call = async (method, path, body, { panel = false, at = base, headers = {} } = {}) => {
  const r = await fetch(at + path, { method, body: body && JSON.stringify(body), headers: { Origin: SITE, 'User-Agent': 'test', ...(panel ? { Authorization: `Bearer ${PASSWORD}` } : {}), ...headers } })
  return { status: r.status, body: await r.json() }
}
const owner = { panel: true }, always = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, [['10:00', '18:00', 'both']]]))
const guest = { type: 'project-supervision', how: 'online', length: 30, name: 'Asha', email: 'asha@example.com', others: [], detail: 'Crop prices', note: '', zone: 'Asia/Dubai', token: 'XXXX.DUMMY.TOKEN.XXXX' }
const times = async (kind = 'online 30', path = '/times') => (await call('GET', path)).body.times[kind]
const until = async (what) => { for (let i = 0; i < 80; i++) { const v = what(); if (v) return v; await new Promise((r) => setTimeout(r, 200)) } throw new Error(`waited in vain for ${what}`) }
const ZONE = 'Asia/Kathmandu', inDays = (n) => nextDate(local(Date.now(), ZONE)[0], n)

test('nothing is offered before the owner turns it on, and everything of the owner needs the password', async () => {
  assert.deepEqual((await call('GET', '/meetings')).body, { on: false })
  assert.equal((await call('GET', '/times')).body.on, false)
  assert.equal((await call('POST', '/meetings', { ...guest, start: Date.now() })).status, 503)
  assert.equal((await call('GET', '/schedule', undefined, { ...owner, at: bare })).body.connected, false)
  assert.equal((await call('PUT', '/schedule', { ...USUAL, on: true }, { ...owner, at: bare })).status, 400)
  assert.equal((await call('GET', '/content', undefined, { ...owner, at: bare })).body.missing, true)
  const id = 'a'.repeat(32)
  for (const [n, [m, p]] of [['GET', '/schedule'], ['PUT', '/schedule'], ['GET', '/schedule/classes'], ['POST', '/schedule/entries'], ['PUT', `/schedule/entries/${id}`], ['DELETE', `/schedule/entries/${id}`], ['POST', `/schedule/entries/${id}/accept`], ['POST', '/session'], ['GET', '/sessions'], ['DELETE', `/sessions/${id}${id}`], ['PUT', '/push'], ['POST', '/push/test'], ['GET', '/content'], ['PUT', '/content'], ['GET', '/content/history'], ['GET', '/report']].entries()) assert.equal((await call(m, p, m === 'GET' ? undefined : {}, { at: bare })).status, n < 10 ? 401 : 429, `${m} ${p}`)
  assert.equal((await call('GET', '/report', undefined, { ...owner, at: bare })).status, 429, 'after ten wrong ones even the right one waits')
})

test('a team books a free time: all are invited, the note is only for the owner, and the time is gone', async () => {
  assert.equal((await call('PUT', '/schedule', { ...USUAL, on: true, week: always, gap: 0, most: 4 }, owner)).status, 200)
  assert.deepEqual((await call('GET', '/meetings')).body, { on: true })
  const { free: [start, next] } = await times()
  assert.equal((await call('POST', '/meetings', { ...guest, start: start + 60e3 })).status, 409, 'not one of the times')
  assert.equal((await call('POST', '/meetings', { ...guest, start, token: '' })).status, 403)
  const made = await call('POST', '/meetings', { ...guest, start, others: [{ name: 'Bibek Rai', email: 'bibek@example.com' }, { name: '', email: 'c@example.com' }], note: 'We are stuck with the data.' })
  assert.equal(made.status, 201)
  assert.deepEqual([made.body.meeting.meet, made.body.meeting.others, made.body.meeting.waiting], ['https://meet.google.com/abc-defg-hij', [{ name: 'Bibek Rai', email: 'bibek@example.com' }, { name: '', email: 'c@example.com' }], false])
  const event = google.events.get(made.body.meeting.id)
  assert.equal(event.summary, 'Project supervision: Asha and Sushan Adhikari')
  assert.match(event.description, /^Crop prices\n\n.*\/meet\/\?m=[a-v0-9]{32}$/)
  assert.doesNotMatch(event.description, /stuck/, 'the note is not in the invitation')
  assert.deepEqual(google.told.at(-1), { what: 'new', title: event.summary, to: ['asha@example.com', 'bibek@example.com', 'c@example.com'] })
  assert.equal(event.attendees[1].displayName, 'Bibek Rai')
  assert.match(google.mails[0].body, /With: Bibek Rai \(bibek@example\.com\), c@example\.com/)
  assert.deepEqual([google.mails.length, google.mails[0].to, google.mails[0].replyTo], [1, 'owner@example.com', 'asha@example.com'])
  assert.match(google.mails[0].body, /Note for you:\nWe are stuck with the data\./)
  const now = await times()
  assert.ok(!now.free.includes(start) && now.taken.includes(start) && now.free.includes(next))
  assert.equal((await call('POST', '/meetings', { ...guest, start })).status, 409)
  const { entries } = (await call('GET', '/schedule', undefined, owner)).body
  assert.deepEqual(entries.map((m) => [m.kind, m.data.name, m.data.note, m.data.zone]), [['meeting', 'Asha', 'We are stuck with the data.', 'Asia/Dubai']])
})

test('the owner sees the whole calendar, visitors only free and busy', async () => {
  const { free } = await times(), start = free.at(-1)
  google.other.push([start, start + 30 * 60e3, 'Dentist'])
  const late = await call('POST', '/meetings', { ...guest, start })
  assert.deepEqual([late.status, late.body.taken], [409, true], 'something new in the calendar wins')
  const open = (await call('GET', '/times')).body
  assert.ok(open.times['online 30'].taken.includes(start))
  assert.doesNotMatch(JSON.stringify(open), /Asha|Crop|Dentist|meet\.google/)
  const mine = (await call('GET', `/schedule?from=${start - 864e5}&to=${start + 864e5}`, undefined, owner)).body.others.find((o) => o.title === 'Dentist')
  assert.deepEqual([mine.from, mine.note, mine.blocks], [start, 'Bring the card', true])
})

test('guests see and cancel only their own meeting, by its secret name', async () => {
  const id = [...google.events.keys()][0]
  assert.equal((await call('GET', `/meetings/${id}`)).body.meeting.name, 'Asha')
  assert.doesNotMatch(JSON.stringify((await call('GET', `/meetings/${id}`)).body), /stuck/)
  assert.equal((await call('GET', `/meetings/${'a'.repeat(32)}`)).status, 404)
  assert.equal((await call('DELETE', `/meetings/${id}`)).body.cancelled, true)
  assert.equal(google.told.at(-1).what, 'cancelled')
  await until(() => /^Cancelled: Asha/.test(google.mails.at(-1).subject))
  assert.equal((await call('GET', `/meetings/${id}`)).status, 404)
  assert.equal((await call('GET', '/schedule', undefined, owner)).body.entries.length, 0)
})

test('an invitation to an event waits for the owner, who accepts one and declines another', async () => {
  const wish = { ...guest, type: 'event-invitation', how: 'person', detail: 'IT Meet 2027', others: [{ name: 'Chandra', email: 'c@example.com' }], date: inDays(20), time: '14:00', length: 120, place: 'CV Raman Hall', zone: ZONE }
  const told = google.told.length, first = (await call('POST', '/meetings', wish)).body.meeting, start = first.start
  assert.deepEqual(first.others, [{ name: 'Chandra', email: 'c@example.com' }])
  assert.deepEqual([first.waiting, google.told.length], [true, told], 'nobody is invited yet')
  assert.ok((await times()).free.includes(start), 'and the time stays free')
  const yes = await call('POST', `/schedule/entries/${first.id}/accept`, { say: 'I look forward to it.' }, owner)
  assert.deepEqual([yes.body.entry.kind, yes.body.entry.place, yes.body.entry.meet, yes.body.mailed], ['meeting', 'CV Raman Hall', '', true])
  assert.deepEqual(google.told.at(-1), { what: 'changed', title: 'Invitation to an event: Asha and Sushan Adhikari', to: ['asha@example.com', 'c@example.com'] })
  assert.deepEqual([google.mails.at(-1).to, google.mails.at(-1).body], ['asha@example.com,c@example.com', 'I look forward to it.\n\nSushan Adhikari'])
  assert.ok((await times()).taken.includes(start))
  assert.equal((await call('POST', `/schedule/entries/${first.id}/accept`, {}, owner)).status, 409)
  const second = (await call('POST', '/meetings', { ...wish, date: inDays(21) })).body.meeting
  assert.equal((await call('DELETE', `/schedule/entries/${second.id}`, { say: 'I have exams that day.' }, owner)).body.mailed, true)
  assert.match(google.mails.at(-1).body, /^Hello Asha,\n\nI have exams that day\.\n\nThis is about: Invitation to an event, /)
  await call('DELETE', `/schedule/entries/${first.id}`, {}, owner)
})

test('the owner makes a meeting and moves it, and everybody is told', async () => {
  const entry = { kind: 'meeting', title: 'Paper draft', how: 'person', place: '', date: inDays(5), from: '11:00', to: '12:00', guests: ['prof@example.edu'], note: 'Bring the plots' }
  const { body: { entry: made } } = await call('POST', '/schedule/entries', entry, owner)
  assert.deepEqual([made.place, made.meet], [USUAL.place, ''])
  assert.deepEqual([google.told.at(-1).what, google.told.at(-1).to], ['new', ['prof@example.edu']])
  assert.ok((await times()).taken.includes(moment(inDays(5), '11:00', ZONE)))
  const moved = await call('PUT', `/schedule/entries/${made.id}`, { ...entry, how: 'online', from: '15:00', to: '16:00', say: 'I have to guard an exam.' }, owner)
  assert.deepEqual([moved.body.entry.start, moved.body.entry.meet], [moment(inDays(5), '15:00', ZONE), 'https://meet.google.com/abc-defg-hij'])
  assert.equal(google.told.at(-1).what, 'changed')
  assert.deepEqual([google.mails.at(-1).to, google.mails.at(-1).subject], ['prof@example.edu', 'New time: Paper draft'])
  assert.ok((await times()).free.includes(moment(inDays(5), '11:00', ZONE)), 'the old time is free again')
  assert.equal((await call('GET', `/meetings/${made.id}`)).body.meeting.title, 'Paper draft')
})

test('classes repeat every week, block their time, and can be left out once', async () => {
  const date = inDays(3), entry = { kind: 'class', title: 'COMP 307', group: 'CE 3rd year', block: '9', room: '204', teacher: 'Prof. Rai', date, from: '10:00', to: '11:00', days: [weekday(date)], until: inDays(60) }
  const { body } = await call('POST', '/schedule/entries', entry, owner)
  assert.match(body.entry.rule, /^RRULE:FREQ=WEEKLY/)
  assert.equal((await call('GET', '/schedule/classes', undefined, owner)).body.classes.length, 1)
  const all = (await call('GET', '/schedule', undefined, owner)).body.entries.filter((e) => e.kind === 'class')
  assert.ok(all.length >= 8 && all.every((e) => e.of === body.entry.id && e.place === 'Block 9, Room 204' && e.data.group === 'CE 3rd year'))
  const [first, second] = all
  assert.ok(!(await times()).free.includes(first.start))
  assert.equal((await call('DELETE', `/schedule/entries/${first.id}`, {}, owner)).body.removed, true)
  const now = await times()
  assert.ok(now.free.includes(first.start) && !now.free.includes(second.start))
  assert.equal((await call('GET', `/meetings/${second.id}`)).status, 404, 'visitors cannot look at classes')
  assert.equal((await call('GET', `/meetings/${body.entry.id}`)).status, 404)
  assert.equal((await call('DELETE', `/meetings/${body.entry.id}`)).status, 404)
  assert.equal(google.events.get(body.entry.id).status, 'confirmed')
})

test('a team asks for the same time every week, and both sides can cancel one week or all', async () => {
  const { settings } = (await call('GET', '/schedule', undefined, owner)).body, path = '/weekly?how=online&length=30', wish = { ...guest, name: 'Dipa', email: 'dipa@example.com', others: [{ name: 'Esha', email: 'e@example.com' }], weekly: true }
  assert.equal((await call('GET', path)).status, 400, 'not before the owner has set the end of the semester')
  assert.equal((await call('GET', '/times')).body.types[0].weekly, false)
  await call('PUT', '/schedule', { ...settings, semester: inDays(90), off: [inDays(17)] }, owner)
  assert.equal((await call('GET', '/times')).body.types[0].weekly, true)
  const { times: all } = (await call('GET', path)).body, slot = all.find((w) => w.skip.length === 1 && local(w.skip[0], ZONE)[0] === inDays(17) && local(w.start, ZONE)[0] <= inDays(10)), noon = local(slot.start, ZONE)[1]
  assert.ok(slot.count >= 10)
  assert.equal((await call('POST', '/meetings', { ...wish, start: slot.start + 60e3 })).status, 409)
  assert.equal((await call('POST', '/meetings', { ...wish, type: 'research-discussion', start: slot.start })).status, 400)

  // asked: nobody is invited, but the time is kept
  const told = google.told.length, asked = (await call('POST', '/meetings', { ...wish, start: slot.start })).body.meeting
  assert.deepEqual([asked.waiting, asked.weekly.weeks.length, asked.weekly.skip, google.told.length], [true, slot.count, slot.skip, told])
  assert.match(google.mails.at(-1).body, /every \w+day, \d\d:\d\d to \d\d:\d\d, from .* to .*, not on /)
  assert.ok((await times()).taken.includes(slot.start))
  assert.ok(!(await call('GET', path)).body.times.some((w) => local(w.start, ZONE)[1] === noon && (w.start - slot.start) % (7 * 864e5) === 0))
  assert.match((await call('POST', '/meetings', { ...wish, start: all.at(-1).start })).body.message, /already is a weekly time/)
  const single = (await call('POST', '/meetings', { ...wish, weekly: false, start: (await times()).free[0] })).body.meeting
  assert.equal(single.waiting, false, 'a single meeting is still possible')
  await call('DELETE', `/meetings/${single.id}`)

  // accepted, from any of its weeks
  const weeks = async () => (await call('GET', `/meetings/${asked.id}`)).body.meeting.weekly.weeks
  const yes = await call('POST', `/schedule/entries/${(await weeks())[2].id}/accept`, {}, owner)
  assert.deepEqual([yes.status, yes.body.entry.id, yes.body.entry.kind, yes.body.entry.meet], [200, asked.id, 'meeting', 'https://meet.google.com/abc-defg-hij'])
  assert.deepEqual(google.told.at(-1).to, ['dipa@example.com', 'e@example.com'])

  // one week less, by the team and by the owner
  let now = await weeks()
  assert.equal((await call('DELETE', `/meetings/${now[1].id}`)).body.cancelled, true)
  assert.equal((await call('DELETE', `/schedule/entries/${now[3].id}`, { say: 'I am ill.' }, owner)).body.mailed, true)
  assert.deepEqual((await weeks()).map((w) => w.start), now.filter((_, i) => i !== 1 && i !== 3).map((w) => w.start))
  assert.ok((await times()).free.includes(now[1].start), 'and that time is free again')

  // one week moved, then all of them
  now = await weeks()
  const [day] = local(now[1].start, ZONE), entry = { kind: 'meeting', title: 'Project supervision', how: 'online', place: '', guests: ['dipa@example.com', 'e@example.com'], note: '' }
  const one = await call('PUT', `/schedule/entries/${now[1].id}`, { ...entry, date: nextDate(day), from: '08:00', to: '08:30' }, owner)
  assert.equal(one.body.entry.start, moment(nextDate(day), '08:00', ZONE))
  assert.equal((await weeks()).length, now.length)
  const [next] = local(now[0].start, ZONE), moved = await call('PUT', `/schedule/entries/${asked.id}`, { ...entry, date: nextDate(next), from: '07:00', to: '07:30' }, owner)
  assert.equal(moved.status, 200)
  assert.equal(local(moved.body.entry.start, ZONE)[1], '07:00')

  // the end: before it has begun it is gone, afterwards the weeks before stay
  const event = google.events.get(asked.id), back = 21 * 864e5, past = (t) => ({ ...t, dateTime: new Date(Date.parse(t.dateTime) - back).toISOString() })
  google.events.set(asked.id, { ...event, start: past(event.start), end: past(event.end) })
  await call('PUT', '/schedule', { ...settings, semester: inDays(90) }, owner) // the server forgets the calendar
  const before = (await call('GET', `/schedule?from=${Date.now() - 40 * 864e5}&to=${Date.now()}`, undefined, owner)).body.entries.filter((e) => e.of === asked.id).length
  assert.ok(before >= 1)
  assert.equal((await call('DELETE', `/schedule/entries/${asked.id}`, { every: true, say: 'Well done.' }, owner)).body.mailed, true)
  assert.match(google.mails.at(-1).body, /^Well done\.\n\nThe weekly meeting is cancelled from today on/)
  const left = (await call('GET', `/schedule?from=${Date.now() - 40 * 864e5}&to=${Date.now() + 50 * 864e5}`, undefined, owner)).body.entries.filter((e) => e.of === asked.id && !e.id.endsWith('x') && !google.events.has(e.id))
  assert.equal(left.length, before)
  // moved after it has begun: a new entry from now on, and the weeks before stay
  const again = await call('PUT', `/schedule/entries/${asked.id}`, { ...entry, date: inDays(4), from: '06:00', to: '06:30' }, owner), fresh = again.body.entry
  assert.notEqual(fresh.id, asked.id)
  assert.deepEqual([fresh.data.email, fresh.start, fresh.meet], ['dipa@example.com', moment(inDays(4), '06:00', ZONE), 'https://meet.google.com/abc-defg-hij'])
  assert.equal((await call('DELETE', `/meetings/${fresh.id}`)).body.cancelled, true, 'the team ends it')
  assert.equal(google.events.get(fresh.id).status, 'cancelled')
  for (const id of google.events.keys()) if (id.startsWith(`${asked.id}_`)) await call('DELETE', `/schedule/entries/${id}`, {}, owner)
  await call('PUT', '/schedule', settings, owner)
})

test('a kind that is not listed has its own link, and some kinds wait for a yes', async () => {
  const types = USUAL.types.map((t) => (t.id === 'career-advice' ? { ...t, listed: false } : t.id === 'something-else' ? { ...t, how: 'person' } : t))
  await call('PUT', '/schedule', { ...USUAL, on: true, week: always, gap: 0, most: 4, types }, owner)
  assert.ok(!(await call('GET', '/times')).body.types.some((t) => t.id === 'career-advice'))
  assert.deepEqual((await call('GET', '/times?for=career-advice')).body.types.map((t) => t.id), ['career-advice'])
  const { free } = await times('person 30'), start = free[9]
  const asked = await call('POST', '/meetings', { ...guest, type: 'something-else', how: 'person', email: 'd@example.com', start })
  assert.deepEqual([asked.body.meeting.waiting, asked.body.meeting.place], [true, USUAL.place])
  assert.ok((await times('person 30')).taken.includes(start), 'the time is held until the answer')
  assert.equal((await call('POST', '/meetings', { ...guest, type: 'something-else', how: 'online', start: free[12] })).status, 400)
})

test('a device stays signed in, gets notifications, and can be signed out from elsewhere', async () => {
  const phone = await startPhone()
  try {
    const { session } = (await call('POST', '/session', { name: 'Phone' }, owner)).body, me = { headers: { Authorization: `Bearer ${session}` } }
    assert.equal((await call('POST', '/session', { name: 'Another' }, me)).status, 401, 'only the password opens new ones')
    assert.equal((await call('PUT', '/push', phone.address, owner)).status, 409, 'the password alone is not a device')
    assert.equal((await call('PUT', '/push', { ...phone.address, endpoint: 'file:///etc/passwd' }, me)).status, 400)
    assert.equal((await call('PUT', '/push', phone.address, me)).status, 200)
    assert.equal((await call('POST', '/push/test', {}, me)).body.sent, 1)
    const { sessions, key } = (await call('GET', '/sessions', undefined, me)).body
    assert.deepEqual([sessions[0].name, sessions[0].here, sessions[0].rings], ['Phone', true, true])
    assert.deepEqual([phone.got[0].title, phone.got[0].signed, phone.got[0].key, phone.got[0].claims.sub], ['It works', true, key, SITE])
    const { free } = await times(), { body: { meeting } } = await call('POST', '/meetings', { ...guest, email: 'e@example.com', name: 'Émile', start: free[20] })
    await until(() => phone.got.some((g) => g.title === 'New meeting: Émile'))
    // somebody declines in Google, which the server finds when it looks next: right after any change
    await new Promise((r) => setTimeout(r, 4500))
    google.events.get(meeting.id).attendees[0].responseStatus = 'declined'
    // and a meeting begins in ten minutes, so its reminder is due
    const soon = local(Date.now() + 10 * 60e3, ZONE), end = local(Date.now() + 40 * 60e3, ZONE)
    const today = soon[0] === end[0] && (await call('POST', '/schedule/entries', { kind: 'meeting', title: 'Stand-up', how: 'online', date: soon[0], from: soon[1], to: end[1], guests: [] }, owner)).status === 201
    if (!today) await call('PUT', '/schedule', { ...(await call('GET', '/schedule', undefined, owner)).body.settings }, owner)
    await until(() => phone.got.some((g) => g.title === 'Declined: Émile'))
    if (today) { const r = await until(() => phone.got.find((g) => g.title === `At ${soon[1]}: Stand-up`)); assert.equal(r.link, 'https://meet.google.com/abc-defg-hij') }
    phone.leave()
    await call('POST', '/push/test', {}, me)
    assert.equal((await call('GET', '/sessions', undefined, owner)).body.sessions[0].rings, false, 'an address that is gone is forgotten')
    assert.equal((await call('DELETE', `/sessions/${sessions[0].id}`, undefined, owner)).status, 200)
    assert.equal((await call('GET', '/report', undefined, me)).status, 401)
  } finally { phone.stop() }
})

test('one address cannot fill the calendar', async () => {
  const { free } = await times(), all = []
  for (let i = 0; i < 7; i++) all.push((await call('POST', '/meetings', { ...guest, email: `a${i}@example.com`, start: free[30 + 3 * i] })).status)
  assert.ok(all.includes(429), all.join())
})

test('a message arrives by mail with its subject', async () => {
  const sent = await call('POST', '/message', { name: 'Asha', email: 'asha@example.com', subject: 'Your corpus', message: 'I would like to use your corpus.', token: guest.token })
  assert.deepEqual(sent.body, { kept: true, mailed: true })
  assert.deepEqual([google.mails.at(-1).subject, google.mails.at(-1).replyTo], ['Portfolio: Your corpus', 'asha@example.com'])
})

test('the script refuses a wrong key', async () => {
  const r = await fetch(google.url, { method: 'POST', body: JSON.stringify({ key: 'x'.repeat(40), action: 'look' }) })
  assert.deepEqual(await r.json(), { error: 'key' })
})

test('an edit becomes one commit with its picture, and can be taken back', async () => {
  const { content, version } = (await call('GET', '/content', undefined, owner)).body
  assert.deepEqual(content, JSON.parse(TEXT))
  content.about.title = 'About me नमस्ते'
  const picture = { path: 'public/img/projects/new-thing-640.webp', data: Buffer.from('RIFF\x10\0\0\0WEBPVP8 rest of it').toString('base64') }
  const first = github.main, done = await call('PUT', '/content', { content, version, files: [picture], note: 'Greet in Nepali' }, owner)
  assert.equal(done.status, 200)
  assert.equal(github.main, done.body.commit)
  assert.equal(JSON.parse(github.files()['src/data/content.json']).about.title, 'About me नमस्ते')
  assert.equal(github.files()[picture.path], picture.data)
  assert.equal(github.log.length, 2)
  assert.deepEqual((await call('GET', '/content/history', undefined, owner)).body.history.map((h) => h.message), ['Greet in Nepali', 'First'])
  assert.equal((await call('GET', `/content?at=${first}`, undefined, owner)).body.content.about.title, JSON.parse(TEXT).about.title)
  assert.equal((await call('PUT', '/content', { content, version }, owner)).status, 409, 'made from an old version')
  const states = []
  for (const run of [null, { status: 'in_progress' }, { status: 'completed', conclusion: 'success' }, { status: 'completed', conclusion: 'failure' }]) { github.run = run; states.push((await call('GET', `/content/progress/${done.body.commit}`, undefined, owner)).body.state) }
  assert.deepEqual(states, ['waiting', 'running', 'live', 'failed'])
})

test('harmful text and files are refused, and nothing is committed', async () => {
  const { content, version } = (await call('GET', '/content', undefined, owner)).body, main = github.main
  const put = (c, files) => call('PUT', '/content', { content: c, version, files }, owner), data = Buffer.from('RIFF\x10\0\0\0WEBPVP8 ').toString('base64')
  const bad = structuredClone(content); bad.project.items[0].links[0].href = 'javascript:alert(1)'
  assert.match((await put(bad)).body.message, /^Projects, With a picture, LegalNLP corpus, .*not an address/)
  for (const path of ['.github/workflows/deploy-pages.yml', 'public/img/projects/../../../index-640.webp', 'src/App.jsx']) assert.equal((await put(content, [{ path, data }])).status, 400, path)
  assert.equal((await put(content, [{ path: 'public/img/projects/a-640.jpg', data }])).status, 400, 'a wrong format')
  assert.equal((await put(content, [{ path: 'public/Sushan_Adhikari_CV.pdf', data }])).status, 400, 'not a PDF')
  assert.equal((await put(content)).body.message, 'Nothing has changed.')
  assert.equal(github.main, main)
})
