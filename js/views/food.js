// The Food tab: one day's entries. Addresses: #/food, #/food?day=2026-12-20, #/food/history.
// "add=meal" or "add=snack" in the query also opens the add form.

import * as db from '../db.js';
import { addDays, formatDay, isDayKey } from '../dates.js';
import { GROUP_LABELS, groupByType } from '../food.js';
import { foodTotals } from '../totals.js';
import { navigate } from '../router.js';
import { emptyState, formatNumber, h, pageHeader } from '../ui.js';
import { icon } from '../icons.js';
import { openAddFood } from './food-entry.js';
import { mountHistory } from './food-history.js';
import { entryRow, totalsText } from './food-rows.js';

/** Arrows to the days around this one, and a date picker behind the day's name. */
function dayPicker(day, today) {
  // Replaces the address, so going back leaves the tab instead of stepping through days.
  const go = (to) => navigate(to >= today ? '/food' : `/food?day=${to}`, { replace: true });
  const picker = h('input', {
    type: 'date', value: day, max: today, 'aria-label': 'Choose a day',
    onclick: () => {
      try {
        picker.showPicker(); // laptops otherwise open it only from the small calendar icon
      } catch { /* the browser opens it by itself */ }
    },
    onchange: () => go(isDayKey(picker.value) ? picker.value : today),
  });
  return h('div', { class: 'food-day' },
    h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Previous day', onclick: () => go(addDays(day, -1)) }, icon('back')),
    h('div', { class: 'food-day-name' }, icon('calendar', 20), h('h2', {}, formatDay(day, today)), picker),
    h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Next day', disabled: day === today, onclick: () => go(addDays(day, 1)) }, icon('forward')));
}

/** Calories and protein against the day's targets. Made once and updated, so the bars move smoothly. */
function summary(targets) {
  const line = (key, label, unit) => {
    const value = h('span', { class: 'number' });
    const bar = h('div', { class: `meter meter-${key}` }, h('i'));
    return {
      node: h('div', {}, h('div', { class: 'food-summary-line' }, h('span', {}, label),
        h('span', {}, value, h('span', { class: 'muted' }, ` of ${formatNumber(targets[key])} ${unit}`))), bar),
      update(total) {
        value.textContent = formatNumber(total);
        bar.style.setProperty('--value', total / targets[key]);
      },
    };
  };
  const calories = line('calories', 'Calories', 'cal');
  const protein = line('protein', 'Protein', 'g');
  return {
    node: h('div', { class: 'card food-summary' }, calories.node, protein.node),
    update(totals) {
      calories.update(totals.calories);
      protein.update(totals.protein);
    },
  };
}

async function mountDay(page, { query, today, signal }) {
  const asked = query.get('day');
  const day = isDayKey(asked) && asked < today ? asked : today;
  let entries = [];
  const totals = summary(await db.getTargets(day));
  const groups = h('div');
  const add = (type) => openAddFood({ type, date: day, dayEntries: entries });

  async function load() {
    entries = await db.getRange('food', day);
    totals.update(foodTotals(entries));
    groups.replaceChildren(...groupByType(entries).map((group) =>
      h('section', { class: 'section' },
        h('div', { class: 'food-group-head' },
          h('div', {}, h('h2', {}, GROUP_LABELS[group.type]), h('span', { class: 'small muted' }, totalsText(group.totals))),
          h('button', {
            type: 'button', class: 'icon-btn', 'aria-label': `Add to ${GROUP_LABELS[group.type].toLowerCase()}`, onclick: () => add(group.type),
          }, icon('plus'))),
        h('div', { class: 'card list' }, group.entries.map((entry) => entryRow(entry))))));
    if (!entries.length) {
      groups.append(emptyState('food', day === today ? 'Nothing logged yet' : 'Nothing logged this day',
        'Foods you have logged before come up as you type, with their numbers.'));
    }
  }

  await load();
  page.append(
    pageHeader('Food', h('a', { class: 'btn', href: '#/food/history' }, icon('search', 20), 'History')),
    dayPicker(day, today),
    totals.node,
    h('div', { class: 'food-add' },
      h('button', { type: 'button', class: 'btn btn-primary', onclick: () => add('meal') }, icon('plus', 20), 'Add meal'),
      h('button', { type: 'button', class: 'btn btn-primary', onclick: () => add('snack') }, icon('plus', 20), 'Add snack')),
    groups);
  db.onChange((stores) => stores.includes('food') && load(), { signal });

  if (['meal', 'snack'].includes(query.get('add'))) {
    // Out of the address first, so a redraw or reload does not open the form again.
    history.replaceState(null, '', day === today ? '#/food' : `#/food?day=${day}`);
    // Once the page is on screen, because the router closes open sheets when it changes page.
    setTimeout(() => signal.aborted || add(query.get('add')));
  }
}

export default {
  id: 'food',
  title: 'Food',
  mount: (page, context) => (context.path[0] === 'history' ? mountHistory(page, context) : mountDay(page, context)),
};
