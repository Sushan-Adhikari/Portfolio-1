// A stand-in for the server with invented visits, to look at the panel without waiting for real ones.
//   node worker/test/sample.mjs     then: VITE_SERVER=http://localhost:8787 npm run dev, and open /stats/ with any password
import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { Counter } from '../src/counter.js'

const db = new DatabaseSync(':memory:'), clock = { at: 0 }, DAY = 86_400_000
const sql = { exec: (q, ...v) => { const s = db.prepare(q), rows = /^\s*SELECT/i.test(q) ? s.all(...v).map((r) => ({ ...r })) : (s.run(...v), []); return { toArray: () => rows } } }
const counter = new Counter(sql, () => clock.at || Date.now())
let seed = 11
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647, pick = (list) => list[Math.floor(random() ** 1.8 * list.length)]
const PLACES = [['NP', 'Bagmati', 'Kathmandu', 27.7, 85.3], ['NP', 'Bagmati', 'Dhulikhel', 27.6, 85.5], ['IN', 'Kerala', 'Palakkad', 10.8, 76.7], ['US', 'California', 'San Jose', 37.3, -121.9], ['NP', 'Gandaki', 'Pokhara', 28.2, 84], ['DE', 'Berlin', 'Berlin', 52.5, 13.4], ['CH', 'Zurich', 'Zurich', 47.4, 8.5], ['US', 'Massachusetts', 'Boston', 42.4, -71.1], ['AU', 'New South Wales', 'Sydney', -33.9, 151.2], ['CA', 'Ontario', 'Toronto', 43.7, -79.4], ['GB', 'Scotland', 'Edinburgh', 55.9, -3.2], ['JP', 'Tokyo', 'Tokyo', 35.7, 139.7], ['BR', 'São Paulo', 'São Paulo', -23.5, -46.6]]
const AGENTS = ['Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/143.0 Safari/537.36', 'Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/143.0 Mobile Safari/537.36', 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) Version/19.0 Mobile Safari/604.1', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Version/19.0 Safari/605.1', 'Mozilla/5.0 (X11; Linux x86_64) Gecko Firefox/146.0']
const NAMES = ['Agni Netra: forest fire detection', 'SIL compiler', 'Cosmira', 'Liveness detection', 'YourInternetCompanion', 'Fourier', 'ClaimGuard: insurance fraud', 'Water ripples', 'Cause or coincidence?']
const LINKS = ['CV / Opened', 'Directional Asymmetry in Low-Resource Legal Machine Translation: A Nepali-English Case Study / Manuscript', 'Top of the page / GitHub', 'CV / Downloaded', 'Top of the page / LinkedIn', 'Contact / Email address'], SECTIONS = ['Top of the page', 'About', 'Research', 'Projects', 'Experience', 'Contact']
const start = Date.now()
for (let i = 0; i < 420; i++) {
  clock.at = start - random() * 75 * DAY
  const [country, region, city, latitude, longitude] = pick(PLACES), events = SECTIONS.slice(0, 1 + Math.floor(random() * 6)).map((name) => ({ kind: 'section', name }))
  while (random() < 0.45) events.push(random() < 0.7 ? { kind: 'project', name: `${pick(NAMES)} / ${pick(['Live demo', 'Code'])}` } : { kind: 'link', name: pick(LINKS) })
  await counter.seen({ id: crypto.randomUUID(), referrer: pick(['', 'https://www.linkedin.com/', 'https://github.com/', 'https://www.google.com/', 'https://scholar.google.com/']), tag: random() < 0.12 ? 'cv' : '', seconds: Math.round(8 + 260 * random() ** 3), events }, { address: `10.0.${i % 200}.1`, agent: pick(AGENTS), cf: { country, region, city, latitude, longitude }, own: [] })
}
clock.at = start - 3 * 3600e3
await counter.keep({ name: 'Sample Person', email: 'sample@example.com', subject: 'Your paper on legal translation', body: 'Hello Sushan,\nthis is an invented message, to see how one looks here.' }, '10.0.0.1', { country: 'CH', city: 'Zurich' })
clock.at = 0

createServer(async (request, response) => {
  const url = new URL(request.url, 'http://localhost'), send = (status, body) => { response.writeHead(status, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Allow-Methods': 'GET, POST, DELETE' }); response.end(JSON.stringify(body)) }
  if (request.method === 'OPTIONS') return send(200, {})
  if (url.pathname === '/report') return send(200, counter.report(Number(url.searchParams.get('days')), Number(url.searchParams.get('offset'))))
  if (request.method === 'DELETE') { counter.remove(url.pathname.split('/').pop()); return send(200, { removed: true }) }
  if (url.pathname === '/seen') { let t = ''; for await (const c of request) t += c; const result = await counter.seen(JSON.parse(t), { address: '10.9.9.9', agent: request.headers['user-agent'], cf: {}, own: [] }); return send(202, { result }) }
  return send(404, {})
}).listen(8787, () => console.log('Invented visits at http://localhost:8787'))
