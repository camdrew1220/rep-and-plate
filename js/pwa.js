// Offline support and updates. sw.js does the caching.

import { isBusy } from './ui.js';

const CACHE_PREFIX = 'rep-and-plate-';
let registration = null;

/** True when opened from the home screen. */
export const isInstalled = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

/** True in Safari on an iPhone, where data logged now would not carry over to the home screen app. */
export const needsInstall = () => navigator.standalone === false;

/** The version running from the cache, such as "3f9a1c2e", or null when not cached yet. */
export async function installedVersion() {
  if (!('caches' in window) || !navigator.serviceWorker?.controller) return null;
  const names = (await caches.keys()).filter((name) => name.startsWith(CACHE_PREFIX));
  return names[0]?.slice(CACHE_PREFIX.length) ?? null;
}

/** Switches to a downloaded update when nothing is being typed. The page then reloads. */
function applyUpdate() {
  if (registration?.waiting && !isBusy()) registration.waiting.postMessage('activate');
}

/**
 * Starts the service worker. A new version downloads in the background and takes over
 * the next time the app is opened or brought back to the front.
 */
export async function startPwa() {
  if (!('serviceWorker' in navigator)) return;
  // While developing, cached files would hide edits. Add ?sw to test offline use.
  const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
  if (isLocal && !new URLSearchParams(location.search).has('sw')) return;

  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return; // first install: nothing to replace
    reloading = true;
    location.reload();
  });
  try {
    registration = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
  } catch (error) {
    console.warn('Offline support is not available', error);
    return;
  }
  applyUpdate();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    applyUpdate();
    registration.update().catch(() => {}); // offline is fine
  });
  // Ask the browser not to clear the data when the phone runs low on space.
  navigator.storage?.persist?.().catch(() => {});
}
