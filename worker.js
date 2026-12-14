// All five registrations have their own scope and cache. Only explicitly
// listed, static GETs may enter it, including the app's own index.
const prefix = 'boba:' + self.registration.scope + ':' + role + ':'
const version = prefix + '1.1.2'
const allowed = new Set(shell.map((p) => new URL(p, self.location.href).href))
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version)
      await cache.addAll([...allowed].map((url) => new Request(url, { cache: 'reload' })))
      await self.skipWaiting()
    })(),
  ),
)
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== version) await caches.delete(key)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (event) => {
  const r = event.request,
    u = new URL(r.url)
  if (r.method !== 'GET' || r.headers.has('authorization') || u.origin !== self.location.origin) return
  if (r.mode === 'navigate') u.search = ''
  if (!allowed.has(u.href)) return
  event.respondWith(
    (async () => {
      const cache = await caches.open(version)
      try {
        const res = await fetch(r)
        if (res.ok && !res.redirected && !u.search && !new URL(r.url).search)
          await cache.put(u.href, res.clone())
        return res
      } catch {
        return (await cache.match(u.href)) || Response.error()
      }
    })(),
  )
})
