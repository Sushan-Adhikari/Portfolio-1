// Puts free times into the days of the visitor's own time zone.
const formats = new Map()
const format = (options) => { const k = JSON.stringify(options); if (!formats.has(k)) formats.set(k, new Intl.DateTimeFormat('en-GB', options)); return formats.get(k) }

export const dayOf = (at, zone) => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at)
export const timeOf = (at, zone) => format({ timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(at)
export const longDay = (at, zone) => format({ timeZone: zone, weekday: 'long', day: 'numeric', month: 'long' }).format(at).replace(',', '')
export const weekdayOf = (at, zone) => format({ timeZone: zone, weekday: 'long' }).format(at)
export const shortDay = (at, zone) => format({ timeZone: zone, day: 'numeric', month: 'long' }).format(at)
/** "a, b and c" */
export const listed = (all) => (all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`)
export const cityOf = (zone) => zone.split('/').at(-1).replaceAll('_', ' ').replace('Katmandu', 'Kathmandu')

/** All time zones as [value, name], with the ones in `first` on top and none twice. */
export function zoneList(...first) {
  const names = new Map(), name = (z) => z.replaceAll('_', ' ').replace('Katmandu', 'Kathmandu')
  for (const z of [...first, ...(Intl.supportedValuesOf?.('timeZone') ?? [])]) if (!names.has(name(z))) names.set(name(z), z)
  return [...names].map(([n, z]) => [z, n])
}

/** A map from '2027-01-05' to the times of that day. */
export function byDay(starts, zone) {
  const days = new Map()
  for (const s of [...starts].sort((a, b) => a - b)) { const d = dayOf(s, zone); days.set(d, [...(days.get(d) ?? []), s]) }
  return days
}

/** The people in a pasted text such as "Asha Rai <asha@example.com>, bibek@example.com". */
export const peopleIn = (text) => [...text.matchAll(/(?:"?([^"<>,;\n@]*?)"?\s*<\s*)?([^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+)/g)].map(([, name = '', email]) => ({ name: name.trim(), email }))

/** The weeks of a month such as '2027-01', Monday first, with null around it. */
export function weeks(month) {
  const [y, m] = month.split('-').map(Number), before = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7, days = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const cells = [...Array(before).fill(null), ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)]
  while (cells.length % 7) cells.push(null)
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(7 * i, 7 * i + 7))
}
export const monthName = (month) => format({ timeZone: 'UTC', month: 'long', year: 'numeric' }).format(new Date(`${month}-15T00:00Z`))

/** "14:15 to 14:45", with the other clock when it shows something else, such as "19:00 in Kathmandu". */
export function both(start, length, zone, home) {
  const mine = `${timeOf(start, zone)} to ${timeOf(start + length * 60e3, zone)}`
  const theirs = timeOf(start, home), day = dayOf(start, home) === dayOf(start, zone) ? '' : ` on ${longDay(start, home).split(' ')[0]}`
  return { mine, theirs: theirs === timeOf(start, zone) && !day ? '' : `${theirs}${day} in ${cityOf(home)}` }
}
