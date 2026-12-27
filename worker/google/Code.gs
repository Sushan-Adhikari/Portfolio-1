// The link between your Google Calendar and your portfolio, version 2. It runs in your own Google account, and
// only answers the portfolio's server, which knows the key below. setup.mjs fills the key in.
// It needs the service "Google Calendar API" (Services, +, in the editor).

var KEY = 'PUT_THE_KEY_HERE'
var VERSION = 2

function doPost(e) {
  var out
  try {
    var ask = JSON.parse(e.postData.contents)
    if (KEY.length < 32 || ask.key !== KEY) out = { error: 'key' }
    else if (!Object.prototype.hasOwnProperty.call(ACTIONS, ask.action)) out = { error: 'action' }
    else out = ACTIONS[ask.action](ask)
  } catch (problem) {
    console.error(problem)
    out = { error: 'failed', detail: String(problem && problem.message || problem).slice(0, 300) }
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON)
}

/** Run this once in the editor. Google then asks for the permissions. */
function allow() {
  busy(new Date(), new Date(Date.now() + 3600e3))
  console.log('Everything is allowed. ' + MailApp.getRemainingDailyQuota() + ' mails can be sent today.')
}

// Only entries made by the portfolio are ever shown in detail, changed or removed. They carry from=portfolio.
var ACTIONS = {
  hello: function () {
    busy(new Date(), new Date(Date.now() + 3600e3))
    return { ok: true, version: VERSION, zone: CalendarApp.getDefaultCalendar().getTimeZone(), mails: MailApp.getRemainingDailyQuota() }
  },

  /**
   * When you are busy, without a reason, and what the portfolio has put into the calendar.
   * With `full`, which the server only asks for when you are signed in, also everything else that you see in Google Calendar.
   */
  look: function (ask) {
    var from = new Date(ask.from), to = new Date(ask.to)
    return { version: VERSION, others: ask.full ? others(from, to) : undefined, busy: busy(from, to), entries: entries({ timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: true, orderBy: 'startTime' }) }
  },

  /** Classes, each of them once with its rule. */
  classes: function () {
    return { classes: entries({ privateExtendedProperty: 'kind=class', timeMin: new Date().toISOString(), singleEvents: false }).filter(function (m) { return m.rule }) }
  },

  one: function (ask) {
    var m = find(ask.id)
    return m ? { entry: short(m) } : { error: 'gone' }
  },

  /** Makes an entry, or changes one. With `free` the time around it is looked at first, under a lock. */
  save: function (ask) {
    var lock = LockService.getScriptLock()
    if (!lock.tryLock(15000)) return { error: 'taken' }
    try {
      var old = ask.change ? find(ask.id) : null
      if (ask.change && !old) return { error: 'gone' }
      if (ask.free) {
        var own = old ? [Date.parse(old.start.dateTime), Date.parse(old.end.dateTime)] : [0, 0]
        var clash = busy(new Date(ask.free[0]), new Date(ask.free[1])).some(function (b) {
          return b[0] < own[0] || b[1] > own[1] || own[0] === own[1] // something sticks out of the entry's own time
        })
        if (clash) return { error: 'taken' }
      }
      if (ask.most) {
        var theirs = entries({ timeMin: new Date().toISOString(), timeMax: new Date(Date.now() + 90 * 86400e3).toISOString(), singleEvents: true }).filter(function (m) { return (m.kind === 'meeting' || m.kind === 'request') && m.data.email === ask.most.email })
        if (theirs.length >= ask.most.count) return { error: 'many' }
      }
      var event = {}, allowed = ['summary', 'description', 'location', 'start', 'end', 'recurrence', 'attendees', 'transparency', 'guestsCanInviteOthers']
      allowed.forEach(function (k) { if (Object.prototype.hasOwnProperty.call(ask.event, k)) event[k] = ask.event[k] })
      if (ask.data) { ask.data.from = 'portfolio'; event.extendedProperties = { private: ask.data } }
      if (ask.meet === true && !(old && old.hangoutLink)) event.conferenceData = { createRequest: { requestId: ask.id.slice(0, 20) + Date.now(), conferenceSolutionKey: { type: 'hangoutsMeet' } } }
      if (ask.meet === false && old && old.hangoutLink) event.conferenceData = null
      var how = { conferenceDataVersion: 1, sendUpdates: ask.tell ? 'all' : 'none' }
      if (!ask.change) event.id = ask.id
      var made = short(ask.change ? Calendar.Events.patch(event, 'primary', ask.id, how) : Calendar.Events.insert(event, 'primary', how))
      return { entry: made, before: old ? short(old) : null, mailed: letters(ask.mails) }
    } finally {
      lock.releaseLock()
    }
  },

  remove: function (ask) {
    var m = find(ask.id)
    if (!m) return { error: 'gone' }
    var was = short(m)
    if (ask.guest && was.kind !== 'meeting' && was.kind !== 'request') return { error: 'gone' }
    if (ask.guest && was.start < Date.now()) return { error: 'past' }
    Calendar.Events.remove('primary', m.id, { sendUpdates: ask.tell ? 'all' : 'none' })
    return { removed: true, entry: was }
  },

  /** Writes to you, or to the people in `to`. */
  mail: function (ask) {
    var mine = Session.getEffectiveUser().getEmail()
    MailApp.sendEmail({ to: (ask.to || [mine]).slice(0, 40).join(','), subject: ask.subject, body: ask.body, replyTo: ask.replyTo || mine, name: ask.name || 'Portfolio' })
    return { sent: true }
  }
}

/** Sends mails next to a change. The change counts even when a mail does not go out. */
function letters(list) {
  try { (list || []).forEach(function (m) { ACTIONS.mail(m) }); return true } catch (problem) { console.error(problem); return false }
}

/** Busy times in the calendars you own. Entries marked as "free" do not count. */
function busy(from, to) {
  var own = (Calendar.CalendarList.list({ minAccessRole: 'owner' }).items || []).map(function (c) { return { id: c.id } }).slice(0, 40)
  var found = Calendar.Freebusy.query({ timeMin: from.toISOString(), timeMax: to.toISOString(), items: own }).calendars, out = []
  Object.keys(found).forEach(function (id) {
    if (found[id].errors) throw new Error('A calendar could not be read.')
    found[id].busy.forEach(function (b) { out.push([Date.parse(b.start), Date.parse(b.end)]) })
  })
  return out
}

function entries(how) {
  var out = [], page
  if (!how.privateExtendedProperty) how.privateExtendedProperty = 'from=portfolio'
  how.maxResults = 250
  do {
    how.pageToken = page
    var found = Calendar.Events.list('primary', how)
    out = out.concat(found.items || [])
    page = found.nextPageToken
  } while (page && out.length < 1500)
  return out.filter(function (m) { return m.status !== 'cancelled' && m.start && m.start.dateTime && ours(m) }).map(short)
}

/** Everything in the calendars that are ticked in Google Calendar, without the portfolio's own entries. */
function others(from, to) {
  var out = []
  ;(Calendar.CalendarList.list({ minAccessRole: 'reader' }).items || []).filter(function (c) { return c.selected || c.primary }).slice(0, 15).forEach(function (c) {
    try {
      var found = Calendar.Events.list(c.id, { timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: true, orderBy: 'startTime', maxResults: 500 }).items || []
      found.forEach(function (m) {
        var me = (m.attendees || []).filter(function (a) { return a.self })[0]
        if (m.status === 'cancelled' || !m.start || m.eventType === 'workingLocation' || ours(m) || (me && me.responseStatus === 'declined')) return
        out.push({
          id: m.id, title: m.summary || 'No title', place: m.location || '', meet: m.hangoutLink || '', link: m.htmlLink || '', calendar: c.primary ? '' : c.summaryOverride || c.summary || '',
          day: Boolean(m.start.date), from: m.start.date || Date.parse(m.start.dateTime), to: m.end.date || Date.parse(m.end.dateTime),
          blocks: c.accessRole === 'owner' && m.transparency !== 'transparent',
          note: String(m.description || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '').slice(0, 600)
        })
      })
    } catch (problem) { console.error(problem) }
  })
  return out
}

function ours(m) { return Boolean(m.extendedProperties && m.extendedProperties.private && m.extendedProperties.private.from === 'portfolio') }

function find(id) {
  if (!/^[a-v0-9]{26,60}(_[0-9TZ]{8,20})?$/.test(id)) return null
  try {
    var m = Calendar.Events.get('primary', id)
    return m.status !== 'cancelled' && ours(m) ? m : null
  } catch (missing) {
    return null
  }
}

function short(m) {
  var data = (m.extendedProperties && m.extendedProperties.private) || {}
  return {
    id: m.id, of: m.recurringEventId || '', kind: data.kind || 'meeting', start: Date.parse(m.start.dateTime), end: Date.parse(m.end.dateTime),
    title: m.summary || '', place: m.location || '', meet: m.hangoutLink || '', link: m.htmlLink || '', rule: (m.recurrence || [])[0] || '', data: data,
    guests: (m.attendees || []).filter(function (a) { return !a.organizer && !a.self }).map(function (a) { return { email: a.email, name: a.displayName || '', answer: a.responseStatus || '' } })
  }
}
