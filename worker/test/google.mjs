// A pretend Google account that runs the real google/Code.gs, and answers with a redirect as Google does.
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

export async function startGoogle(key, port = 0) {
  const events = new Map(), mails = [], results = [], other = [] // `other` has [from, to] of things that are not from the portfolio
  const time = (e, k) => Date.parse(e[k].dateTime)
  const MEET = 'https://meet.google.com/abc-defg-hij', told = [], gone = new Set()
  const answers = (list = []) => list.map((a) => ({ responseStatus: 'needsAction', ...a }))
  const tell = (what, e, options) => { if (options.sendUpdates === 'all' && e.attendees?.length) told.push({ what, title: e.summary, to: Array.from(e.attendees, (a) => a.email) }) }
  const check = (e) => {
    if (!(time(e, 'end') > time(e, 'start')) || (e.recurrence && !e.start.timeZone)) throw new Error('Bad time')
    for (const [k, v] of Object.entries(e.extendedProperties.private)) if (k.length > 44 || typeof v !== 'string' || v.length > 1024) throw new Error(`Bad property ${k}`)
  }
  /** Every event by itself, with weekly ones taken apart as Google does. */
  const single = () => [...events.values()].filter((e) => e.status !== 'cancelled').flatMap((e) => {
    if (!e.recurrence) return [e]
    const without = new Set(e.recurrence.slice(1).flatMap((r) => r.match(/^EXDATE:([\dTZ,]+)$/)[1].split(',')))
    const [, days, until] = e.recurrence[0].match(/^RRULE:FREQ=WEEKLY;BYDAY=([A-Z,]+);UNTIL=(\d{8}T\d{6}Z)$/), out = [], stamp = (t) => new Date(t).toISOString().replace(/[-:]|\.\d+/g, '')
    for (let t = time(e, 'start'); stamp(t) <= until; t += 24 * 3600e3) { // Nepal has no summer time
      const id = `${e.id}_${stamp(t)}`, day = new Intl.DateTimeFormat('en', { timeZone: e.start.timeZone, weekday: 'short' }).format(t).slice(0, 2).toUpperCase()
      if (days.split(',').includes(day) && !gone.has(id) && !without.has(stamp(t))) out.push({ ...e, recurrence: undefined, id, recurringEventId: e.id, start: { dateTime: new Date(t).toISOString() }, end: { dateTime: new Date(t + time(e, 'end') - time(e, 'start')).toISOString() } })
    }
    return out
  })
  const context = vm.createContext({
    console: { log() {}, error() {} },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (text) => ({ text, setMimeType() { return this } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    MailApp: { sendEmail: (m) => mails.push(m), getRemainingDailyQuota: () => 100 },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'owner@example.com' }) },
    CalendarApp: { getDefaultCalendar: () => ({ getTimeZone: () => 'Asia/Kathmandu' }) },
    Utilities: { formatDate: (d) => d.toISOString() },
    Calendar: {
      CalendarList: { list: () => ({ items: [{ id: 'primary', primary: true, accessRole: 'owner' }, { id: 'holidays', summary: 'Holidays in Nepal', accessRole: 'reader', selected: true }] }) },
      Freebusy: { query: ({ timeMin, timeMax }) => {
        const a = Date.parse(timeMin), b = Date.parse(timeMax), all = [...other, ...single().filter((e) => e.transparency !== 'transparent').map((e) => [time(e, 'start'), time(e, 'end')])]
        return { calendars: { primary: { busy: all.filter(([x, y]) => x < b && y > a).map(([x, y]) => ({ start: new Date(x).toISOString(), end: new Date(y).toISOString() })) } } }
      } },
      Events: {
        insert: (e, calendar, options) => {
          if (calendar !== 'primary' || !/^[a-v0-9]{5,1024}$/.test(e.id) || events.has(e.id)) throw new Error('Bad request')
          check(e); tell('new', e, options)
          const { conferenceData, ...rest } = e, made = { ...rest, status: 'confirmed', htmlLink: 'https://www.google.com/calendar/event?eid=x', attendees: answers(e.attendees) }
          if (conferenceData) made.hangoutLink = MEET
          events.set(e.id, made); return made
        },
        patch: (change, calendar, id, options) => {
          // one week that is changed becomes an entry of its own
          const old = events.get(id) ?? single().find((x) => x.id === id); if (!old) throw new Error('Not Found')
          if (id.includes('_')) gone.add(id)
          const { conferenceData, ...rest } = change, now = { ...old, ...rest, extendedProperties: { private: { ...old.extendedProperties.private, ...change.extendedProperties?.private } } }
          if (change.attendees) now.attendees = answers(change.attendees)
          if (conferenceData) now.hangoutLink = MEET
          if (conferenceData === null) delete now.hangoutLink
          check(now); events.set(id, now); tell('changed', now, options); return now
        },
        list: (calendar, o) => {
          const inside = (x, y) => y > Date.parse(o.timeMin) && x < Date.parse(o.timeMax)
          if (calendar === 'holidays') return { items: inside(Date.parse('2027-01-11'), Date.parse('2027-01-12')) ? [{ id: 'h', status: 'confirmed', summary: 'Prithvi Jayanti', start: { date: '2027-01-11' }, end: { date: '2027-01-12' } }] : [] }
          if (!o.privateExtendedProperty) return { items: [...single(), ...other.filter(([x, y]) => inside(x, y)).map(([x, y, name = 'Dentist'], i) => ({ id: `other${i}`, status: 'confirmed', summary: name, description: '<b>Bring</b> the card', start: { dateTime: new Date(x).toISOString() }, end: { dateTime: new Date(y).toISOString() } }))] }
          const [k, v] = o.privateExtendedProperty.split('='), all = o.singleEvents ? single() : [...events.values()].filter((e) => e.status !== 'cancelled')
          return { items: all.filter((e) => e.extendedProperties.private[k] === v && (e.recurrence || time(e, 'end') > Date.parse(o.timeMin)) && (!o.timeMax || time(e, 'start') < Date.parse(o.timeMax))) }
        },
        get: (calendar, id) => { const e = events.get(id) ?? single().find((x) => x.id === id); if (!e) throw new Error('Not Found'); return e },
        remove: (calendar, id, options) => { if (id.includes('_') && !events.has(id)) { tell('cancelled', single().find((x) => x.id === id), options); gone.add(id); return } const e = events.get(id); e.status = 'cancelled'; tell('cancelled', e, options) },
      },
    },
  })
  vm.runInContext(readFileSync(new URL('../google/Code.gs', import.meta.url), 'utf8').replace('PUT_THE_KEY_HERE', key), context)
  const server = createServer(async (request, response) => {
    if (request.method === 'GET') { response.setHeader('Content-Type', 'application/json'); return response.end(results[Number(request.url.slice(8))] ?? '{}') }
    let body = ''; for await (const c of request) body += c
    context.input = { postData: { contents: body } }
    results.push(vm.runInContext('doPost(input)', context).text)
    response.writeHead(302, { Location: `/result/${results.length - 1}` }).end()
  })
  await new Promise((done) => server.listen(port, '127.0.0.1', done))
  return { url: `http://127.0.0.1:${server.address().port}/exec`, events, mails, other, told, stop: () => { server.closeAllConnections(); server.close() } }
}
