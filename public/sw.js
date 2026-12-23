/* Lets the game open with no connection. Each time it opens, all files are checked for changes
   and swapped in together. No version number to bump, but a new file in public/ that the game
   needs must be added to FILES. */
const CACHE = 'caribbean-trader';
const PATIENCE = 2500; // ms to wait for a weak signal before opening the saved copy
const FILES = ['./', 'app.webmanifest', 'icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/full-180.png'];

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

async function download() {
  return Promise.all(
    FILES.map(async (file) => {
      const r = await fetch(file, { cache: 'no-cache' });
      if (!r.ok) throw new Error(`${file}: ${r.status}`);
      return [file, r];
    }),
  );
}
async function save(files) {
  const cache = await caches.open(CACHE);
  await Promise.all(files.map(([file, r]) => cache.put(file, r)));
}
/* Never let a full disk or a failed download stop the game from opening. */
async function trySave(files) {
  try {
    if (files) await save(files);
  } catch {}
}
const saved = async (request) => (await caches.open(CACHE)).match(request, { ignoreSearch: true });

async function openPage(e) {
  const files = download().catch(() => null);
  const inTime = await Promise.race([files.then(() => true), wait(PATIENCE).then(() => false)]);
  if (inTime) await trySave(await files);
  else e.waitUntil(files.then(trySave)); // late: ready for the next visit
  return (await saved('./')) || fetch(e.request);
}

self.addEventListener('install', (e) => e.waitUntil(download().then(save).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const { method, mode, url } = e.request;
  const home = self.registration.scope;
  if (method !== 'GET' || !url.startsWith(home)) return;
  const isGame = mode === 'navigate' && [home, home + 'index.html'].includes(url.split(/[?#]/)[0]);
  e.respondWith(isGame ? openPage(e) : saved(e.request).then((r) => r || fetch(e.request)));
});
