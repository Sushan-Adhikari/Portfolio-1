// Starts the real server on this computer (Cloudflare's own runtime) and uses it the way the site does.
// Turnstile is asked for real, with the test keys that Cloudflare publishes for this, so it needs the internet.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'

const SITE = 'https://www.sushanadhikari.com.np', PASSWORD = 'only for this test', PASSES = '1x0000000000000000000000000000000AA', FAILS = '2x0000000000000000000000000000000AA'
const AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Safari/605.1.15'
const servers = []
async function start(port, secret) {
  const folder = mkdtempSync(join(tmpdir(), 'portfolio-')), vars = [`PANEL_PASSWORD:${PASSWORD}`, ...(secret ? [`TURNSTILE_SECRET:${secret}`] : [])]
  const child = spawn('npx', ['wrangler', 'dev', '--port', String(port), '--ip', '127.0.0.1', '--inspector-port', '0', '--persist-to', folder, ...vars.flatMap((v) => ['--var', v])], { cwd: new URL('..', import.meta.url), env: { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' }, detached: true })
  let log = ''; for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { log += d })
  servers.push({ child, folder })
  const base = `http://127.0.0.1:${port}`
  for (let i = 0; i < 160; i++) { try { if ((await fetch(base)).ok) return base } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 250)) }
  throw new Error(`the server did not start\n${log}`)
}
let good, strict, unset
before(async () => { [good, strict, unset] = await Promise.all([start(8794, PASSES), start(8795, FAILS), start(8796)]) })
after(async () => { for (const { child, folder } of servers) { await new Promise((done) => { child.on('exit', done); process.kill(-child.pid, 'SIGINT') }); rmSync(folder, { recursive: true, force: true }) } })

const call = async (base, method, path, body, headers = {}) => {
  const r = await fetch(base + path, { method, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body), headers: { Origin: SITE, 'User-Agent': AGENT, ...headers } })
  return { status: r.status, headers: r.headers, body: await r.json() }
}
const panel = { Authorization: `Bearer ${PASSWORD}` }, letter = { name: 'Asha', email: 'asha@example.com', subject: 'Your paper', message: 'I would like to talk about your paper.', token: 'XXXX.DUMMY.TOKEN.XXXX' }

test('a visit with clicks shows up in the panel', async () => {
  const id = crypto.randomUUID()
  assert.equal((await call(good, 'POST', '/seen', { id, referrer: 'https://www.linkedin.com/' })).body.result, 'counted')
  await call(good, 'POST', '/seen', { id, seconds: 30, events: [{ kind: 'project', name: 'Cosmira / Live demo' }, { kind: 'section', name: 'Research' }] })
  const { status, headers, body } = await call(good, 'GET', '/report?days=7&offset=345', undefined, panel)
  assert.equal(status, 200)
  assert.equal(headers.get('Access-Control-Allow-Origin'), SITE)
  assert.deepEqual([body.opens, body.people, body.seconds, body.days.length], [1, 1, 30, 7])
  assert.deepEqual(body.sources, [{ name: 'LinkedIn', opens: 1 }])
  assert.deepEqual(body.clicks, [{ kind: 'project', name: 'Cosmira / Live demo', times: 1, opens: 1 }])
  assert.equal(body.recent[0].browser, 'Safari')
})

test('other sites and requests without a page are refused', async () => {
  assert.equal((await call(good, 'POST', '/seen', { id: crypto.randomUUID() }, { Origin: 'https://example.com' })).status, 403)
  assert.equal((await fetch(`${good}/seen`, { method: 'POST', body: '{}' })).status, 403)
  assert.equal((await call(good, 'POST', '/seen', 'not json')).status, 400)
  assert.equal((await call(good, 'POST', '/seen', 'x'.repeat(9000))).status, 400)
  assert.equal((await call(good, 'GET', '/other')).status, 404)
})

test('a message passes the check, is kept, and can be removed', async () => {
  assert.deepEqual((await call(good, 'POST', '/message', letter)).body, { kept: true, mailed: false })
  assert.equal((await call(good, 'POST', '/message', { ...letter, message: 'short' })).status, 400)
  assert.equal((await call(good, 'POST', '/message', { ...letter, token: '' })).status, 403)
  const { messages } = (await call(good, 'GET', '/report', undefined, panel)).body
  assert.deepEqual(messages.map((m) => [m.name, m.subject]), [['Asha', 'Your paper']])
  assert.equal((await call(good, 'DELETE', `/messages/${messages[0].id}`, undefined)).status, 401)
  assert.equal((await call(good, 'DELETE', `/messages/${messages[0].id}`, undefined, panel)).status, 200)
  assert.equal((await call(good, 'GET', '/report', undefined, panel)).body.messages.length, 0)
})

test('a failed check keeps nothing, and without a secret nothing is accepted', async () => {
  const refused = await call(strict, 'POST', '/message', letter)
  assert.deepEqual([refused.status, refused.body.again], [403, true])
  assert.equal((await call(strict, 'GET', '/report', undefined, panel)).body.messages.length, 0)
  assert.equal((await call(unset, 'POST', '/message', letter)).status, 503)
})

test('the panel needs the password, and ten wrong ones close it for a while', async () => {
  assert.equal((await call(unset, 'GET', '/report')).status, 401)
  assert.equal((await call(unset, 'GET', '/report', undefined, panel)).status, 200)
  const wrong = []; for (let i = 0; i < 11; i++) wrong.push((await call(unset, 'GET', '/report', undefined, { Authorization: `Bearer guess ${i}` })).status)
  assert.deepEqual([wrong[0], wrong.at(-1)], [401, 429])
  assert.equal((await call(unset, 'GET', '/report', undefined, panel)).status, 429)
})
