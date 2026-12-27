// Counts visits without cookies, in two places that check each other:
// GoatCounter (https://www.goatcounter.com), and the site's own server in worker/ once src/server.json names it.
// Nothing is kept in the visitor's browser. The id below lives as long as the open page.
import { SERVER } from '../config.js'
import { describeLink, toPath } from './clicks.js'

const GOATCOUNTER = import.meta.env.VITE_GOATCOUNTER_URL ?? 'https://sushan-adhikari.goatcounter.com/count'
const SEEN_AFTER = 2 // seconds that a section has to be in the middle of the screen
const IDLE_AFTER = 60 // seconds without any movement before the clock stops

let started = false
let visit = null
let queue = [] // for GoatCounter, until its script is there

/** Own visits are left out: /stats/ sets this mark. GoatCounter's script knows it too. */
function skip() {
  try {
    return navigator.webdriver || localStorage.getItem('skipgc') === 't'
  } catch {
    return Boolean(navigator.webdriver)
  }
}

function goat(hit) {
  if (typeof window.goatcounter?.count === 'function') window.goatcounter.count(hit)
  else queue.push(hit)
}

/** Tells the server something. Works while the page is closing, and never bothers the visitor. */
function tell(more) {
  if (!SERVER || !visit) return
  const body = JSON.stringify({ ...visit, ...more })
  try {
    // plain text needs no question to the server beforehand, so nothing is lost on the way out
    if (!navigator.sendBeacon?.(`${SERVER}/seen`, body)) fetch(`${SERVER}/seen`, { method: 'POST', body, keepalive: true }).catch(() => {})
  } catch {
    // counting is not worth an error
  }
}

/** Records something that happened, for example track('link', 'Chat / Question'). */
export function track(kind, name) {
  if (!started) return
  goat({ path: toPath(kind, name), title: name, event: true })
  tell({ events: [{ kind, name }] })
}

function watchClicks() {
  const onClick = (event) => {
    if (event.type === 'auxclick' && event.button !== 1) return
    const link = event.target.closest?.('a[href]')
    if (!link) return
    const section = link.closest('section[id], footer, nav')
    const text = [...link.childNodes].filter((n) => !n.classList?.contains('sr-only')).map((n) => n.textContent).join(' ')
    const found = describeLink({
      href: link.getAttribute('href'),
      label: link.dataset.label || text.trim() || link.getAttribute('aria-label') || link.title || link.querySelector('img')?.alt,
      item: link.closest('[data-track]')?.dataset.track,
      section: section?.querySelector('h2')?.textContent ?? (section?.matches('footer') ? 'Footer' : 'Top of the page'),
      sectionId: section?.id,
      download: link.hasAttribute('download'),
    })
    if (found) track(found.kind, found.name)
  }
  document.addEventListener('click', onClick, true)
  document.addEventListener('auxclick', onClick, true)
}

function watchReading() {
  let seconds = 0
  let sent = 0
  let moved = Date.now()
  let current = null // the section in the middle of the screen
  const middle = new Map()
  const seen = new Set()
  const fresh = []

  for (const name of ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart']) {
    window.addEventListener(name, () => { moved = Date.now() }, { passive: true, capture: true })
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) current = e.target; else if (current === e.target) current = null }),
      { rootMargin: '-45% 0px -45% 0px' },
    )
    // a moment later, when the page is surely there
    window.setTimeout(() => document.querySelectorAll('section[id]').forEach((s) => observer.observe(s)), 500)
  }
  const report = () => {
    if (seconds === sent && !fresh.length) return
    sent = seconds
    tell({ seconds, events: fresh.splice(0).map((name) => ({ kind: 'section', name })) })
  }
  window.setInterval(() => {
    if (document.visibilityState !== 'visible' || Date.now() - moved > IDLE_AFTER * 1000) return
    seconds += 1
    if (!current) return
    middle.set(current, (middle.get(current) ?? 0) + 1)
    const name = current.id === 'home' ? 'Top of the page' : current.querySelector('h2')?.textContent?.trim() || current.id
    if (middle.get(current) >= SEEN_AFTER && !seen.has(name)) {
      seen.add(name)
      fresh.push(name)
      goat({ path: toPath('section', name), title: `Read: ${name}`, event: true })
    }
    if (fresh.length && seconds % 10 === 0) report()
  }, 1000)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') report() })
  window.addEventListener('pagehide', report)
}

export function initAnalytics() {
  if (typeof document === 'undefined' || started || skip()) return
  started = true
  const tag = new URLSearchParams(window.location.search).get('from') ?? undefined
  visit = { id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}-visit`, referrer: document.referrer, tag }
  tell()
  watchClicks()
  watchReading()

  if (!GOATCOUNTER) return
  window.goatcounter = { ...(window.goatcounter || {}), no_onload: true, endpoint: GOATCOUNTER }
  const script = document.createElement('script')
  script.async = true
  script.src = 'https://gc.zgo.at/count.js'
  script.setAttribute('data-goatcounter', GOATCOUNTER)
  script.addEventListener('load', () => {
    const waiting = queue
    queue = []
    ;[{ path: window.location.pathname || '/', ...(tag ? { referrer: `Link: ${tag}` } : {}) }, ...waiting].forEach((hit) => window.goatcounter?.count?.(hit))
  })
  document.head.appendChild(script)
}

/** Core Web Vitals as events such as web-vitals/LCP/good. */
export function reportWebVitals() {
  if (!GOATCOUNTER || !started) return
  import('web-vitals')
    .then(({ onCLS, onINP, onLCP, onFCP, onTTFB }) => {
      for (const on of [onCLS, onINP, onLCP, onFCP, onTTFB]) {
        on(({ name, rating }) => goat({ path: `web-vitals/${name}/${rating}`, title: `Web Vitals: ${name} (${rating})`, event: true }))
      }
    })
    .catch(() => {})
}
