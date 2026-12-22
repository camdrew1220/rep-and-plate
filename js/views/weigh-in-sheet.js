// The sheet that logs, corrects or deletes a weight.

import * as db from '../db.js';
import { formatDay } from '../dates.js';
import { formatNumber, h, numberInput, parseNumber, sheet, toast, trySave } from '../ui.js';

const LIMITS = { min: 50, max: 700 };

/**
 * Opens the weigh-in sheet for a day. `entry` is that day's weigh-in, if any, and
 * `previous` an earlier one to show as a hint. Call it straight from a tap, so that
 * iOS shows the keypad.
 */
export function openWeighIn({ day, entry = null, previous = null, onSaved }) {
  const input = numberInput({
    value: entry?.pounds ?? null, decimals: true, placeholder: previous ? String(previous.pounds) : '0', class: 'input today-big-input',
  });
  const error = h('p', { class: 'today-error', role: 'alert', hidden: true }, `Enter a weight from ${LIMITS.min} to ${LIMITS.max} pounds.`);
  input.addEventListener('input', () => (error.hidden = true));
  const save = async (event) => {
    event.preventDefault();
    const pounds = parseNumber(input.value);
    if (pounds == null || pounds < LIMITS.min || pounds > LIMITS.max) {
      error.hidden = false;
      input.focus();
      return;
    }
    const record = { ...entry, date: day, pounds: Math.round(pounds * 10) / 10 };
    if (!(await trySave(() => db.put('weighIns', record)))) return;
    close();
    toast(`${formatNumber(record.pounds)} lb logged`);
    onSaved?.(record);
  };
  const remove = async () => {
    if (!(await trySave(() => db.remove('weighIns', day)))) return;
    close();
    toast('Weigh-in deleted', { label: 'Undo', run: () => trySave(() => db.put('weighIns', entry)) });
  };
  const { close } = sheet({
    title: 'Weigh-in',
    focus: input,
    body: h('form', { class: 'today-form', novalidate: true, onsubmit: save },
      h('label', { class: 'field' }, h('span', {}, `Weight in pounds, ${formatDay(day)}`), input),
      error,
      previous && h('p', { class: 'muted small' }, `Last: ${formatNumber(previous.pounds)} lb, ${formatDay(previous.date)}`),
      h('button', { type: 'submit', class: 'btn btn-primary btn-block' }, 'Save'),
      entry && h('button', { type: 'button', class: 'btn btn-block row-danger', onclick: remove }, 'Delete weigh-in')),
  });
}
