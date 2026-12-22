// Page switching. Addresses look like #/food/history?type=dinner:
// the first part is the tab, the rest is up to that tab's view.

import { closeSheets, emptyState, h } from './ui.js';
import { icon } from './icons.js';
import { dayKey } from './dates.js';

let views = [];
let current = null; // { hash, tab, controller }
let latest = 0;

/** "#/food/history?type=dinner" → { tab: 'food', path: ['history'], query: URLSearchParams } */
export function parseHash(hash) {
  const [path, query = ''] = hash.replace(/^#\/?/, '').split('?');
  const [tab = '', ...rest] = path.split('/').filter(Boolean).map((part) => {
    try {
      return decodeURIComponent(part);
    } catch {
      return part;
    }
  });
  return { tab, path: rest, query: new URLSearchParams(query) };
}

/** Goes to an address such as "/food/history". `replace` leaves no step to go back to. */
export function navigate(address, { replace = false } = {}) {
  const hash = `#${address}`;
  if (hash === location.hash) return show();
  if (!replace) return void (location.hash = hash);
  history.replaceState(null, '', hash);
  return show();
}

/** Draws the current page again, keeping the scroll position. */
export const refresh = () => show({ keepScroll: true });

async function show({ keepScroll = false } = {}) {
  const turn = ++latest;
  // On iOS a tap on a link leaves the field focused, so finish its entry (and save it) first.
  document.activeElement?.blur();
  const route = parseHash(location.hash);
  const view = views.find(({ id }) => id === route.tab);
  if (!view) return navigate(`/${views[0].id}`, { replace: true });

  const controller = new AbortController();
  const page = h('div', { class: `page page-${view.id}` });
  try {
    await view.mount(page, { path: route.path, query: route.query, from: current?.tab, today: dayKey(), signal: controller.signal });
  } catch (error) {
    console.error(error);
    page.replaceChildren(emptyState('close', 'This page could not open', 'Your data is still saved. Close the app and open it again.'));
  }
  if (turn !== latest) return controller.abort(); // the user has already gone elsewhere

  current?.controller.abort();
  const moved = current?.hash !== location.hash;
  if (moved && current) closeSheets();
  current = { hash: location.hash, tab: view.id, controller };
  if (!keepScroll) page.classList.add('page-enter');
  document.querySelector('#app').replaceChildren(page);
  if (!keepScroll) window.scrollTo(0, 0);
  document.title = `${view.title} · Rep & Plate`;
  for (const link of document.querySelectorAll('.tab-bar a')) {
    if (link.dataset.tab === view.id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

/**
 * Starts routing. Each view is { id, title, mount(page, context) }. mount fills `page`
 * (it may be async) and gets { path, query, from, today, signal }. `from` is the tab shown before. `signal` aborts when the
 * page is left: pass it to onChange() and addEventListener so they stop by themselves.
 */
export function startRouter(tabViews) {
  views = tabViews;
  document.querySelector('.tab-bar').append(...views.map(({ id, title }) =>
    h('a', { href: `#/${id}`, 'data-tab': id }, icon(id, 26), h('span', {}, title))));
  window.addEventListener('hashchange', () => show());
  return show();
}
