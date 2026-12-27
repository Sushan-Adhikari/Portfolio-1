// Makes the panel open without a connection, and shows notifications. It only covers /stats/, never the site itself.
const CACHE = 'panel-1', PAGE = '/stats/'

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.add(PAGE)).then(() => self.skipWaiting())))
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith('panel-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())))

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  if (e.request.mode === 'navigate' && url.pathname === PAGE) e.respondWith(page(e.request))
  else if (/^\/(assets|fonts)\//.test(url.pathname)) e.respondWith(file(e.request)) // their names change with their content
})
async function page(request) {
  const cache = await caches.open(CACHE)
  try {
    const fresh = await fetch(request)
    if (fresh.ok) {
      const old = await cache.match(PAGE), text = await fresh.clone().text()
      if (old && (await old.text()) !== text) for (const k of await cache.keys()) if (new URL(k.url).pathname.startsWith('/assets/')) await cache.delete(k) // a new version of the site
      await cache.put(PAGE, fresh.clone())
    }
    return fresh
  } catch (e) { const kept = await cache.match(PAGE); if (kept) return kept; throw e }
}
async function file(request) {
  const cache = await caches.open(CACHE), kept = await cache.match(request)
  if (kept) return kept
  const fresh = await fetch(request)
  if (fresh.status === 200) await cache.put(request, fresh.clone())
  return fresh
}

self.addEventListener('push', (e) => {
  let m = {}; try { m = e.data.json() } catch { /* nothing readable came */ }
  e.waitUntil(self.registration.showNotification(m.title || 'Something new in your panel', { body: m.body || '', tag: m.tag, renotify: Boolean(m.tag), icon: '/stats/icon-192.png', badge: '/stats/badge.png', data: { part: m.part, link: m.link }, actions: m.link ? [{ action: 'join', title: 'Join' }] : [] }))
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const { part, link } = e.notification.data ?? {}, hash = `#${part || 'meetings'}`
  if (e.action === 'join' && /^https:\/\/meet\.google\.com\//.test(link)) { e.waitUntil(self.clients.openWindow(link)); return }
  e.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: 'window' })
    if (!open) return self.clients.openWindow(PAGE + hash)
    open.postMessage({ go: hash }); return open.focus()
  })())
})
