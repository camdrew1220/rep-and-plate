// Service worker: keeps a full copy of the app so it opens offline.
// Every file is checked against its hash, so an update is never a mix of old and new.

// BEGIN GENERATED (node tools/stamp-sw.mjs)
const VERSION = '818f2e67';
const FILES = {
  'index.html': 'sha256-Kbh0PxYOR3c81eLia+8GRYSAFI8Wc0ZS54KgGfhevgI=',
  'manifest.webmanifest': 'sha256-GCuiq2GLUOp9AipAKQKcLcIF8p68v4itY4ekm9uXaRo=',
  'css/base.css': 'sha256-h7rtUN2Sxi/Fg9Z19H3fgm76NO+TyMHuZr90DtvZ4pY=',
  'css/components.css': 'sha256-FukHm7eqkqGPvNytIX93MAEbGRzVP0EsBZWXdYK6TZ4=',
  'css/food.css': 'sha256-C3h5wuWmE2ftQ0J+B9IqvtxUlYqZ+7KQj3dbSfaHajw=',
  'css/progress.css': 'sha256-Hy/SUxdaLPlfY66sBL1mgcb3swKnwPsdLtN1EhwOwgk=',
  'css/settings.css': 'sha256-Ecdb9kPcpObVY3ZnKZEDXz3bOfaRyvJXj+bCxYUGmq4=',
  'css/today.css': 'sha256-4/oM4F/9nEFWAYWqfPtFLylqE7KGboBq+/EY5BLM1LQ=',
  'css/workouts.css': 'sha256-iOq/kwTLY5OIVWxOqLi/IoJRpc4djcTMxU8uNVGSjuM=',
  'icons/apple-touch-icon.png': 'sha256-3/k0pP/kofzZmGrhsc03UuIgJCCjBf6R6vlSroJk9To=',
  'icons/favicon.png': 'sha256-V9t/G0Um04zisyJRy2MJNfA20iikLiexNGJ5IsqYhVU=',
  'icons/icon-192.png': 'sha256-+j/RUlgkNUzukPH5+/bTM+xdtrpJLXp3WBHLPFpLHI0=',
  'icons/icon-512.png': 'sha256-PuYCcGkQbjehry61r+q0dvvx9ZWqbpfW1Zin10ME1HE=',
  'icons/icon-maskable-512.png': 'sha256-7M6PMKUJNSAfEKZ83hk89MK+dzjg+REMF6f685T8HfU=',
  'js/app.js': 'sha256-f5Owby0OC+IUw2f2tQ24PTI2qw+5Co/bF2knjLP9Fz8=',
  'js/backup.js': 'sha256-XYbGHHmBPmp72G/cxX0DWAgD+CDoqTz8H4ibQYEGnHQ=',
  'js/dates.js': 'sha256-qnfVpY8EOX053KIDgFUz+rSry1rVCoZZn62ynhb2XeI=',
  'js/db.js': 'sha256-LSGTWAkXFYnlSND5+tJass4PO3JvpAR140BBJTsEGc4=',
  'js/icons.js': 'sha256-Vmhv3Wd2d5NjgHqUbEZU9AuC8GUyOkBkWzYfIuwUIyg=',
  'js/pwa.js': 'sha256-Gjrs9NaK3ITDR1RV9tiFk+9aZtO9QAzOmowAxiayywE=',
  'js/rest-timer.js': 'sha256-z2XmlnbgaHoyG5RanxNbW5UJDYaP+nwT/CVCLj33Kdg=',
  'js/router.js': 'sha256-D0Ufi90zAPcV/NoSA/0Ah7/hzj93vDFsQA3sfma0cYQ=',
  'js/schema.js': 'sha256-JFet8vqFhE7ciGWFkY0FBz3oMXLuUk4/XkqoPbHpFiE=',
  'js/targets.js': 'sha256-Uqcnq4w9xJ3COh4VgzH71swlf8I1GdHwMmfhUgLUQnA=',
  'js/totals.js': 'sha256-SovtKH1MF66YoJmHUysHLT1i1/CA+MCTb8ZDF7dHfeE=',
  'js/ui.js': 'sha256-ACyZHrB00DpOtNrnPxfTl9/757+NNH/skLFqcyzGu1E=',
  'js/views/food.js': 'sha256-oiICxbo4TJ2FvKZlnDeqIETE1GG7PFLaL3vQq6xMuVg=',
  'js/views/progress.js': 'sha256-MyEjqmYrjSPIsyXnR7RqdeFGxmkRUBMIgMdzyovIGeU=',
  'js/views/settings.js': 'sha256-IUAHRFsg4EmsOqaU2yqgb30upkHe/1y0imhbhYpNaV8=',
  'js/views/today.js': 'sha256-bda86APOloxdoBAC2NAMzydZ2ykfUd9tGrQiBL5cb7M=',
  'js/views/workouts-history.js': 'sha256-XM+o8jb1NE1mezVMOwfeAGaGs8pu3QkVnv1t5DzZuXI=',
  'js/views/workouts-library.js': 'sha256-HESZ5b18XSZr8k4TDaAA+cSuPxGpOfNvgJBUXRTiWfU=',
  'js/views/workouts-log.js': 'sha256-4Y/aCWBkNa6N2+RxvKWKRuMcS9GtQ8adWFT/DS44S1g=',
  'js/views/workouts-shared.js': 'sha256-qhlhUMyrJeW+5Y4fNTnAJb7d+w80BijgI+SqUEr/lhU=',
  'js/views/workouts.js': 'sha256-mUAM+RwtP7qesIQTJp5ebw3GPQoSATLV0XM0if0STPs=',
  'js/workout-seed.js': 'sha256-1I7qYYziEZsDiHyAgS4m/X6ZKVYcbQFRcac47Vs5NLo=',
  'js/workouts.js': 'sha256-ZiSqSKzLb+fgJJXPaMbtIL43NAx7HOr/dT9a8GTp01I=',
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
