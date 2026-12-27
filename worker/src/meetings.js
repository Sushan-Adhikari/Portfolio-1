// What visitors can do: see free times, book or ask for one, and look at or cancel their own meeting.
import { company, fromWish, letter, when } from './events.js'
import { connected, google, newId } from './google.js'
import { human, json, quiet, site, who } from './http.js'
import { freeStarts, offers, readRequest, starts, upgrade } from './slots.js'

const away = (status) => json({ on: false, message: 'Meetings cannot be booked at the moment.' }, status)

export async function meetings(request, url, path, env, book, origin, read, later) {
  const settings = upgrade(await book.setting('meetings')), on = Boolean(settings.on && connected(env))
  if (path === 'GET /meetings') return json({ on }) // the contact section asks this

  if (path === 'GET /times') {
    if (!on) return away(200)
    const only = url.searchParams.get('for') ?? '', ways = ['online', 'person'].filter((h) => offers(settings, h))
    // a kind that is not listed can be booked with its own link
    const types = settings.types.filter((t) => t.id === only || (t.listed && !settings.types.some((x) => x.id === only)))
      .map(({ id, name, about, question, lengths, how, way }) => ({ id, name, about, question, lengths, way, how: way === 'propose' ? ['online', 'person'].filter((h) => how === 'both' || how === h) : ways.filter((h) => how === 'both' || how === h) }))
      .filter((t) => t.how.length)
    if (!types.length) return away(200)
    const calendar = await book.calendar()
    if (calendar.error) return quiet()
    const now = Date.now(), times = {}
    for (const t of types) if (t.way !== 'propose') for (const how of t.how) for (const length of t.lengths) times[`${how} ${length}`] ??= starts(settings, calendar, { length, how }, now)
    return json({ on, zone: settings.zone, night: settings.night, note: settings.note, place: ways.includes('person') ? settings.place : '', types, times })
  }

  if (path === 'POST /meetings') {
    if (!origin) return json({ message: 'Only the site itself can use this.' }, 403)
    if (!on) return away(503)
    const body = await read(12_000), now = Date.now(), wish = readRequest(body, settings, now)
    if (typeof wish === 'string') return json({ message: wish }, 400)
    if (!env.TURNSTILE_SECRET) return json({ message: 'Booking is not set up yet.' }, 503)
    const taken = () => json({ message: 'Somebody was faster, or the time is no longer free. Please choose another one.', taken: true }, 409)
    if (wish.way !== 'propose') {
      const calendar = await book.calendar()
      if (calendar.error) return quiet()
      if (!freeStarts(settings, calendar, wish, now).includes(wish.start)) return taken()
    }
    const { address } = who(request)
    if (!(await human(String(body.token ?? ''), address, env))) return json({ message: 'The check that you are a person did not work. Please try again.', again: true }, 403)
    if (!(await book.mayBook(address))) return json({ message: 'That is a lot of bookings for one day. Please write a message instead.' }, 429)
    const id = newId(), end = wish.start + wish.length * 60_000, gap = settings.gap * 60_000, kind = settings.types.find((t) => t.id === wish.type)
    const made = fromWish(wish, kind, { id, site: site(env), owner: env.OWNER, zone: settings.zone })
    const done = await google(env, 'save', { id, ...made, free: wish.way === 'propose' ? null : [wish.start - gap, end + gap], most: { email: wish.email, count: 3 }, mails: [letter(made.data.kind, made.data, wish.start, end, { zone: settings.zone, site: site(env), place: wish.place })] })
    await book.changed()
    if (done.error === 'taken') return taken()
    if (done.error === 'many') return json({ message: 'There are already three meetings with this email address. Please cancel one of them first.' }, 409)
    if (done.error) return json({ message: 'The calendar did not answer, so it is not certain that this worked. Please look for an invitation in your mail before you try again.' }, 502)
    later(book.ring({ title: made.data.kind === 'request' ? `${wish.name} asks: ${kind.name}` : `New meeting: ${wish.name}`, body: `${when(wish.start, end, settings.zone)}\n${wish.detail || kind.name}`, part: 'meetings', tag: id }))
    return json({ meeting: forGuest(done.entry) }, 201)
  }

  const [, method, id] = path.match(/^(GET|DELETE) \/meetings\/([a-v0-9]{26,60})$/) ?? []
  if (!id) return json({ message: 'Nothing is here.' }, 404)
  if (!connected(env) || !(await book.mayLook(who(request).address))) return json({ message: 'Please try again in a few minutes.' }, 429)
  const gone = () => json({ message: 'This meeting does not exist any more.' }, 404)
  if (method === 'GET') {
    const found = await google(env, 'one', { id })
    if (found.error) return found.error === 'gone' ? gone() : quiet()
    return ['meeting', 'request'].includes(found.entry.kind) ? json({ meeting: forGuest(found.entry) }) : gone()
  }
  const answer = await google(env, 'remove', { id, guest: true, tell: true })
  if (answer.error === 'gone') return gone()
  if (answer.error === 'past') return json({ message: 'This meeting has already started.' }, 409)
  if (answer.error) return quiet()
  const { entry } = answer, name = entry.data.name || entry.title
  await book.changed()
  const data = { ...entry.data, name, typeName: entry.data.typeName || entry.title }
  later(google(env, 'mail', letter('cancelled', data, entry.start, entry.end, { zone: settings.zone, site: site(env), place: entry.place })))
  later(book.ring({ title: `Cancelled: ${name}`, body: when(entry.start, entry.end, settings.zone), part: 'meetings', tag: id }))
  return json({ cancelled: true })
}

// whoever has the link of a meeting was invited, and sees the others in Google's invitation as well
const forGuest = ({ id, kind, start, end, title, place, meet, data, guests }) => ({ id, waiting: kind === 'request', start, end, title: data.typeName || title, how: data.how, place, meet, detail: data.detail ?? '', name: data.name ?? '', email: data.email ?? '', others: kind === 'request' ? company(data) : guests.filter((g) => g.email.toLowerCase() !== (data.email ?? '').toLowerCase()).map(({ name, email }) => ({ name, email })) })
