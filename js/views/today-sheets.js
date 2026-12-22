// The sleep, water and log workout sheets of the Today tab.

import * as db from '../db.js';
import { formatDay } from '../dates.js';
import { sortTemplates } from '../workouts.js';
import { formatNumber, h, numberInput, parseNumber, sheet, trySave } from '../ui.js';
import { icon } from '../icons.js';

/** A message inside the sheet, because the iPhone keyboard would cover a toast. */
const errorText = (text) => h('p', { class: 'today-error', role: 'alert', hidden: true }, text);

const COMMON_HOURS = [5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10, 10.5];

/** One tap on a common number of hours saves it. Any other half hour can be typed. */
export function openSleep({ day, entry = null }) {
  const save = async (hours) => {
    if (await trySave(() => db.put('sleep', { ...entry, date: day, hours }))) close();
  };
  const other = numberInput({
    value: entry && !COMMON_HOURS.includes(entry.hours) ? entry.hours : null, decimals: true, placeholder: 'Other', 'aria-label': 'Other hours',
  });
  const error = errorText('Enter hours from 0 to 24, in half hours.');
  other.addEventListener('input', () => (error.hidden = true));
  const saveOther = (event) => {
    event.preventDefault();
    const hours = parseNumber(other.value);
    if (hours == null || hours < 0 || hours > 24 || hours * 2 % 1 !== 0) error.hidden = false;
    else save(hours);
  };
  const remove = async () => {
    if (await trySave(() => db.remove('sleep', day))) close();
  };
  const { close } = sheet({
    title: 'Hours slept',
    body: [
      h('div', { class: 'today-hours' }, COMMON_HOURS.map((hours) =>
        h('button', { type: 'button', class: 'btn number', 'aria-pressed': String(entry?.hours === hours), onclick: () => save(hours) }, formatNumber(hours)))),
      h('form', { class: 'today-inline-form', novalidate: true, onsubmit: saveOther },
        other, h('button', { type: 'submit', class: 'btn btn-primary' }, 'Save')),
      error,
      entry && h('button', { type: 'button', class: 'btn btn-block row-danger', onclick: remove }, 'Clear sleep'),
    ],
  });
}

const timeOf = (log) => new Date(log.createdAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

/** A custom amount, and the day's water with a delete button on each. */
export function openWater({ logs, addWater }) {
  const input = numberInput({ decimals: true, placeholder: '0' });
  const error = errorText('Enter ounces from 1 to 300.');
  input.addEventListener('input', () => (error.hidden = true));
  const add = (event) => {
    event.preventDefault();
    const ounces = parseNumber(input.value);
    if (ounces == null || ounces < 1 || ounces > 300) {
      error.hidden = false;
      return;
    }
    close();
    addWater(Math.round(ounces * 10) / 10);
  };
  const list = h('div', { class: 'card list card-inset' }, [...logs].sort((a, b) => b.createdAt - a.createdAt).map((log) => {
    const row = h('div', { class: 'row' },
      h('span', { class: 'row-label' }, h('span', { class: 'number' }, formatNumber(log.ounces)), ' oz'),
      h('span', { class: 'row-unit small' }, timeOf(log)),
      h('button', {
        type: 'button', class: 'icon-btn row-danger', 'aria-label': `Delete ${formatNumber(log.ounces)} oz`,
        onclick: async () => {
          if (!(await trySave(() => db.remove('water', log.id)))) return;
          row.remove();
          list.hidden = !list.children.length;
        },
      }, icon('trash', 20)));
    return row;
  }));
  list.hidden = !logs.length;
  const { close } = sheet({
    title: 'Water',
    focus: input,
    body: [
      h('form', { novalidate: true, onsubmit: add }, h('label', { class: 'field' }, h('span', {}, 'Ounces'),
        h('div', { class: 'today-inline-form' }, input, h('button', { type: 'submit', class: 'btn btn-primary' }, 'Add')))),
      error,
      list,
    ],
  });
}

/** Picks what was done on an earlier day. Each choice opens the logging screen for that day. */
export function openLogWorkout({ day, templates }) {
  const choice = (id, name) => h('a', { class: 'row today-link', href: `#/workouts/start/${encodeURIComponent(id)}?day=${day}` },
    h('span', { class: 'row-label' }, name), icon('forward', 18));
  sheet({
    title: `Log workout for ${formatDay(day)}`,
    body: h('div', { class: 'card list card-inset' },
      sortTemplates(templates).map(({ id, name }) => choice(id, name)), choice('empty', 'Empty workout')),
  });
}
