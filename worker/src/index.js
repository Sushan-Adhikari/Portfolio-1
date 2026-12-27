// The small server behind the portfolio: it counts visits, takes messages from the contact form, and answers the panel.
import { DurableObject } from 'cloudflare:workers'
import { Counter, Limits, readMessage, sha } from './counter.js'

const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
const who = (request) => ({ address: request.headers.get('CF-Connecting-IP') ?? '', agent: request.headers.get('User-Agent') ?? '' })
const DAY = 24 * 3600e3, QUARTER = 15 * 60e3

export default {
  async fetch(request, env) {
    const url = new URL(request.url), origin = request.headers.get('Origin'), origins = env.ORIGINS.split(' ')
    if (origin && !origins.includes(origin)) return json({ message: 'This page may not use this server.' }, 403)
    const cors = origin ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {}
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET, POST, DELETE', 'Access-Control-Max-Age': '86400' } })
    const reply = await answer(request, url, env, origin).catch((e) => { console.error(e); return json({ message: 'The server had a problem.' }, 500) })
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

  if (url.pathname === '/report' || url.pathname.startsWith('/messages/')) {
    if (!env.PANEL_PASSWORD) return json({ message: 'No password is set on the server yet.' }, 503)
    const given = request.headers.get('Authorization')?.replace(/^Bearer /, '') ?? ''
    // comparing two hashes takes equally long wherever the passwords differ
    const right = (await sha(given)) === (await sha(env.PANEL_PASSWORD))
    if (!(await book.mayEnter(who(request).address, right))) return json({ message: 'Too many wrong passwords. Try again in 15 minutes.' }, 429)
    if (!right) return json({ message: 'That password is not right.' }, 401)
    if (path === 'GET /report') {
      const within = (name, low, high, usual) => Math.min(high, Math.max(low, Math.round(Number(url.searchParams.get(name) ?? usual)) || usual))
      return json(await book.report(within('days', 1, 366, 30), within('offset', -720, 840, 0)))
    }
    if (request.method === 'DELETE' && url.pathname.startsWith('/messages/')) { await book.remove(url.pathname.slice(10)); return json({ removed: true }) }
  }
  return json({ message: 'Nothing is here.' }, 404)
}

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

/** Sends the mail with the private key. Without one the page sends it, as before. */
async function mail(m, env) {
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
    ctx.blockConcurrencyWhile(async () => { if (!(await ctx.storage.getAlarm())) await ctx.storage.setAlarm(Date.now() + DAY) })
  }
  seen(body, from) { return this.counter.seen(body, from) }
  mayWrite(address) { return this.counter.mayWrite(address) }
  keep(message, address, cf) { return this.counter.keep(message, address, cf) }
  remove(id) { this.counter.remove(id) }
  report(days, offset) { return this.counter.report(days, offset) }
  /** Counts wrong passwords. After ten from one address, even the right one has to wait. */
  mayEnter(address, right) {
    const now = Date.now(), c = this.wrong.counts.get(address)
    if (right) return !(c && c.until > now && c.n >= 10)
    return this.wrong.allow(address, 10, QUARTER, now) && this.wrong.allow('everyone', 200, QUARTER, now)
  }
  async alarm() { this.counter.tidy(); await this.ctx.storage.setAlarm(Date.now() + DAY) }
}
