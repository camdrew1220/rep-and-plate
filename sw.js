// Service worker: keeps a full copy of the app so it opens offline.
// Every file is checked against its hash, so an update is never a mix of old and new.

// BEGIN GENERATED (node tools/stamp-sw.mjs)
const VERSION = '4ab16902';
const FILES = {
  'index.html': 'sha256-Kbh0PxYOR3c81eLia+8GRYSAFI8Wc0ZS54KgGfhevgI=',
  'manifest.webmanifest': 'sha256-GCuiq2GLUOp9AipAKQKcLcIF8p68v4itY4ekm9uXaRo=',
  'css/base.css': 'sha256-7KzPgmrxR8jqlX7atJxCt0WQu8uIvYKtWprQwrY1Kds=',
  'css/components.css': 'sha256-YkMprhTCsuTL0fmZZryVx2WyQXUCOgNieRxM/JG+Oe4=',
  'css/food.css': 'sha256-c1/B4rcvZaXyvK1rBRK682bxVSjvvNyt5lWC/3RoAZQ=',
  'css/progress.css': 'sha256-ERijh2X1ImiaFaZBY8+qR4EfjR+E9088mYwcfogKrRE=',
  'css/settings.css': 'sha256-Ecdb9kPcpObVY3ZnKZEDXz3bOfaRyvJXj+bCxYUGmq4=',
  'css/today.css': 'sha256-ZhVOqvA+aPu+PnqrE5xwnRfMMzY7BOT5fY3l+UJfTsA=',
  'css/workouts.css': 'sha256-4haunequhEwzslq3vZoj+UCJGD1/Uy4ijwOI21VSFpg=',
  'icons/apple-touch-icon.png': 'sha256-3/k0pP/kofzZmGrhsc03UuIgJCCjBf6R6vlSroJk9To=',
  'icons/favicon.png': 'sha256-V9t/G0Um04zisyJRy2MJNfA20iikLiexNGJ5IsqYhVU=',
  'icons/icon-192.png': 'sha256-+j/RUlgkNUzukPH5+/bTM+xdtrpJLXp3WBHLPFpLHI0=',
  'icons/icon-512.png': 'sha256-PuYCcGkQbjehry61r+q0dvvx9ZWqbpfW1Zin10ME1HE=',
  'icons/icon-maskable-512.png': 'sha256-7M6PMKUJNSAfEKZ83hk89MK+dzjg+REMF6f685T8HfU=',
  'js/app.js': 'sha256-f5Owby0OC+IUw2f2tQ24PTI2qw+5Co/bF2knjLP9Fz8=',
  'js/backup.js': 'sha256-XYbGHHmBPmp72G/cxX0DWAgD+CDoqTz8H4ibQYEGnHQ=',
  'js/charts.js': 'sha256-jjcMhjDyDKk4jlT5fBxkD/jPSWDTB1X65oD/C4diP+c=',
  'js/dates.js': 'sha256-qnfVpY8EOX053KIDgFUz+rSry1rVCoZZn62ynhb2XeI=',
  'js/db.js': 'sha256-LSGTWAkXFYnlSND5+tJass4PO3JvpAR140BBJTsEGc4=',
  'js/food.js': 'sha256-R3riZmzecsQcFgEYGp9iN4RMiHBlDHYlMwdRk2VRk58=',
  'js/habits.js': 'sha256-mwEmM5EFS4JG7kAjwk/mBWvr2O+ye+Zc8ST2ZNtYyJU=',
  'js/icons.js': 'sha256-Vmhv3Wd2d5NjgHqUbEZU9AuC8GUyOkBkWzYfIuwUIyg=',
  'js/progress.js': 'sha256-tTLaIkxh3E4MgHIRq1zeh+U1droQiS6WKVQeO9+O94M=',
  'js/pwa.js': 'sha256-FF2r9dBciM0hmA3ncPQ47R2kW/1yCCZg9xbWwnfvwPQ=',
  'js/rest-timer.js': 'sha256-z2XmlnbgaHoyG5RanxNbW5UJDYaP+nwT/CVCLj33Kdg=',
  'js/router.js': 'sha256-MfM0iBDqGd/sRdfXWKcBJ+sIdDXm7JgekFHYPWakBgA=',
  'js/schema.js': 'sha256-JFet8vqFhE7ciGWFkY0FBz3oMXLuUk4/XkqoPbHpFiE=',
  'js/targets.js': 'sha256-Uqcnq4w9xJ3COh4VgzH71swlf8I1GdHwMmfhUgLUQnA=',
  'js/totals.js': 'sha256-SovtKH1MF66YoJmHUysHLT1i1/CA+MCTb8ZDF7dHfeE=',
  'js/ui.js': 'sha256-orDp/g8W3r8XOGda8v3xQ4PNy6iedz6ffTZlwvmw3kU=',
  'js/views/export-backup.js': 'sha256-rnozRwxSCnxVZ7WiXCWI5FShlHgqD26HtnCW7gqXg2k=',
  'js/views/food-entry.js': 'sha256-jg1FwslREzCcrBrMWISwQ2+qD3OAj82Pj9vkaQM9Cm4=',
  'js/views/food-history.js': 'sha256-oAPTBRqHbXH6ZCKtAw8X0vor4ZwgMPkoTC+rbhW/rFU=',
  'js/views/food-rows.js': 'sha256-oFiwuqGe9K+zs3h5zDBw4aBXR9/Oz2GpaTm4drOvbsc=',
  'js/views/food.js': 'sha256-6Un2Tx1tUY2yzqIjBOamT47U3z9GLeJ3Fuv2e8CjfOI=',
  'js/views/progress-calendar.js': 'sha256-ewtyJL2mk4M+ag4KiE4RKGaL0BDGCIVJHuVQ4T6PYz0=',
  'js/views/progress-charts.js': 'sha256-hwTITnUYNxuLXatpv7tRkGIBzKHHAF0PS4a8bEjk9Dw=',
  'js/views/progress.js': 'sha256-kKp21DnbTuwZZ/OgVCX9k6JwRSkq1JcBhxXTToR9EgU=',
  'js/views/settings.js': 'sha256-TMlmZPvNwbzA2YunnY/oCPzXd6V3ni0AsmHg5jE08II=',
  'js/views/today-sheets.js': 'sha256-6Yh3Z+Boceun5P2Z3PG+f5oQp1DN0il34Ya7QyjH4RQ=',
  'js/views/today.js': 'sha256-zvPwSgLR3T9SDTnZjJDKn9+ke2oASs0TeeCD5zILYjI=',
  'js/views/weigh-in-sheet.js': 'sha256-NLm3SVDNrP0szOhXnzweg8R+EG1yXhf3LBwR1geVlYs=',
  'js/views/workouts-history.js': 'sha256-AVtDDkMuu5yXRC0tTFZ9g6jUYl3hFMaZmBpN3w3q8cU=',
  'js/views/workouts-library.js': 'sha256-07CxNvXaN792+kvB1EONgQ7ZctoZTCUZsk+rggImgps=',
  'js/views/workouts-log.js': 'sha256-l0ewOOP5gou0sbdsIPaIRFGXTfkt7bKeyCxp5DuJ50g=',
  'js/views/workouts-shared.js': 'sha256-xUcB7IEL396N1zZ1iKsAfObEHkHhdOKxPM2cHQO3h60=',
  'js/views/workouts.js': 'sha256-Gs+detLMU+m/1Ss7MTMEj7kvBnckvd+L0OB6wnuLAew=',
  'js/workout-seed.js': 'sha256-1I7qYYziEZsDiHyAgS4m/X6ZKVYcbQFRcac47Vs5NLo=',
  'js/workouts.js': 'sha256-GBZH1UWMgPVcpF/cUUMLa1f2KG3WYHlpUkBDg7IelxU=',
};
// END GENERATED

const PREFIX = 'rep-and-plate-';
const CACHE = PREFIX + VERSION;

self.addEventListener('install', (event) => {
  // If one file fails to load or match, the install fails, the old version keeps
  // running, and the browser tries again on a later launch.
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(Object.entries(FILES).map(([path, integrity]) => new Request(path, { cache: 'reload', integrity })));
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // Other sites on the same github.io address share this storage: touch only our own.
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith(PREFIX) && name !== CACHE).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

// Sent by js/pwa.js when it is a safe moment to switch.
self.addEventListener('message', (event) => {
  if (event.data === 'activate') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request.mode === 'navigate' ? 'index.html' : request, { ignoreSearch: true });
    return cached ?? fetch(request);
  })());
});
