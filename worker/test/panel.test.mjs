// Booking and editing, from the page to the calendar and to the commit. Google and GitHub are pretend ones, see google.mjs and github.mjs.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, test } from 'node:test'
import { USUAL } from '../src/slots.js'
import { startGitHub } from './github.mjs'
import { startGoogle } from './google.mjs'
import { start, stopAll } from './start.mjs'

const SITE = 'https://www.sushanadhikari.com.np', PASSWORD = 'only for this test', KEY = 'k'.repeat(40), REPO = 'someone/site', TOKEN = 'pretend'
const TEXT = readFileSync(new URL('../../test/content.sample.json', import.meta.url), 'utf8')
let google, github, base, bare
before(async () => {
  [google, github] = await Promise.all([startGoogle(KEY), startGitHub(TOKEN, REPO, TEXT)])
  ;[base, bare] = await Promise.all([
    start(8797, { PANEL_PASSWORD: PASSWORD, TURNSTILE_SECRET: '1x0000000000000000000000000000000AA', GOOGLE_SCRIPT_URL: google.url, GOOGLE_SCRIPT_KEY: KEY, GITHUB_TOKEN: TOKEN, GITHUB_REPO: REPO, GITHUB_API: github.url }),
    start(8798, { PANEL_PASSWORD: PASSWORD }),
  ])
})
after(async () => { google.stop(); github.stop(); await stopAll() })

const call = async (method, path, body, { panel = false, at = base, headers = {} } = {}) => {
  const r = await fetch(at + path, { method, body: body && JSON.stringify(body), headers: { Origin: SITE, 'User-Agent': 'test', ...(panel ? { Authorization: `Bearer ${PASSWORD}` } : {}), ...headers } })
  return { status: r.status, body: await r.json() }
}
const owner = { panel: true }, always = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, [['10:00', '18:00']]]))
const guest = { length: 30, name: 'Asha', email: 'asha@example.com', topic: 'Your paper on translation', zone: 'Europe/Berlin', token: 'XXXX.DUMMY.TOKEN.XXXX' }

test('nothing is offered before the owner turns it on, and everything of the owner needs the password', async () => {
  assert.deepEqual((await call('GET', '/meetings')).body, { on: false })
  assert.equal((await call('GET', '/times')).body.on, false)
  assert.equal((await call('POST', '/meetings', { ...guest, start: Date.now() })).status, 503)
  for (const [m, p] of [['GET', '/schedule'], ['PUT', '/schedule'], ['DELETE', `/schedule/${'a'.repeat(32)}`], ['GET', '/content'], ['PUT', '/content'], ['GET', '/content/history'], ['GET', '/report']]) assert.equal((await call(m, p, m === 'PUT' ? {} : undefined)).status, 401, `${m} ${p}`)
  assert.equal((await call('GET', '/schedule', undefined, { ...owner, at: bare })).body.connected, false)
  assert.equal((await call('PUT', '/schedule', { ...USUAL, on: true }, { ...owner, at: bare })).status, 400)
  assert.equal((await call('GET', '/content', undefined, { ...owner, at: bare })).body.missing, true)
})

test('a visitor books a free time, it is in the calendar, and the time is gone', async () => {
  assert.equal((await call('PUT', '/schedule', { ...USUAL, on: true, week: always, gap: 0, most: 2 }, owner)).status, 200)
  assert.deepEqual((await call('GET', '/meetings')).body, { on: true })
  const before = (await call('GET', '/times')).body.times[0].starts, [start, next] = before
  assert.equal((await call('POST', '/meetings', { ...guest, start: start + 60e3 })).status, 409, 'not one of the times')
  assert.equal((await call('POST', '/meetings', { ...guest, start, token: '' })).status, 403)
  const made = await call('POST', '/meetings', { ...guest, start })
  assert.equal(made.status, 201)
  assert.equal(made.body.meeting.meet, 'https://meet.google.com/abc-defg-hij')
  const event = google.events.get(made.body.meeting.id)
  assert.equal(event.summary, 'Sushan Adhikari and Asha')
  assert.match(event.description, /\/meet\/\?m=[a-v0-9]{32}$/)
  assert.deepEqual([google.mails.length, google.mails[0].replyTo], [1, 'asha@example.com'])
  const now = (await call('GET', '/times')).body.times[0].starts
  assert.ok(!now.includes(start) && now.includes(next))
  const open = await call('GET', '/times')
  assert.ok(open.body.times[0].taken.includes(start))
  assert.doesNotMatch(JSON.stringify(open.body), /Asha|translation|meet\.google/, 'visitors only learn that a time is taken')
  assert.equal((await call('POST', '/meetings', { ...guest, start })).status, 409)
  const { meetings } = (await call('GET', '/schedule', undefined, owner)).body
  assert.deepEqual(meetings.map((m) => [m.name, m.email, m.topic, m.zone]), [['Asha', 'asha@example.com', 'Your paper on translation', 'Europe/Berlin']])
})

test('something new in the calendar wins, even when the page still offered the time', async () => {
  const { starts } = (await call('GET', '/times')).body.times[0], start = starts.at(-1)
  google.other.push([start, start + 30 * 60e3])
  const late = await call('POST', '/meetings', { ...guest, start })
  assert.deepEqual([late.status, late.body.taken], [409, true])
  assert.ok(!(await call('GET', '/times')).body.times[0].starts.includes(start))
})

test('guests see and cancel only their own meeting, by its secret name', async () => {
  const id = [...google.events.keys()][0]
  assert.equal((await call('GET', `/meetings/${id}`)).body.meeting.name, 'Asha')
  assert.equal((await call('GET', `/meetings/${'a'.repeat(32)}`)).status, 404)
  assert.equal((await call('DELETE', `/meetings/${id}`)).body.cancelled, true)
  assert.match(google.mails.at(-1).subject, /^Cancelled: Asha/)
  assert.equal((await call('GET', `/meetings/${id}`)).status, 404)
  assert.equal((await call('GET', '/schedule', undefined, owner)).body.meetings.length, 0)
})

test('one person cannot fill the calendar', async () => {
  const { starts } = (await call('GET', '/times')).body.times[0], all = []
  for (const i of [20, 40, 60]) all.push((await call('POST', '/meetings', { ...guest, email: `a${i}@example.com`, start: starts[i] })).status)
  assert.ok(all.includes(429), all.join())
})

test('a message arrives by mail with its subject', async () => {
  const sent = await call('POST', '/message', { name: 'Asha', email: 'asha@example.com', subject: 'Your corpus', message: 'I would like to use your corpus.', token: guest.token })
  assert.deepEqual(sent.body, { kept: true, mailed: true })
  assert.deepEqual([google.mails.at(-1).subject, google.mails.at(-1).replyTo], ['Portfolio: Your corpus', 'asha@example.com'])
})

test('the script refuses a wrong key', async () => {
  const r = await fetch(google.url, { method: 'POST', body: JSON.stringify({ key: 'x'.repeat(40), action: 'list' }) })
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
