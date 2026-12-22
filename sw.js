// Service worker: keeps a full copy of the app so it opens offline.
// Every file is checked against its hash, so an update is never a mix of old and new.

// BEGIN GENERATED (node tools/stamp-sw.mjs)
const VERSION = 'abeaad13';
const FILES = {
  'index.html': 'sha256-Kbh0PxYOR3c81eLia+8GRYSAFI8Wc0ZS54KgGfhevgI=',
  'manifest.webmanifest': 'sha256-GCuiq2GLUOp9AipAKQKcLcIF8p68v4itY4ekm9uXaRo=',
  'css/base.css': 'sha256-h7rtUN2Sxi/Fg9Z19H3fgm76NO+TyMHuZr90DtvZ4pY=',
  'css/components.css': 'sha256-FukHm7eqkqGPvNytIX93MAEbGRzVP0EsBZWXdYK6TZ4=',
  'css/food.css': 'sha256-VGcxBej169H87VTEwNZ26wW37u/CgbF2j3hud900G3I=',
  'css/progress.css': 'sha256-BA2b3xvKdwq0dQexhighj4lCyTzGSQwGvuHiwuuxGkg=',
  'css/settings.css': 'sha256-Ecdb9kPcpObVY3ZnKZEDXz3bOfaRyvJXj+bCxYUGmq4=',
  'css/today.css': 'sha256-IvPGVl878kGaP7MrniwnWxLTrqYJZhGhmNyeZUxZrPk=',
  'css/workouts.css': 'sha256-Z/1VgDLXDrRYhHnYaPl7GuEIU4cwutqX9TPc4wxpoFc=',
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
  'js/habits.js': 'sha256-k+sh6HltoFFY63cc7pTya6RbdNYND653hyCUv6vddGQ=',
  'js/icons.js': 'sha256-Vmhv3Wd2d5NjgHqUbEZU9AuC8GUyOkBkWzYfIuwUIyg=',
  'js/progress.js': 'sha256-Ri16t27959dFW/jTQ6ec/v+HJEjVDAcUYYiseY3G9uE=',
  'js/pwa.js': 'sha256-Gjrs9NaK3ITDR1RV9tiFk+9aZtO9QAzOmowAxiayywE=',
  'js/rest-timer.js': 'sha256-z2XmlnbgaHoyG5RanxNbW5UJDYaP+nwT/CVCLj33Kdg=',
  'js/router.js': 'sha256-D0Ufi90zAPcV/NoSA/0Ah7/hzj93vDFsQA3sfma0cYQ=',
  'js/schema.js': 'sha256-JFet8vqFhE7ciGWFkY0FBz3oMXLuUk4/XkqoPbHpFiE=',
  'js/targets.js': 'sha256-Uqcnq4w9xJ3COh4VgzH71swlf8I1GdHwMmfhUgLUQnA=',
  'js/totals.js': 'sha256-SovtKH1MF66YoJmHUysHLT1i1/CA+MCTb8ZDF7dHfeE=',
  'js/ui.js': 'sha256-WhqkxIvPn9A3o6dnjLWuxNrHl9FLif0V6SOBgaTsxy4=',
  'js/views/food-entry.js': 'sha256-jg1FwslREzCcrBrMWISwQ2+qD3OAj82Pj9vkaQM9Cm4=',
  'js/views/food-history.js': 'sha256-hlrd8Fs5p2f4aspWhNbNsju1YPvVkQTH/XH8PogbokQ=',
  'js/views/food-rows.js': 'sha256-oFiwuqGe9K+zs3h5zDBw4aBXR9/Oz2GpaTm4drOvbsc=',
  'js/views/food.js': 'sha256-6Un2Tx1tUY2yzqIjBOamT47U3z9GLeJ3Fuv2e8CjfOI=',
  'js/views/progress-charts.js': 'sha256-hwTITnUYNxuLXatpv7tRkGIBzKHHAF0PS4a8bEjk9Dw=',
  'js/views/progress.js': 'sha256-OmyV1ky2kGHvko85OaIwaG3KKJFGcLKyKcDJ3l6gVrA=',
  'js/views/settings.js': 'sha256-Z1cUkLGySKa6aRYiistpB5b2MgLskUJe8h0c7xVh56I=',
  'js/views/today-sheets.js': 'sha256-SSBwi5z7AdacLKGZMu+R9Cdef3OdeQ8MUp5X0s6+gi0=',
  'js/views/today.js': 'sha256-bILYpb++Lnmrqzo4zjM3qKpLdUqTQFSj0zSADJwnOKQ=',
  'js/views/weigh-in-sheet.js': 'sha256-NLm3SVDNrP0szOhXnzweg8R+EG1yXhf3LBwR1geVlYs=',
  'js/views/workouts-history.js': 'sha256-jDMj8NLImW9rK1KNzGbwH6+fXhmLekKiQ4BbuQE4xAA=',
  'js/views/workouts-library.js': 'sha256-FrVtnITg9AYAZ5VSW2m8f3VqFs5KmL75R0foTMDkG/o=',
  'js/views/workouts-log.js': 'sha256-hHc5dM7KEijihfE+cgceVElSrkRY0/Fup+xuOBBwKzs=',
  'js/views/workouts-shared.js': 'sha256-qhlhUMyrJeW+5Y4fNTnAJb7d+w80BijgI+SqUEr/lhU=',
  'js/views/workouts.js': 'sha256-3f5T060XHXUutU79jHPGfO9irsiwD8hdGNVBq9CxNCg=',
  'js/workout-seed.js': 'sha256-1I7qYYziEZsDiHyAgS4m/X6ZKVYcbQFRcac47Vs5NLo=',
  'js/workouts.js': 'sha256-yLO7K6q7jk9sJgTtPgwzkFhKV2CJvj/hzl1u4QNC/To=',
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
