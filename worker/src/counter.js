// What is counted and how. It only needs something with `exec(sql, ...values).toArray()`, so the tests run without Cloudflare.

const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR
const KEEP_DAYS = 400
const BOTS = /bot\b|bot[/;_-]|crawl|spider|slurp|preview|headless|lighthouse|pagespeed|externalhit|embedly|curl|wget|python|axios|node-fetch|go-http|java\/|monitor|scan|phantom|selenium/i

export const text = (value, longest) => {
  let out = ''
  for (const c of String(value ?? '')) out += c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127 ? ' ' : c
  return out.replace(/\s+/g, ' ').trim().slice(0, longest)
}
export async function sha(value) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

export function reader(agent = '') {
  const has = (r) => r.test(agent)
  const system = has(/iphone|ipad|ipod/i) ? 'iOS' : has(/android/i) ? 'Android' : has(/windows/i) ? 'Windows' : has(/cros/i) ? 'ChromeOS' : has(/mac os/i) ? 'macOS' : has(/linux/i) ? 'Linux' : 'Other'
  const browser = has(/edg/i) ? 'Edge' : has(/opr\/|opera/i) ? 'Opera' : has(/samsungbrowser/i) ? 'Samsung Internet' : has(/firefox|fxios/i) ? 'Firefox' : has(/chrome|crios/i) ? 'Chrome' : has(/safari|applewebkit/i) ? 'Safari' : 'Other'
  const device = has(/ipad|tablet/i) || (has(/android/i) && !has(/mobile/i)) ? 'Tablet' : has(/mobile|iphone|ipod/i) ? 'Phone' : 'Computer'
  return { system, browser, device }
}

const SITES = [
  [/(^|\.)linkedin\.|^lnkd\.in$|linkedin\.android/, 'LinkedIn'], [/(^|\.)facebook\.com$|facebook\.katana|facebook\.orca|^m\.me$/, 'Facebook'],
  [/(^|\.)instagram\.com$/, 'Instagram'], [/^t\.co$|(^|\.)x\.com$|(^|\.)twitter\.com$/, 'X'], [/(^|\.)github\.(com|io)$/, 'GitHub'],
  [/^scholar\.google\./, 'Google Scholar'], [/^mail\.google\.|google\.android\.gm/, 'Gmail'], [/(^|\.)google\.[a-z.]+$|googlequicksearchbox/, 'Google'], [/(^|\.)bing\.com$/, 'Bing'], [/(^|\.)duckduckgo\.com$/, 'DuckDuckGo'],
  [/(^|\.)chatgpt\.com$|^chat\.openai\.com$/, 'ChatGPT'], [/(^|\.)claude\.ai$/, 'Claude'], [/(^|\.)perplexity\.ai$/, 'Perplexity'], [/(^|\.)reddit\.com$/, 'Reddit'], [/(^|\.)medium\.com$/, 'Medium'],
]
/** Where somebody came from. `?from=cv` in the address wins over the page before this one. */
export function source({ tag, referrer, agent = '', own = [] }) {
  const named = text(tag, 40).toLowerCase().replace(/[^a-z0-9 ._-]/g, '')
  if (named) return `Link: ${named}`
  let host = ''
  try { host = new URL(referrer).hostname.replace(/^www\./, '') } catch { /* none, or not an address */ }
  if (host && !own.includes(host)) return SITES.find(([r]) => r.test(host))?.[1] ?? host
  if (/LinkedInApp/i.test(agent)) return 'LinkedIn'
  if (/FBAN|FBAV/i.test(agent)) return 'Facebook'
  if (/Instagram/i.test(agent)) return 'Instagram'
  return 'Directly'
}

/** Cloudflare derives the place from the network address. It is right about the country, and often only near the city. */
export function place(cf = {}) {
  const number = (v) => (v === undefined || v === null || v === '' || !Number.isFinite(Number(v)) ? null : Math.round(Number(v) * 10) / 10)
  const country = /^[A-Z]{2}$/.test(cf.country ?? '') && cf.country !== 'XX' ? cf.country : ''
  return { country, region: text(cf.region, 60), city: text(cf.city, 60), lat: number(cf.latitude), lon: number(cf.longitude) }
}

export class Limits {
  counts = new Map()
  /** False once `key` was used more than `most` times in the running period. */
  allow(key, most, period, now) {
    if (this.counts.size > 5000) for (const [k, v] of this.counts) if (v.until <= now) this.counts.delete(k)
    const c = this.counts.get(key)
    if (!c || c.until <= now) { this.counts.set(key, { n: 1, until: now + period }); return true }
    return ++c.n <= most
  }
}

export class Counter {
  limits = new Limits()

  constructor(sql, now = Date.now) {
    this.sql = sql
    this.now = now
    for (const statement of [
      `CREATE TABLE IF NOT EXISTS visits (id TEXT PRIMARY KEY, at INTEGER NOT NULL, person TEXT NOT NULL, country TEXT, region TEXT, city TEXT, lat REAL, lon REAL,
        source TEXT, device TEXT, browser TEXT, system TEXT, seconds INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID`,
      'CREATE INDEX IF NOT EXISTS visits_at ON visits (at)',
      'CREATE TABLE IF NOT EXISTS events (visit TEXT NOT NULL, kind TEXT NOT NULL, name TEXT NOT NULL, at INTEGER NOT NULL, times INTEGER NOT NULL, PRIMARY KEY (visit, kind, name)) WITHOUT ROWID',
      'CREATE TABLE IF NOT EXISTS messages (id TEXT PRIMARY KEY, at INTEGER NOT NULL, person TEXT, name TEXT, email TEXT, subject TEXT, body TEXT, place TEXT)',
      'CREATE TABLE IF NOT EXISTS salt (day INTEGER PRIMARY KEY, value TEXT NOT NULL)',
      'CREATE TABLE IF NOT EXISTS settings (name TEXT PRIMARY KEY, value TEXT NOT NULL)',
      'CREATE TABLE IF NOT EXISTS booked (at INTEGER NOT NULL, person TEXT NOT NULL)', // only to limit how often somebody can book
      'CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, name TEXT NOT NULL, at INTEGER NOT NULL, used INTEGER NOT NULL, door TEXT NOT NULL)',
      'CREATE TABLE IF NOT EXISTS pushes (endpoint TEXT PRIMARY KEY, session TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL)',
    ]) sql.exec(statement)
  }
  all(query, ...values) { return this.sql.exec(query, ...values).toArray() }

  /** The same person gets the same code for one day. The salt is thrown away after that, so the address cannot be found again. */
  async person(address, agent) {
    const day = Math.floor(this.now() / DAY)
    let salt = this.all('SELECT value FROM salt WHERE day = ?', day)[0]?.value
    if (!salt) {
      salt = crypto.randomUUID() + crypto.randomUUID()
      this.sql.exec('DELETE FROM salt')
      this.sql.exec('INSERT INTO salt VALUES (?, ?)', day, salt)
    }
    return (await sha(`${salt} ${address} ${agent}`)).slice(0, 20)
  }

  /** One message from an open page. The first one makes the visit, whichever arrives first. Returns what happened. */
  async seen(body, { address, agent, cf, own }) {
    if (!agent || BOTS.test(agent)) return 'bot'
    const id = String(body?.id ?? '')
    if (!/^[\w-]{16,40}$/.test(id)) return 'unreadable'
    const now = this.now(), person = await this.person(address, agent)
    if (!this.limits.allow(`seen ${person}`, 400, HOUR, now) || !this.limits.allow('seen', 20_000, DAY, now)) return 'too many'
    if (!this.all('SELECT 1 FROM visits WHERE id = ?', id).length) {
      if (!this.limits.allow(`open ${person}`, 40, HOUR, now)) return 'too many'
      const p = place(cf), r = reader(agent)
      this.sql.exec('INSERT INTO visits (id, at, person, country, region, city, lat, lon, source, device, browser, system) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        id, now, person, p.country, p.region, p.city, p.lat, p.lon, source({ tag: body.tag, referrer: body.referrer, agent, own }), r.device, r.browser, r.system)
    }
    const seconds = Math.min(Math.round(Number(body.seconds) || 0), 3 * 3600)
    if (seconds > 0) this.sql.exec('UPDATE visits SET seconds = MAX(seconds, ?) WHERE id = ?', seconds, id)
    for (const [i, e] of (Array.isArray(body.events) ? body.events.slice(0, 30) : []).entries()) {
      const kind = ['project', 'link', 'section'].includes(e?.kind) ? e.kind : null, name = text(e?.name, 120)
      if (!kind || !name) continue
      // a section counts once for each visit, a click every time
      this.sql.exec(`INSERT INTO events VALUES (?, ?, ?, ?, 1) ON CONFLICT DO ${kind === 'section' ? 'NOTHING' : 'UPDATE SET times = times + 1'}`, id, kind, name, now + i) // keeps their order
    }
    return 'counted'
  }

  // ---- messages ----

  async mayWrite(address) {
    const now = this.now(), person = await this.person(address, 'message')
    const [mine] = this.all('SELECT COUNT(*) AS day, COALESCE(SUM(at > ?), 0) AS recent FROM messages WHERE person = ? AND at > ?', now - 10 * MINUTE, person, now - DAY)
    const [all] = this.all('SELECT COUNT(*) AS n FROM messages WHERE at > ?', now - DAY)
    return mine.recent < 3 && mine.day < 8 && all.n < 100
  }
  async keep(message, address, cf) {
    const p = place(cf), id = crypto.randomUUID()
    this.sql.exec('INSERT INTO messages VALUES (?, ?, ?, ?, ?, ?, ?, ?)', id, this.now(), await this.person(address, 'message'), message.name, message.email, message.subject, message.body, [p.city, p.country].filter(Boolean).join(', '))
    return id
  }
  remove(id) { this.sql.exec('DELETE FROM messages WHERE id = ?', id) }

  // ---- meetings ----

  setting(name) { const [r] = this.all('SELECT value FROM settings WHERE name = ?', name); return r ? JSON.parse(r.value) : null }
  set(name, value) { this.sql.exec('INSERT INTO settings VALUES (?, ?) ON CONFLICT DO UPDATE SET value = excluded.value', name, JSON.stringify(value)) }

  /** Eight attempts a day for one address, because a whole campus can share one, and thirty for everybody. Counts this one. */
  async mayBook(address) {
    const now = this.now(), person = await this.person(address, 'booking')
    this.sql.exec('DELETE FROM booked WHERE at < ?', now - DAY)
    const [n] = this.all('SELECT COUNT(*) AS everyone, COALESCE(SUM(person = ?), 0) AS mine FROM booked', person)
    if (n.mine >= 8 || n.everyone >= 30) return false
    this.sql.exec('INSERT INTO booked VALUES (?, ?)', now, person)
    return true
  }

  // ---- the owner's devices ----
  // A device keeps a random word instead of the password. Only its hash is stored, together with a hash of the
  // password it was made with, so a new password signs every device out.

  async startSession(name, door) {
    const word = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join(''), now = this.now()
    this.sql.exec('INSERT INTO sessions VALUES (?, ?, ?, ?, ?)', await sha(word), text(name, 40) || 'Browser', now, now, door)
    return word
  }
  /** The session with this hash, or null. Sessions that were not used for half a year are over. */
  session(id, door) {
    const now = this.now(), [s] = this.all('SELECT id, used FROM sessions WHERE id = ? AND door = ? AND used > ?', id, door, now - 180 * DAY)
    if (s && s.used < now - HOUR) this.sql.exec('UPDATE sessions SET used = ? WHERE id = ?', now, id)
    return s?.id ?? null
  }
  sessions(door) { return this.all('SELECT s.id, s.name, s.at, s.used, EXISTS (SELECT 1 FROM pushes p WHERE p.session = s.id) AS rings FROM sessions s WHERE door = ? ORDER BY used DESC', door).map((s) => ({ ...s, rings: Boolean(s.rings) })) }
  endSession(id) { this.sql.exec('DELETE FROM pushes WHERE session = ?', id); this.sql.exec('DELETE FROM sessions WHERE id = ?', id) }

  addPush(session, { endpoint, p256dh, auth }) { this.sql.exec('DELETE FROM pushes WHERE session = ?', session); this.sql.exec('INSERT OR REPLACE INTO pushes VALUES (?, ?, ?, ?)', endpoint, session, p256dh, auth) }
  removePush(endpoint) { this.sql.exec('DELETE FROM pushes WHERE endpoint = ?', endpoint) }
  pushes(session = '') { return this.all("SELECT * FROM pushes WHERE ? = '' OR session = ?", session, session) }

  // ---- the panel ----

  /** Everything the panel shows for the last `days` days, in the time zone `offset` minutes east of Greenwich. */
  report(days, offset) {
    const shift = offset * MINUTE, now = this.now(), today = Math.floor((now + shift) / DAY)
    const since = (today - days + 1) * DAY - shift, before = since - days * DAY
    const group = (column) => this.all(`SELECT ${column} AS name, COUNT(*) AS opens FROM visits WHERE at >= ? GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 40`, since)
    const perDay = new Map(this.all('SELECT CAST((at + ?) / ? AS INTEGER) AS day, COUNT(*) AS opens, COUNT(DISTINCT person) AS people FROM visits WHERE at >= ? GROUP BY 1', shift, DAY, since).map((r) => [r.day, r]))
    const daily = Array.from({ length: days }, (_, i) => { const d = today - days + 1 + i, r = perDay.get(d); return { day: new Date(d * DAY).toISOString().slice(0, 10), opens: r?.opens ?? 0, people: r?.people ?? 0 } })
    const stayed = this.all('SELECT seconds FROM visits WHERE at >= ? AND seconds > 0 ORDER BY seconds', since).map((r) => r.seconds)
    const recent = this.all('SELECT id, at, country, region, city, source, device, browser, system, seconds FROM visits WHERE at >= ? ORDER BY at DESC LIMIT 60', since)
    const did = new Map(recent.map((v) => [v.id, []]))
    if (recent.length) for (const e of this.all(`SELECT visit, kind, name, times FROM events WHERE visit IN (${recent.map(() => '?').join(',')}) ORDER BY at`, ...recent.map((v) => v.id))) did.get(e.visit).push({ kind: e.kind, name: e.name, times: e.times })
    return {
      days: daily,
      opens: daily.reduce((n, d) => n + d.opens, 0),
      people: daily.reduce((n, d) => n + d.people, 0),
      before: this.all('SELECT COUNT(*) AS n FROM visits WHERE at >= ? AND at < ?', before, since)[0].n,
      first: this.all('SELECT MIN(at) AS at FROM visits')[0].at,
      seconds: stayed.length ? stayed[Math.floor((stayed.length - 1) / 2)] : 0,
      places: this.all(`SELECT country, region, city, AVG(lat) AS lat, AVG(lon) AS lon, COUNT(*) AS opens, MAX(at) AS last FROM visits WHERE at >= ? GROUP BY country, region, city ORDER BY opens DESC, last DESC LIMIT 300`, since),
      clicks: this.all(`SELECT e.kind, e.name, SUM(e.times) AS times, COUNT(*) AS opens FROM events e JOIN visits v ON v.id = e.visit WHERE v.at >= ? AND e.kind != 'section' GROUP BY 1, 2 ORDER BY 4 DESC, 3 DESC LIMIT 200`, since),
      sections: this.all(`SELECT e.name, COUNT(*) AS opens FROM events e JOIN visits v ON v.id = e.visit WHERE v.at >= ? AND e.kind = 'section' GROUP BY 1 ORDER BY 2 DESC LIMIT 40`, since),
      sources: group('source'), devices: group('device'), browsers: group('browser'), systems: group('system'),
      recent: recent.map(({ id, ...v }) => ({ ...v, did: did.get(id) })),
      messages: this.all('SELECT id, at, name, email, subject, body, place FROM messages ORDER BY at DESC LIMIT 100'),
    }
  }

  tidy() {
    const old = this.now() - KEEP_DAYS * DAY
    this.sql.exec('DELETE FROM events WHERE visit IN (SELECT id FROM visits WHERE at < ?)', old)
    this.sql.exec('DELETE FROM visits WHERE at < ?', old)
    this.sql.exec('DELETE FROM pushes WHERE session IN (SELECT id FROM sessions WHERE used < ?)', this.now() - 180 * DAY)
    this.sql.exec('DELETE FROM sessions WHERE used < ?', this.now() - 180 * DAY)
    this.sql.exec('DELETE FROM salt WHERE day < ?', Math.floor(this.now() / DAY))
  }
}

/** Returns the message, or a sentence that says what is wrong with it. */
export function readMessage(b) {
  const body = String(b?.message ?? '').replace(/\r\n/g, '\n').replaceAll('\u0000', '').trim().slice(0, 1200)
  const m = { name: text(b?.name, 80), email: text(b?.email, 120), subject: text(b?.subject, 140), body }
  if (m.name.length < 2 || m.subject.length < 3 || body.length < 20) return 'Please write a name, a subject and a message of at least 20 characters.'
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(m.email)) return 'Please enter a valid email address.'
  if ((body.match(/https?:\/\/|www\./gi) ?? []).length > 3) return 'Please use at most three links.'
  return m
}
