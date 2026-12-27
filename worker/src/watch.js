// Decides what is worth a notification. No network in here.
const MINUTE = 60_000

/** What is remembered between two looks: no names, only when things start and who has declined (counted). */
export function remember(entries) {
  return entries.map((e) => ({ id: e.id, kind: e.kind, start: e.start, end: e.end, no: e.guests.filter((g) => g.answer === 'declined').length }))
}
/** Meetings somebody has declined since the last look. */
export function declined(before, entries) {
  const old = new Map(before.map((e) => [e.id, e.no]))
  return entries.filter((e) => e.kind === 'meeting' && old.has(e.id) && e.guests.filter((g) => g.answer === 'declined').length > old.get(e.id))
}
/** Only the first week of something that repeats. */
export const once = (entries) => [...new Map([...entries].reverse().map((e) => [e.of || e.id, e])).values()].reverse()
const lead = (kind, remind) => (kind === 'meeting' ? remind.meetings : kind === 'request' ? 0 : remind.others) * MINUTE
/** Reminders as [{ key, id, at }], without those in `done`. */
export function reminders(known, remind, done, now) {
  return known.filter((e) => lead(e.kind, remind) > 0 && e.start > now && e.end - e.start < 20 * 60 * MINUTE) // whole days need none
    .map((e) => ({ key: `${e.id}@${e.start}`, id: e.id, at: e.start - lead(e.kind, remind) })).filter((r) => !done.includes(r.key))
}
