// The small server behind the portfolio: it counts visits, takes messages, answers questions, books meetings, and serves the panel.
import { DurableObject } from 'cloudflare:workers'
import { ask, mayAsk } from './ask.js'
import { Counter, Limits, readMessage, sha } from './counter.js'
import { history, progress, publish, readContent } from './github.js'
import { connected, google } from './google.js'
import { DAY, human, json, site, who } from './http.js'
import { meetings } from './meetings.js'
import { newKeys, push, readPush } from './push.js'
import { schedule } from './schedule.js'
import { upgrade } from './slots.js'
import { declined, once, remember, reminders } from './watch.js'
import { when } from './events.js'

const QUARTER = 15 * 60e3

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url), origin = request.headers.get('Origin'), origins = env.ORIGINS.split(' ')
    if (origin && !origins.includes(origin)) return json({ message: 'This page may not use this server.' }, 403)
    const cors = origin ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {}
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE', 'Access-Control-Max-Age': '86400' } })
    const reply = await answer(request, url, env, origin, (work) => ctx.waitUntil(work)).catch((e) => { if (e.shown) return json({ message: e.message }, e.status); console.error(e); return json({ message: 'The server had a problem.' }, 500) })
    for (const [k, v] of Object.entries(cors)) reply.headers.set(k, v)
    return reply
  },
}

// `later` lets a visitor go on while a notification or a mail is still being sent
async function answer(request, url, env, origin, later) {
  const book = env.BOOK.get(env.BOOK.idFromName('book')), path = `${request.method} ${url.pathname}`
  const read = async (longest) => { const t = await request.text(); if (t.length > longest) return null; try { return JSON.parse(t) } catch { return null } }

  if (path === 'GET /') return json({ message: 'The server behind www.sushanadhikari.com.np.' })

  if (path === 'POST /seen') {
    if (!origin) return json({ message: 'Only the site itself can use this.' }, 403)
    const body = await read(8000)
    if (!body) return json({ message: 'That could not be read.' }, 400)
    const own = env.ORIGINS.split(' ').map((o) => new URL(o).hostname.replace(/^www\./, ''))
    return json({ result: await book.seen(body, { ...who(request), cf: spot(request), own }) }, 202)
  }

  if (path === 'POST /message') {
    if (!origin) return json({ message: 'Only the site itself can use this.' }, 403)
    const body = await read(12_000), message = readMessage(body)
    if (typeof message === 'string') return json({ message }, 400)
    if (!env.TURNSTILE_SECRET) return json({ message: 'Messages are not set up yet.' }, 503)
    const { address } = who(request)
    if (!(await book.mayWrite(address))) return json({ message: 'That is a lot of messages. Please try again later, or write an email.' }, 429)
    if (!(await human(String(body.token ?? ''), address, env))) return json({ message: 'The check that you are a person did not work. Please try again.', again: true }, 403)
    await book.keep(message, address, spot(request))
    later(book.ring({ title: `Message from ${message.name}`, body: message.subject, part: 'visits', tag: 'message' }))
    return json({ kept: true, mailed: await mail(message, env) })
  }

  if (path === 'POST /ask') {
    if (!origin) return json({ message: 'Only the site itself can use this.' }, 403)
    return ask(request, env, book, read, who(request).address)
  }

  if (path === 'GET /times' || path === 'GET /weekly' || url.pathname.startsWith('/meeting')) return meetings(request, url, path, env, book, origin, read, later)

  if (/^\/(report|messages|content|schedule|session|sessions|push)(\/|$)/.test(url.pathname)) {
    if (!env.PANEL_PASSWORD) return json({ message: 'No password is set on the server yet.' }, 503)
    const given = await sha(request.headers.get('Authorization')?.replace(/^Bearer /, '') ?? ''), door = await sha(env.PANEL_PASSWORD)
    // comparing two hashes takes equally long wherever the passwords differ
    const { address } = who(request), session = await book.session(given, door), right = Boolean(session) || given === door
    if (!(await book.mayEnter(address, right))) return json({ message: 'Too many wrong passwords. Try again in 15 minutes.' }, 429)
    if (!right) return json({ message: 'That password is not right.' }, 401)
    if (path === 'POST /session') {
      if (given !== door) return json({ message: 'That password is not right.' }, 401)
      return json({ session: await book.startSession((await read(500))?.name, door) }, 201)
    }
    return panel(request, url, path, env, book, read, session, door)
  }
  return json({ message: 'Nothing is here.' }, 404)
}

/** Everything behind the password. */
async function panel(request, url, path, env, book, read, session, door) {
  if (path === 'GET /sessions') return json({ sessions: (await book.sessions(door)).map((s) => ({ ...s, here: s.id === session })), key: await book.pushKey() })
  const other = path.match(/^DELETE \/sessions\/([0-9a-f]{64})$/)?.[1]
  if (path === 'DELETE /session' || other) { await book.endSession(other ?? session ?? ''); return json({ ended: true }) }
  if (url.pathname.startsWith('/push')) {
    if (!session) return json({ message: 'Please sign in again on this device.' }, 409)
    if (path === 'PUT /push') { const to = readPush(await read(4000), env.PUSH_PLAIN === 'yes'); if (!to) return json({ message: 'This browser gave no address for notifications.' }, 400); await book.addPush(session, to); return json({ on: true }) }
    if (path === 'DELETE /push') { await book.endPush(session); return json({ on: false }) }
    if (path === 'POST /push/test') return json({ sent: await book.ring({ title: 'It works', body: 'Meetings, requests and messages show up like this.', part: 'phone', tag: 'test' }, session) })
  }
  if (url.pathname.startsWith('/schedule')) return schedule(request, url, path, env, book, read)

  if (path === 'GET /report') {
    const within = (name, low, high, usual) => Math.min(high, Math.max(low, Math.round(Number(url.searchParams.get(name) ?? usual)) || usual))
    return json(await book.report(within('days', 1, 366, 30), within('offset', -720, 840, 0)))
  }
  if (request.method === 'DELETE' && url.pathname.startsWith('/messages/')) { await book.remove(url.pathname.slice(10)); return json({ removed: true }) }

  if (url.pathname.startsWith('/content')) {
    if (!env.GITHUB_TOKEN) return json({ message: 'Editing is not set up yet.', missing: true }, 503)
    if (path === 'GET /content') {
      const at = url.searchParams.get('at')
      if (at && !/^[0-9a-f]{40}$/.test(at)) return json({ message: 'That version is unknown.' }, 400)
      return json(await readContent(env, at))
    }
    if (path === 'GET /content/history') return json({ history: await history(env) })
    if (path === 'PUT /content') {
      const body = await read(14_000_000)
      if (!body) return json({ message: 'That could not be read.' }, 400)
      return json(await publish(env, body))
    }
    const commit = path.match(/^GET \/content\/progress\/([0-9a-f]{40})$/)?.[1]
    if (commit) return json(await progress(env, commit))
  }

  return json({ message: 'Nothing is here.' }, 404)
}

const spot = ({ cf = {} }) => ({ country: cf.country, region: cf.region, city: cf.city, latitude: cf.latitude, longitude: cf.longitude })

/** Sends the mail through Google, or with EmailJS and its private key. Without both the page sends it, as before. */
async function mail(m, env) {
  if (connected(env) && (await google(env, 'mail', { subject: `Portfolio: ${m.subject}`, body: `${m.body}\n\n${m.name}\n${m.email}\n\nAnswering this mail writes to ${m.name}.`, replyTo: m.email })).sent) return true
  if (!env.EMAILJS_PRIVATE_KEY) return false
  const [service_id, template_id, user_id] = env.EMAILJS.split(' ')
  const template_params = { name: m.name, from_name: m.name, email: m.email, email_id: m.email, reply_to: m.email, subject: m.subject, message: m.body }
  const reply = await fetch('https://api.emailjs.com/api/v1.0/email/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ service_id, template_id, user_id, accessToken: env.EMAILJS_PRIVATE_KEY, template_params }) }).catch(() => null)
  if (!reply?.ok) console.error('EmailJS answered', reply?.status)
  return !!reply?.ok
}

export class Book extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.counter = new Counter(ctx.storage.sql)
    this.wrong = new Limits()
    this.looks = new Limits()
    this.busy = null // { until, answer }, so that Google is not asked for every visitor
    ctx.blockConcurrencyWhile(async () => { if (!(await ctx.storage.getAlarm())) await ctx.storage.setAlarm(Date.now() + 60e3) })
  }
  seen(body, from) { return this.counter.seen(body, from) }
  mayWrite(address) { return this.counter.mayWrite(address) }
  keep(message, address, cf) { return this.counter.keep(message, address, cf) }
  remove(id) { this.counter.remove(id) }
  report(days, offset) { return this.counter.report(days, offset) }
  setting(name) { return this.counter.setting(name) }
  set(name, value) { this.counter.set(name, value); this.busy = null }
  mayBook(address) { return this.counter.mayBook(address) }
  mayAsk(address) { return mayAsk(this.looks, address, Date.now()) }
  mayLook(address) { return this.looks.allow(address, 30, QUARTER, Date.now()) }
  session(id, door) { return this.counter.session(id, door) }
  sessions(door) { return this.counter.sessions(door) }
  startSession(name, door) { return this.counter.startSession(name, door) }
  endSession(id) { this.counter.endSession(id) }
  async addPush(session, to) { this.counter.addPush(session, to); await this.changed() }
  endPush(session) { for (const p of this.counter.pushes(session)) this.counter.removePush(p.endpoint) }
  async keys() {
    let keys = this.counter.setting('push keys')
    if (!keys) { keys = await newKeys(); this.counter.set('push keys', keys) }
    return keys
  }
  async pushKey() { return (await this.keys()).open }
  /** Shows a notification on the owner's devices, or on one of them. Returns how many got it. */
  async ring(message, session) {
    const to = this.counter.pushes(session)
    if (!to.length) return 0
    const keys = await this.keys(), results = await Promise.all(to.map((p) => push(p, message, keys, site(this.env))))
    results.forEach((r, i) => { if (r === 'gone') this.counter.removePush(to[i].endpoint) })
    return results.filter((r) => r === 'sent').length
  }
  /** The calendar has changed: look at it again soon, for visitors and for reminders. */
  async changed() { this.busy = null; this.counter.set('look', 0); await this.ctx.storage.setAlarm(Date.now() + 3000) }
  /** Busy times of the next weeks, or up to `until`, at most two minutes old. Visitors who come together share one question to Google. */
  async calendar(until = 0) {
    const now = Date.now(), PART = 62 * DAY
    if (!this.busy || this.busy.until < now) this.busy = { until: now + 2 * 60e3, from: now, parts: [] }
    const asked = this.busy, parts = Math.min(5, Math.max(1, Math.ceil((until - asked.from) / PART)))
    for (let i = 0; i < parts; i++) asked.parts[i] ??= google(this.env, 'look', { from: asked.from + (i ? i * PART : -DAY), to: asked.from + (i + 1) * PART })
    const all = await Promise.all(asked.parts.slice(0, parts)), bad = all.find((a) => a.error)
    if (bad) { if (this.busy === asked) this.busy = null; return { error: bad.error } }
    // something that lies across two parts comes twice
    const entries = [...new Map(all.flatMap((a) => a.entries).filter((e) => e.kind === 'meeting' || e.kind === 'request').map((e) => [e.id, e])).values()]
    return {
      busy: all.flatMap((a) => a.busy), booked: entries.filter((e) => e.kind === 'meeting' || e.data.way !== 'propose').map((e) => e.start),
      entries: entries.map((e) => ({ id: e.id, of: e.of, start: e.start, end: e.end, email: (e.data.email ?? '').toLowerCase() })),
    }
  }
  /** Counts wrong passwords. After ten from one address, even the right one has to wait. */
  mayEnter(address, right) {
    const now = Date.now(), c = this.wrong.counts.get(address)
    if (right) return !(c && c.until > now && c.n >= 10)
    return this.wrong.allow(address, 10, QUARTER, now) && this.wrong.allow('everyone', 200, QUARTER, now)
  }
  /** Cleans up once a day. While a device wants notifications, it also looks at the calendar every quarter of an hour and reminds. */
  async alarm() {
    const c = this.counter, now = Date.now()
    if ((c.setting('tidied') ?? 0) < now - DAY) { c.tidy(); c.set('tidied', now) }
    let next = (c.setting('tidied') ?? now) + DAY
    if (c.pushes().length && connected(this.env)) {
      try { next = Math.min(next, await this.watch(now)) } catch (e) { console.error('Watching:', e.message); next = Math.min(next, now + QUARTER) }
    }
    await this.ctx.storage.setAlarm(Math.max(next, Date.now() + 1000))
  }
  async watch(now) {
    const c = this.counter, { zone, remind } = upgrade(c.setting('meetings')), title = (e) => e.data.name || e.title
    if ((c.setting('look') ?? 0) <= now) {
      const found = await google(this.env, 'look', { from: now, to: now + 62 * DAY })
      if (!found.error) {
        const before = c.setting('known') ?? []
        c.set('known', remember(found.entries))
        for (const e of once(declined(before, found.entries))) await this.ring({ title: `Declined: ${title(e)}`, body: when(e.start, e.end, zone), part: 'meetings', tag: e.id })
      }
      c.set('look', now + QUARTER)
    }
    const known = c.setting('known') ?? [], done = (c.setting('reminded') ?? []).filter((k) => Number(k.split('@')[1]) > now)
    for (const r of reminders(known, remind, done, now)) if (r.at <= now) {
      done.push(r.key); c.set('reminded', done)
      const { entry: e } = await google(this.env, 'one', { id: r.id }) // also shows whether it still exists
      if (e) await this.ring({ title: `At ${when(e.start, e.end, zone).split(', ')[1].split(' ')[0]}: ${title(e)}`, body: [e.data.detail || e.data.typeName, e.place || (e.meet && 'Google Meet')].filter(Boolean).join('\n'), part: 'meetings', tag: e.id, link: e.meet })
    }
    c.set('reminded', done)
    return Math.min(c.setting('look'), ...reminders(known, remind, done, now).map((r) => r.at))
  }
}
