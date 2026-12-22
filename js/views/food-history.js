// Food history: every past entry by day, with a type filter and a name search.

import * as db from '../db.js';
import { formatDay } from '../dates.js';
import { GROUP_LABELS, TYPE_LABELS, filterFoods, groupByDay } from '../food.js';
import { FOOD_TYPES } from '../schema.js';
import { emptyState, formatNumber, h, segmented } from '../ui.js';
import { icon } from '../icons.js';
import { entryRow, totalsText } from './food-rows.js';

const DAYS_AT_ONCE = 30;

export async function mountHistory(page, { query, today, signal }) {
  let entries = await db.getAll('food');
  let type = FOOD_TYPES.includes(query.get('type')) ? query.get('type') : null;
  let shownDays = DAYS_AT_ONCE;

  const search = h('input', {
    class: 'input food-search-input', type: 'search', value: query.get('q') ?? '', placeholder: 'Search by name', 'aria-label': 'Search by name',
    autocomplete: 'off', autocorrect: 'off', enterkeyhint: 'search',
    oninput: () => changeFilter(),
    onkeydown: (event) => event.key === 'Enter' && search.blur(),
  });
  const count = h('p', { class: 'section-note', role: 'status' });
  const results = h('div');

  /** Keeps the filter in the address, so a reload shows the same list. */
  function changeFilter() {
    shownDays = DAYS_AT_ONCE;
    const params = new URLSearchParams();
    if (type) params.set('type', type);
    if (search.value.trim()) params.set('q', search.value.trim());
    history.replaceState(null, '', `#/food/history${params.size ? `?${params}` : ''}`);
    draw();
  }

  function draw() {
    const found = filterFoods(entries, { type, text: search.value });
    const days = groupByDay(found);
    count.hidden = !found.length;
    count.textContent = `${formatNumber(found.length)} ${found.length === 1 ? 'entry' : 'entries'}`;
    if (!found.length) {
      results.replaceChildren(entries.length
        ? emptyState('search', 'Nothing found', 'Try a shorter name or another type.')
        : emptyState('food', 'No history yet', 'Meals and snacks you add will be listed here.'));
      return;
    }
    results.replaceChildren(...days.slice(0, shownDays).map((day) =>
      h('section', { class: 'section' },
        h('div', { class: 'food-group-head' }, h('h2', {}, formatDay(day.date, today)), h('span', { class: 'small muted' }, totalsText(day.totals))),
        h('div', { class: 'card list' }, day.entries.map((entry) => entryRow(entry, TYPE_LABELS[entry.type]))))));
    if (days.length > shownDays) {
      results.append(h('button', {
        type: 'button', class: 'btn btn-block food-more', onclick: () => { shownDays += DAYS_AT_ONCE; draw(); },
      }, 'Show earlier days'));
    }
  }

  page.append(
    h('header', { class: 'page-header food-history-header' },
      h('a', { class: 'icon-btn', href: '#/food', 'aria-label': 'Back to Food' }, icon('back')), h('h1', {}, 'History')),
    h('div', { class: 'food-filters' },
      h('div', { class: 'food-search' }, icon('search', 20), search),
      segmented({
        label: 'Type', value: type, options: [[null, 'All'], ...FOOD_TYPES.map((option) => [option, GROUP_LABELS[option]])],
        onChange: (option) => { type = option; changeFilter(); },
      })),
    count, results);
  draw();

  db.onChange(async (stores) => {
    if (!stores.includes('food')) return;
    entries = await db.getAll('food');
    draw();
  }, { signal });
}
