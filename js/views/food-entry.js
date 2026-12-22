// The sheet that adds or edits a food entry. Other screens can open it too.

import * as db from '../db.js';
import { dayKey, formatDay } from '../dates.js';
import { MEAL_TYPES, TYPE_LABELS, checkEntry, defaultMealType, suggestFoods } from '../food.js';
import { FOOD_TYPES } from '../schema.js';
import { formatNumber, h, numberInput, parseNumber, segmented, sheet, toast } from '../ui.js';
import { icon } from '../icons.js';

const field = (label, input) => h('label', { class: 'field' }, h('span', {}, label), input);

/**
 * Adds an entry. `type` is 'meal' (breakfast, lunch or dinner, picked in the sheet) or one of
 * FOOD_TYPES. `dayEntries` are the day's entries, used to guess the meal on an earlier day.
 * Call it directly from a tap, or iOS will not show the keyboard.
 */
export function openAddFood({ type = 'meal', date = dayKey(), dayEntries = [] } = {}) {
  const isSnack = type === 'snack';
  const start = type === 'meal'
    ? defaultMealType({ day: date, today: dayKey(), hour: new Date().getHours(), entries: dayEntries })
    : type;
  return openEntry({
    title: isSnack ? 'Add snack' : 'Add meal',
    types: isSnack ? [] : MEAL_TYPES,
    values: { type: start, date, name: '', calories: null, protein: null },
    shownDay: date,
  });
}

export const openEditFood = (entry) => openEntry({ title: 'Edit entry', types: FOOD_TYPES, values: entry, existing: entry, shownDay: entry.date });

function openEntry({ title, types, values, existing, shownDay }) {
  let { type } = values;
  let past = [];
  let suggesting = !existing;

  const suggestions = h('div', { class: 'card list card-inset food-suggestions', role: 'group', 'aria-label': 'Past entries', hidden: true });
  const error = h('p', { class: 'food-error', role: 'alert', hidden: true });
  const name = h('input', {
    class: 'input', type: 'text', value: values.name, placeholder: 'What did you eat?', autocomplete: 'off', enterkeyhint: 'next', maxlength: 120,
    oninput: () => { suggesting = true; showSuggestions(); },
    onkeydown: (event) => {
      if (event.key !== 'Enter' || event.isComposing) return;
      event.preventDefault();
      calories.focus();
    },
  });
  const stopSuggesting = () => { suggesting = false; showSuggestions(); };
  const calories = numberInput({ value: values.calories, placeholder: '0', onfocus: stopSuggesting });
  const protein = numberInput({ value: values.protein, decimals: true, placeholder: '0', onfocus: stopSuggesting });
  const date = h('input', { class: 'input food-date', type: 'date', value: values.date, max: dayKey(), required: true });
  const inputs = { name, calories, protein, date };
  const submit = h('button', { type: 'submit', class: 'btn btn-primary btn-block' }, existing ? 'Save changes' : 'Add');

  function pick(food) {
    name.value = food.name;
    calories.value = String(food.calories);
    protein.value = String(food.protein);
    error.hidden = true;
    stopSuggesting();
    document.activeElement?.blur(); // puts the keyboard away, so the Add button is in view
  }

  function showSuggestions() {
    const foods = suggesting ? suggestFoods(past, { text: name.value, type, today: dayKey() }) : [];
    suggestions.hidden = !foods.length;
    suggestions.replaceChildren(...foods.map((food) =>
      h('button', { type: 'button', class: 'row', onclick: () => pick(food) },
        h('span', { class: 'row-label' }, food.name),
        h('span', { class: 'small muted food-suggestion-numbers' }, `${formatNumber(food.calories)} cal · ${formatNumber(food.protein)} g`))));
  }

  async function save(event) {
    event.preventDefault();
    if (submit.disabled) return;
    const result = checkEntry({
      name: name.value, type, date: date.value, calories: parseNumber(calories.value),
      protein: protein.value.trim() === '' ? 0 : parseNumber(protein.value),
    }, dayKey());
    if (result.error) return showError(result.error, inputs[result.field]);
    submit.disabled = true;
    try {
      await db.put('food', { ...existing, ...result.entry });
    } catch (problem) {
      console.error(problem);
      submit.disabled = false;
      return showError('That was not saved. Try again.');
    }
    close();
    if (result.entry.date !== shownDay) toast(`${existing ? 'Moved' : 'Added'} to ${formatDay(result.entry.date)}`);
  }

  // Shown in the sheet, because the keyboard would cover a toast.
  function showError(message, input) {
    error.textContent = message;
    error.hidden = false;
    input?.focus();
  }

  async function remove() {
    try {
      await db.remove('food', existing.id);
    } catch (problem) {
      console.error(problem);
      return showError('That was not deleted. Try again.');
    }
    close();
    toast(`Deleted ${existing.name.length > 24 ? `${existing.name.slice(0, 23).trim()}…` : existing.name}`, {
      label: 'Undo',
      run: () => db.put('food', existing).catch((problem) => {
        console.error(problem);
        toast('That was not restored. Try again.');
      }),
    });
  }

  const { close, closed } = sheet({
    title,
    focus: existing ? null : name,
    body: h('form', { class: 'food-form', novalidate: true, onsubmit: save },
      types.length > 0 && segmented({
        label: 'Type', value: type, options: types.map((option) => [option, TYPE_LABELS[option]]),
        onChange: (option) => { type = option; showSuggestions(); },
      }),
      field('Name', name),
      suggestions,
      h('div', { class: 'food-numbers' }, field('Calories', calories), field('Protein (g)', protein)),
      field('Day', date),
      error,
      submit,
      existing && h('button', { type: 'button', class: 'btn btn-block food-delete', onclick: remove }, icon('trash', 20), 'Delete')),
  });

  // After opening, because iOS only shows the keyboard while still handling the tap.
  db.getAll('food').then((entries) => {
    past = entries;
    showSuggestions();
  }, console.error);
  return closed;
}
