// What visitors can do: see free times, book or ask for one, and look at or cancel their own meeting.
import { company, ended, fromWish, letter, whenever } from './events.js'
import { connected, google, newId } from './google.js'
import { DAY, human, json, quiet, site, who } from './http.js'
import { freeStarts, moment, nextDate, offers, readRequest, starts, upgrade, weeklyStarts, weeklyUntil } from './slots.js'

const away = (status) => json({ on: false, message: 'Meetings cannot be booked at the moment.' }, status)

export async function meetings(request, url, path, env, book, origin, read, later) {
  const settings = upgrade(await book.setting('meetings')), on = Boolean(settings.on && connected(env))
  if (path === 'GET /meetings') return json({ on }) // the contact section asks this

  if (path === 'GET /times') {
    if (!on) return away(200)
    const only = url.searchParams.get('for') ?? '', ways = ['online', 'person'].filter((h) => offers(settings, h))
    // a kind that is not listed can be booked with its own link
    const semester = weeklyUntil(settings, Date.now())
    const types = settings.types.filter((t) => t.id === only || (t.listed && !settings.types.some((x) => x.id === only)))
      .map(({ id, name, about, question, lengths, how, way, weekly }) => ({ id, name, about, question, lengths, way, weekly: Boolean(weekly && semester), how: way === 'propose' ? ['online', 'person'].filter((h) => how === 'both' || how === h) : ways.filter((h) => how === 'both' || how === h) }))
      .filter((t) => t.how.length)
    if (!types.length) return away(200)
    const calendar = await book.calendar()
    if (calendar.error) return quiet()
    const now = Date.now(), times = {}
    for (const t of types) if (t.way !== 'propose') for (const how of t.how) for (const length of t.lengths) times[`${how} ${length}`] ??= starts(settings, calendar, { length, how }, now)
    return json({ on, zone: settings.zone, night: settings.night, note: settings.note, place: ways.includes('person') ? settings.place : '', semester, types, times })
  }

  if (path === 'GET /weekly') { // times that are free nearly every week, only looked up when somebody asks for them
    const now = Date.now(), until = weeklyUntil(settings, now), how = url.searchParams.get('how'), length = Number(url.searchParams.get('length'))
    if (!on || !until || !['online', 'person'].includes(how) || !settings.types.some((t) => t.weekly && t.lengths.includes(length) && (t.how === 'both' || t.how === how))) return json({ message: 'This cannot be booked every week.' }, 400)
    const calendar = await book.calendar(lastMoment(until, settings))
    return calendar.error ? quiet() : json({ until, times: weeklyStarts(settings, calendar, { length, how }, now) })
  }

  if (path === 'POST /meetings') {
    if (!origin) return json({ message: 'Only the site itself can use this.' }, 403)
    if (!on) return away(503)
    const body = await read(12_000), now = Date.now(), wish = readRequest(body, settings, now)
    if (typeof wish === 'string') return json({ message: wish }, 400)
    if (!env.TURNSTILE_SECRET) return json({ message: 'Booking is not set up yet.' }, 503)
    const taken = () => json({ message: 'Somebody was faster, or the time is no longer free. Please choose another one.', taken: true }, 409)
    const calendar = await book.calendar(wish.weekly ? lastMoment(weeklyUntil(settings, now), settings) : 0)
    if (calendar.error) return quiet()
    const weeks = wish.weekly ? weeklyStarts(settings, calendar, wish, now).find((w) => w.start === wish.start) : null
    if (wish.weekly ? !weeks : wish.way !== 'propose' && !freeStarts(settings, calendar, wish, now).includes(wish.start)) return taken()
    // a weekly time counts once, however many weeks it has
    const theirs = calendar.entries.filter((e) => e.email === wish.email.toLowerCase() && e.start > now)
    if (wish.weekly && theirs.some((e) => e.of)) return json({ message: 'There already is a weekly time with this email address. Please cancel it first, or write a message.' }, 409)
    if (new Set(theirs.map((e) => e.of || e.id)).size >= 3) return json({ message: 'There are already three meetings with this email address. Please cancel one of them first.' }, 409)
    const { address } = who(request)
    if (!(await human(String(body.token ?? ''), address, env))) return json({ message: 'The check that you are a person did not work. Please try again.', again: true }, 403)
    if (!(await book.mayBook(address))) return json({ message: 'That is a lot of bookings for one day. Please write a message instead.' }, 429)
    const id = newId(), end = wish.start + wish.length * 60_000, gap = settings.gap * 60_000, kind = settings.types.find((t) => t.id === wish.type)
    const made = fromWish(wish, kind, { id, site: site(env), owner: env.OWNER, zone: settings.zone, weeks })
    const done = await google(env, 'save', { id, ...made, free: wish.way === 'propose' ? null : [wish.start - gap, end + gap], mails: [letter(made.data.kind, made.data, wish.start, end, { zone: settings.zone, site: site(env), place: wish.place })] })
    await book.changed()
    if (done.error === 'taken') return taken()
    if (done.error) return json({ message: 'The calendar did not answer, so it is not certain that this worked. Please look for an invitation in your mail before you try again.' }, 502)
    later(book.ring({ title: made.data.kind === 'request' ? `${wish.name} asks: ${kind.name}` : `New meeting: ${wish.name}`, body: `${whenever(made.data, wish.start, end, settings.zone)}\n${wish.detail || kind.name}`, part: 'meetings', tag: id }))
    return json({ meeting: await guestView(done.entry, book) }, 201)
  }

  const [, method, id] = path.match(/^(GET|DELETE) \/meetings\/([a-v0-9]{26,60}(?:_[0-9TZ]{8,20})?)$/) ?? []
  if (!id) return json({ message: 'Nothing is here.' }, 404)
  if (!connected(env) || !(await book.mayLook(who(request).address))) return json({ message: 'Please try again in a few minutes.' }, 429)
  const gone = () => json({ message: 'This meeting does not exist any more.' }, 404)
  if (method === 'GET') {
    const found = await google(env, 'one', { id })
    if (found.error) return found.error === 'gone' ? gone() : quiet()
    return ['meeting', 'request'].includes(found.entry.kind) ? json({ meeting: await guestView(found.entry, book) }) : gone()
  }
  const every = !id.includes('_') && (await google(env, 'one', { id })).entry
  const answer = every?.data?.weekly && ['meeting', 'request'].includes(every.kind) ? await endWeeks(env, every, settings) : await google(env, 'remove', { id, guest: true, tell: true })
  if (answer.error === 'gone') return gone()
  if (answer.error === 'past') return json({ message: 'This meeting has already started.' }, 409)
  if (answer.error) return quiet()
  const { entry } = answer, name = entry.data.name || entry.title
  await book.changed()
  const data = { ...entry.data, weekly: entry.of ? '' : entry.data.weekly, name, typeName: entry.data.typeName || entry.title }
  later(google(env, 'mail', letter('cancelled', data, entry.start, entry.end, { zone: settings.zone, site: site(env), place: entry.place })))
  later(book.ring({ title: `Cancelled: ${name}`, body: whenever(data, entry.start, entry.end, settings.zone), part: 'meetings', tag: id }))
  return json({ cancelled: true })
}

const lastMoment = (date, { zone }) => moment(nextDate(date), '00:00', zone)

/** Takes a weekly entry out of the calendar. When it has already begun, it only ends, so that the owner still sees the weeks before. */
export async function endWeeks(env, entry, { zone }, now = Date.now(), say = '') {
  if (entry.start > now || entry.kind === 'request') return google(env, 'remove', { id: entry.id, tell: true })
  const to = entry.guests.map((g) => g.email), text = `The weekly meeting is cancelled from today on: ${whenever(entry.data, entry.start, entry.end, zone)}.`
  const r = await google(env, 'save', { id: entry.id, change: true, ...ended(entry, zone, now), tell: true, mails: to.length ? [{ to, subject: `Cancelled: ${entry.title}`, body: [say, text].filter(Boolean).join('\n\n') + `\n\n${env.OWNER}`, name: env.OWNER }] : [] })
  return r.error ? r : { removed: true, entry, told: to.length > 0, mailed: r.mailed }
}

/** With a weekly time, also the weeks that are still to come, as they are in the calendar now. */
async function guestView(entry, book) {
  const m = forGuest(entry)
  if (!entry.data.weekly || entry.of) return m
  const { entries = [] } = await book.calendar(Number(entry.data.last) + DAY)
  const weeks = entries.filter((e) => e.of === entry.id && e.end > Date.now()).map(({ id, start, end }) => ({ id, start, end })).sort((a, b) => a.start - b.start)
  return { ...m, weekly: { first: Number(entry.data.first), last: Number(entry.data.last), skip: entry.data.skip.split(' ').filter(Boolean).map(Number), weeks } }
}

// whoever has the link of a meeting was invited, and sees the others in Google's invitation as well
const forGuest = ({ id, kind, start, end, title, place, meet, data, guests }) => ({ id, waiting: kind === 'request', start, end, title: data.typeName || title, how: data.how, place, meet, detail: data.detail ?? '', name: data.name ?? '', email: data.email ?? '', others: kind === 'request' ? company(data) : guests.filter((g) => g.email.toLowerCase() !== (data.email ?? '').toLowerCase()).map(({ name, email }) => ({ name, email })) })
