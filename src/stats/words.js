// Sums and sentences for the panel. No page is needed, so they can be tested.

const names = new Intl.DisplayNames(['en'], { type: 'region' })
export const countryName = (code) => { try { return code ? names.of(code) : '' } catch { return code } }

export function ago(at, now = Date.now()) {
  const minutes = Math.floor((now - at) / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} h ago`
  const days = Math.floor(minutes / 1440)
  return days === 1 ? 'yesterday' : days < 31 ? `${days} days ago` : new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}
export const length = (s) => (s < 60 ? `${s} seconds` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}`)
export const percent = (n, all) => (!all ? '0%' : n && n / all < 0.01 ? 'under 1%' : `${Math.round((100 * n) / all)}%`)

/** "From LinkedIn, on a phone (Chrome, Android), for 40 seconds." */
export function sentence(v) {
  const from = v.source === 'Directly' ? 'Came directly' : v.source.startsWith('Link: ') ? `Came through your "${v.source.slice(6)}" link` : `Came from ${v.source}`
  return `${from}, on a ${v.device.toLowerCase()} (${v.browser}, ${v.system})${v.seconds ? `, for ${length(v.seconds)}` : ''}.`
}

/** Compares with the period before, if counting had begun by then. */
export function trend(opens, before, first, days, now = Date.now()) {
  if (!first || now - first < 2 * days * 86_400_000 || !before) return ''
  const change = Math.round((100 * (opens - before)) / before)
  const span = days === 365 ? 'the year before' : `the ${days} days before`
  return change === 0 ? `As many as in ${span}.` : `${Math.abs(change)}% ${change > 0 ? 'more' : 'fewer'} than in ${span}.`
}

export function groupPlaces(places) {
  const all = new Map()
  for (const p of places) {
    const c = all.get(p.country) ?? { country: p.country, opens: 0, cities: [] }
    c.opens += p.opens; c.cities.push(p); all.set(p.country, c)
  }
  return [...all.values()].sort((a, b) => b.opens - a.opens)
}

export function groupProjects(clicks) {
  const all = new Map()
  for (const c of clicks.filter((x) => x.kind === 'project')) {
    const cut = c.name.lastIndexOf(' / '), name = c.name.slice(0, cut), what = c.name.slice(cut + 3)
    const p = all.get(name) ?? { name, total: 0, demo: 0, code: 0, other: 0 }
    p.total += c.times; p[what === 'Live demo' ? 'demo' : /code/i.test(what) ? 'code' : 'other'] += c.times
    all.set(name, p)
  }
  return [...all.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))
}
