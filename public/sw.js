// Lets the app open without a connection. scripts/web.mjs fills in the list of files and a version made from their contents.
const FILES = [];
const VERSION = 'dev';
// Other sites under the same github.io name share this browser storage, so only touch our own.
const OURS = 'habit-league-';
const CACHE = OURS + VERSION;

self.addEventListener('install', (event) => {
  // No skipWaiting: a tab that is still open loads its screens from the last version until it is closed.
  // `reload` skips the browser's own cache, which could still hold the files of the last version.
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((name) => name.startsWith(OURS) && name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

const saved = (request) => caches.open(CACHE).then((cache) => cache.match(request, { ignoreSearch: true }));

/** Every address is the same page, so any of them can open from the one copy. */
async function page(request) {
  const slow = new AbortController();
  const timer = setTimeout(() => slow.abort(), 3000);
  try {
    // Asked for by its own address: GitHub Pages answers every other one with "404" and the same page.
    const fresh = await fetch('./', { signal: slow.signal });
    if (fresh.ok) return fresh;
  } catch {
    // Offline, or as good as.
  } finally {
    clearTimeout(timer);
  }
  return (await saved('./')) ?? fetch(request);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(request.mode === 'navigate' ? page(request) : saved(request).then((hit) => hit ?? fetch(request)));
});
