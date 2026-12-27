// A pretend Google account that runs the real google/Code.gs, and answers with a redirect as Google does.
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

export async function startGoogle(key, port = 0) {
  const events = new Map(), mails = [], results = [], other = [] // `other` has [from, to] of things that are not from the portfolio
  const time = (e, k) => Date.parse(e[k].dateTime)
  const context = vm.createContext({
    console: { log() {}, error() {} },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (text) => ({ text, setMimeType() { return this } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    MailApp: { sendEmail: (m) => mails.push(m), getRemainingDailyQuota: () => 100 },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'owner@example.com' }) },
    CalendarApp: { getDefaultCalendar: () => ({ getTimeZone: () => 'Asia/Kathmandu' }) },
    Utilities: { formatDate: (d) => d.toISOString() },
    Calendar: {
      CalendarList: { list: () => ({ items: [{ id: 'primary' }] }) },
      Freebusy: { query: ({ timeMin, timeMax }) => {
        const a = Date.parse(timeMin), b = Date.parse(timeMax), all = [...other, ...[...events.values()].filter((e) => e.status !== 'cancelled').map((e) => [time(e, 'start'), time(e, 'end')])]
        return { calendars: { primary: { busy: all.filter(([x, y]) => x < b && y > a).map(([x, y]) => ({ start: new Date(x).toISOString(), end: new Date(y).toISOString() })) } } }
      } },
      Events: {
        insert: (e, calendar, options) => {
          if (calendar !== 'primary' || options.conferenceDataVersion !== 1 || options.sendUpdates !== 'all' || !/^[a-v0-9]{5,1024}$/.test(e.id) || events.has(e.id)) throw new Error('Bad request')
          const made = { ...e, status: 'confirmed', hangoutLink: 'https://meet.google.com/abc-defg-hij', htmlLink: 'https://www.google.com/calendar/event?eid=x', attendees: e.attendees.map((a) => ({ ...a, responseStatus: 'needsAction' })) }
          events.set(e.id, made); return made
        },
        list: (calendar, o) => ({ items: [...events.values()].filter((e) => e.extendedProperties.private.from === 'portfolio' && time(e, 'end') > Date.parse(o.timeMin) && time(e, 'start') < Date.parse(o.timeMax)) }),
        get: (calendar, id) => { if (!events.has(id)) throw new Error('Not Found'); return events.get(id) },
        remove: (calendar, id) => { events.get(id).status = 'cancelled' },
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
  return { url: `http://127.0.0.1:${server.address().port}/exec`, events, mails, other, stop: () => { server.closeAllConnections(); server.close() } }
}
