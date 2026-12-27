// The small server behind the portfolio: it counts visits, takes messages, books meetings, and answers the panel.
import { DurableObject } from 'cloudflare:workers'
import { Counter, Limits, readMessage, sha } from './counter.js'
import { history, progress, publish, readContent } from './github.js'
import { connected, google, newId } from './google.js'
import { freeStarts, readRequest, readSettings, starts, USUAL } from './slots.js'

const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
const who = (request) => ({ address: request.headers.get('CF-Connecting-IP') ?? '', agent: request.headers.get('User-Agent') ?? '' })
const DAY = 24 * 3600e3, QUARTER = 15 * 60e3

export default {
  async fetch(request, env) {
    const url = new URL(request.url), origin = request.headers.get('Origin'), origins = env.ORIGINS.split(' ')
    if (origin && !origins.includes(origin)) return json({ message: 'This page may not use this server.' }, 403)
    const cors = origin ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {}
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE', 'Access-Control-Max-Age': '86400' } })
    const reply = await answer(request, url, env, origin).catch((e) => { if (e.shown) return json({ message: e.message }, e.status); console.error(e); return json({ message: 'The server had a problem.' }, 500) })
    for (const [k, v] of Object.entries(cors)) reply.headers.set(k, v)
    return reply
  },
}

async function answer(request, url, env, origin) {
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
    return json({ kept: true, mailed: await mail(message, env) })
  }

  if (path === 'GET /times' || url.pathname.startsWith('/meeting')) return meetings(request, url, path, env, book, origin, read)

  if (/^\/(report|messages|content|schedule)(\/|$)/.test(url.pathname)) {
    if (!env.PANEL_PASSWORD) return json({ message: 'No password is set on the server yet.' }, 503)
    const given = request.headers.get('Authorization')?.replace(/^Bearer /, '') ?? ''
    // comparing two hashes takes equally long wherever the passwords differ
    const right = (await sha(given)) === (await sha(env.PANEL_PASSWORD))
    if (!(await book.mayEnter(who(request).address, right))) return json({ message: 'Too many wrong passwords. Try again in 15 minutes.' }, 429)
    if (!right) return json({ message: 'That password is not right.' }, 401)
    return panel(request, url, path, env, book, read)
  }
  return json({ message: 'Nothing is here.' }, 404)
}

/** Everything behind the password. */
async function panel(request, url, path, env, book, read) {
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

  if (path === 'GET /schedule') {
    const settings = (await book.setting('meetings')) ?? USUAL
    if (!connected(env)) return json({ settings, connected: false, meetings: [] })
    const now = Date.now(), found = await google(env, 'list', { from: now - DAY, to: now + 90 * DAY })
    return json({ settings, connected: true, meetings: found.meetings ?? [], problem: found.error ? 'Google Calendar does not answer. Please try again in a minute.' : '' })
  }
  if (path === 'PUT /schedule') {
    const settings = readSettings(await read(20_000))
    if (typeof settings === 'string') return json({ message: settings }, 400)
    if (settings.on && !connected(env)) return json({ message: 'Connect Google Calendar first.' }, 400)
    await book.set('meetings', settings)
    return json({ settings })
  }
  const id = path.match(/^DELETE \/schedule\/([a-v0-9]{26,60})$/)?.[1]
  if (id) return cancel(env, book, id, 'owner')
  return json({ message: 'Nothing is here.' }, 404)
}

async function cancel(env, book, id, by) {
  const answer = await google(env, 'cancel', { id, by })
  await book.forget()
  if (answer.cancelled) return json({ cancelled: true })
  if (answer.error === 'gone') return json({ message: 'This meeting does not exist any more.' }, 404)
  if (answer.error === 'past') return json({ message: 'This meeting has already started.' }, 409)
  return json({ message: 'The calendar does not answer. Please try again in a minute.' }, 502)
}

/** What visitors can do: see free times, book one, and look at or cancel their own meeting. */
async function meetings(request, url, path, env, book, origin, read) {
  const settings = await book.setting('meetings'), on = Boolean(settings?.on && connected(env))
  if (path === 'GET /meetings') return json({ on }) // the contact section asks this
  const away = () => json({ on: false, message: 'Meetings cannot be booked at the moment.' }, path === 'GET /times' ? 200 : 503)

  if (path === 'GET /times') {
    if (!on) return away()
    const calendar = await book.calendar()
    if (calendar.error) return json({ message: 'The calendar does not answer. Please try again in a minute.' }, 502)
    const now = Date.now()
    return json({ on, zone: settings.zone, note: settings.note, times: settings.lengths.map((length) => { const { free, taken } = starts(settings, calendar, length, now); return { length, starts: free, taken } }) })
  }

  if (path === 'POST /meetings') {
    if (!origin) return json({ message: 'Only the site itself can use this.' }, 403)
    if (!on) return away()
    const body = await read(8000), wish = readRequest(body, settings)
    if (typeof wish === 'string') return json({ message: wish }, 400)
    if (!env.TURNSTILE_SECRET) return json({ message: 'Booking is not set up yet.' }, 503)
    const taken = () => json({ message: 'Somebody was faster, or the time is no longer free. Please choose another one.', taken: true }, 409)
    const calendar = await book.calendar()
    if (calendar.error) return json({ message: 'The calendar does not answer. Please try again in a minute.' }, 502)
    if (!freeStarts(settings, calendar, wish.length, Date.now()).includes(wish.start)) return taken()
    const { address } = who(request)
    if (!(await human(String(body.token ?? ''), address, env))) return json({ message: 'The check that you are a person did not work. Please try again.', again: true }, 403)
    if (!(await book.mayBook(address))) return json({ message: 'That is a lot of bookings for one day. Please write a message instead.' }, 429)
    const id = newId(), site = env.ORIGINS.split(' ')[0]
    const made = await google(env, 'book', { id, start: wish.start, end: wish.start + wish.length * 60_000, gap: settings.gap, name: wish.name, email: wish.email, topic: wish.topic, zone: wish.zone, owner: env.OWNER, page: `${site}/meet/?m=${id}` })
    await book.forget()
    if (made.error === 'taken') return taken()
    if (made.error === 'many') return json({ message: 'There are already two meetings with this email address. Please cancel one of them first.' }, 409)
    if (made.error) return json({ message: 'The calendar did not answer, so it is not certain that this worked. Please look for an invitation in your mail before you try again.' }, 502)
    return json({ meeting: forGuest(made.meeting) }, 201)
  }

  const [, method, id] = path.match(/^(GET|DELETE) \/meetings\/([a-v0-9]{26,60})$/) ?? []
  if (!id) return json({ message: 'Nothing is here.' }, 404)
  if (!connected(env) || !(await book.mayLook(who(request).address))) return json({ message: 'Please try again in a few minutes.' }, 429)
  if (method === 'DELETE') return cancel(env, book, id, 'guest')
  const found = await google(env, 'one', { id })
  if (found.error === 'gone') return json({ message: 'This meeting does not exist any more.' }, 404)
  return found.error ? json({ message: 'The calendar does not answer. Please try again in a minute.' }, 502) : json({ meeting: forGuest(found.meeting) })
}
const forGuest = ({ id, start, end, name, email, topic, meet }) => ({ id, start, end, name, email, topic, meet })

const spot = ({ cf = {} }) => ({ country: cf.country, region: cf.region, city: cf.city, latitude: cf.latitude, longitude: cf.longitude })

/** Asks Cloudflare whether the token belongs to a solved check from this site. */
async function human(token, address, env) {
  if (!token || token.length > 2048) return false
  const reply = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ secret: env.TURNSTILE_SECRET, response: token, remoteip: address }) })
  const r = await reply.json().catch(() => ({}))
  if (!r.success) return false
  if (env.TURNSTILE_SECRET.startsWith('1x0000')) return true // the published test key has no real host name
  return r.action === 'contact' && env.ORIGINS.split(' ').some((o) => new URL(o).hostname === r.hostname)
}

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
    ctx.blockConcurrencyWhile(async () => { if (!(await ctx.storage.getAlarm())) await ctx.storage.setAlarm(Date.now() + DAY) })
  }
  seen(body, from) { return this.counter.seen(body, from) }
  mayWrite(address) { return this.counter.mayWrite(address) }
  keep(message, address, cf) { return this.counter.keep(message, address, cf) }
  remove(id) { this.counter.remove(id) }
  report(days, offset) { return this.counter.report(days, offset) }
  setting(name) { return this.counter.setting(name) }
  set(name, value) { this.counter.set(name, value); this.busy = null }
  mayBook(address) { return this.counter.mayBook(address) }
  mayLook(address) { return this.looks.allow(address, 30, QUARTER, Date.now()) }
  forget() { this.busy = null }
  /** Busy times of the next weeks, at most two minutes old. Visitors who come together share one question to Google. */
  async calendar() {
    const now = Date.now()
    if (!this.busy || this.busy.until < now) {
      const asked = { until: now + 2 * 60e3 }
      asked.answer = google(this.env, 'busy', { from: now - DAY, to: now + 62 * DAY }).then((a) => { if (a.error && this.busy === asked) this.busy = null; return a })
      this.busy = asked
    }
    return this.busy.answer
  }
  /** Counts wrong passwords. After ten from one address, even the right one has to wait. */
  mayEnter(address, right) {
    const now = Date.now(), c = this.wrong.counts.get(address)
    if (right) return !(c && c.until > now && c.n >= 10)
    return this.wrong.allow(address, 10, QUARTER, now) && this.wrong.allow('everyone', 200, QUARTER, now)
  }
  async alarm() { this.counter.tidy(); await this.ctx.storage.setAlarm(Date.now() + DAY) }
}
