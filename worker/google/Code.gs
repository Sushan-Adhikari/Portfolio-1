// The link between your Google Calendar and your portfolio. It runs in your own Google account, and
// only answers the portfolio's server, which knows the key below. setup.mjs fills the key in.
// It needs the service "Google Calendar API" (Services, +, in the editor).

var KEY = 'PUT_THE_KEY_HERE'
var MARK = 'from=portfolio' // on every meeting made here. Nothing else in the calendar is changed or shown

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

var ACTIONS = {
  hello: function () {
    busy(new Date(), new Date(Date.now() + 3600e3))
    return { ok: true, zone: CalendarApp.getDefaultCalendar().getTimeZone(), mails: MailApp.getRemainingDailyQuota() }
  },

  busy: function (ask) {
    var from = new Date(ask.from), to = new Date(ask.to)
    return { busy: busy(from, to), booked: meetings(from, to).map(function (m) { return Date.parse(m.start.dateTime) }) }
  },

  list: function (ask) { return { meetings: meetings(new Date(ask.from), new Date(ask.to)).map(short) } },

  one: function (ask) {
    var m = find(ask.id)
    return m ? { meeting: short(m) } : { error: 'gone' }
  },

  book: function (ask) {
    var lock = LockService.getScriptLock()
    if (!lock.tryLock(15000)) return { error: 'taken' }
    try {
      var start = new Date(ask.start), end = new Date(ask.end), gap = ask.gap * 60000
      if (busy(new Date(start.getTime() - gap), new Date(end.getTime() + gap)).length) return { error: 'taken' }
      var theirs = meetings(new Date(), new Date(Date.now() + 90 * 86400e3)).filter(function (m) { return guest(m).email.toLowerCase() === ask.email.toLowerCase() })
      if (theirs.length >= 2) return { error: 'many' }
      var made = Calendar.Events.insert({
        id: ask.id,
        summary: ask.owner + ' and ' + ask.name,
        description: escape(ask.topic) + '\n\nTo cancel: ' + ask.page,
        start: { dateTime: start.toISOString() },
        end: { dateTime: end.toISOString() },
        attendees: [{ email: ask.email, displayName: ask.name }],
        guestsCanInviteOthers: false,
        conferenceData: { createRequest: { requestId: ask.id, conferenceSolutionKey: { type: 'hangoutsMeet' } } },
        extendedProperties: { private: { from: 'portfolio', topic: ask.topic, zone: ask.zone } }
      }, 'primary', { conferenceDataVersion: 1, sendUpdates: 'all' })
    } finally {
      lock.releaseLock()
    }
    tell('Meeting with ' + ask.name + ', ' + when(start), ask.name + ' (' + ask.email + ') booked ' + (end - start) / 60000 + ' minutes.\n\n' + ask.topic + '\n\nIt is in your calendar: ' + made.htmlLink, ask.email)
    return { meeting: short(made) }
  },

  cancel: function (ask) {
    var m = find(ask.id)
    if (!m) return { error: 'gone' }
    if (Date.parse(m.start.dateTime) < Date.now()) return { error: 'past' }
    Calendar.Events.remove('primary', m.id, { sendUpdates: 'all' })
    if (ask.by === 'guest') tell('Cancelled: ' + guest(m).displayName + ', ' + when(new Date(m.start.dateTime)), guest(m).displayName + ' (' + guest(m).email + ') cancelled the meeting. The time is free again.', guest(m).email)
    return { cancelled: true }
  },

  mail: function (ask) {
    MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), subject: ask.subject, body: ask.body, replyTo: ask.replyTo, name: 'Portfolio' })
    return { sent: true }
  }
}

/** Busy times in the calendars you own. Meetings marked as "free" do not count. */
function busy(from, to) {
  var own = (Calendar.CalendarList.list({ minAccessRole: 'owner' }).items || []).map(function (c) { return { id: c.id } }).slice(0, 40)
  var found = Calendar.Freebusy.query({ timeMin: from.toISOString(), timeMax: to.toISOString(), items: own }).calendars, out = []
  Object.keys(found).forEach(function (id) {
    if (found[id].errors) throw new Error('A calendar could not be read.')
    found[id].busy.forEach(function (b) { out.push([Date.parse(b.start), Date.parse(b.end)]) })
  })
  return out
}

function meetings(from, to) {
  return (Calendar.Events.list('primary', { privateExtendedProperty: MARK, timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: true, orderBy: 'startTime', maxResults: 250 }).items || [])
    .filter(function (m) { return m.status !== 'cancelled' && m.start.dateTime })
}

function find(id) {
  if (!/^[a-v0-9]{26,60}$/.test(id)) return null
  try {
    var m = Calendar.Events.get('primary', id), mine = m.extendedProperties && m.extendedProperties.private
    return m.status !== 'cancelled' && mine && mine.from === 'portfolio' ? m : null
  } catch (missing) {
    return null
  }
}

function guest(m) {
  var g = (m.attendees || []).filter(function (a) { return !a.organizer })[0] || {}
  return { email: g.email || '', displayName: g.displayName || g.email || 'Guest', answer: g.responseStatus || '' }
}

function short(m) {
  var g = guest(m), more = (m.extendedProperties && m.extendedProperties.private) || {}
  return { id: m.id, start: Date.parse(m.start.dateTime), end: Date.parse(m.end.dateTime), name: g.displayName, email: g.email, answer: g.answer, topic: more.topic || '', zone: more.zone || '', meet: m.hangoutLink || '', link: m.htmlLink || '' }
}

function tell(subject, body, replyTo) {
  // the meeting is already made, so a mail that fails is not worth an error
  try { MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), subject: subject, body: body, replyTo: replyTo, name: 'Portfolio' }) } catch (problem) { console.error(problem) }
}
function when(date) { return Utilities.formatDate(date, CalendarApp.getDefaultCalendar().getTimeZone(), "EEEE d MMMM, HH:mm") }
function escape(text) { return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') }
