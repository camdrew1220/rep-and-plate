// Pieces used by several Workouts pages.

import * as db from '../db.js';
import { h, segmented, sheet, toast } from '../ui.js';
import { icon } from '../icons.js';
import { KIND_NAMES } from '../workouts.js';

const GROUPS = ['Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Cardio', 'Other'];

/** Runs a save and says so if it fails. Resolves true when it worked. */
export async function attempt(work) {
  try {
    await work();
    return true;
  } catch (error) {
    console.error(error);
    toast('That was not saved. Try again.');
    return false;
  }
}

let queue = Promise.resolve();
/** Saves one after another, so the latest change always wins. */
export const saveInTurn = (work) => (queue = queue.then(() => attempt(work)));
/** Resolves when earlier changes are saved, so a page never opens with old data. */
export const saved = () => queue;

/** Header of a page below the tab's first page, with a way back. */
export const subHeader = (title, back, action) => h('header', { class: 'page-header workouts-header' },
  h('a', { class: 'icon-btn', href: `#${back}`, 'aria-label': 'Back' }, icon('back')), h('h1', {}, title), action);

export const section = (title, ...content) => h('section', { class: 'section' }, h('h2', { class: 'section-title' }, title), content);

/** A row that opens a page: title, small second line, arrow. */
export const linkRow = (address, title, detail) => h('a', { class: 'row workouts-link', href: `#${address}` },
  h('span', { class: 'row-label' }, title, detail && h('span', { class: 'workouts-detail' }, detail)), icon('forward', 18));

export const buttonRow = (iconName, label, onclick, extra = '') =>
  h('button', { type: 'button', class: `row row-button ${extra}`, onclick }, icon(iconName, 22), h('span', { class: 'row-label' }, label));

/** A sheet of actions: [[icon, label, run, isDanger], …]. */
export const menuSheet = (title, actions) => sheet({
  title,
  body: (close) => h('div', { class: 'card list card-inset' }, actions.filter(Boolean).map(([iconName, label, run, isDanger]) =>
    buttonRow(iconName, label, () => { close(); run(); }, isDanger ? 'row-danger' : ''))),
});

/** The menu entries that move or remove item `index` of `list`. `changed` runs afterwards. */
export const listActions = (list, index, changed) => {
  const move = (to) => () => {
    list.splice(to, 0, ...list.splice(index, 1));
    changed();
  };
  return [
    index > 0 && ['up', 'Move up', move(index - 1)],
    index < list.length - 1 && ['down', 'Move down', move(index + 1)],
    ['trash', 'Remove', () => {
      const [removed] = list.splice(index, 1);
      changed();
      toast('Exercise removed', { label: 'Undo', run: () => { list.splice(index, 0, removed); changed(); } });
    }, true],
  ];
};

const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Adds or edits an exercise. Resolves to the saved record, or undefined. */
export function exerciseForm(exercise, { name = '' } = {}) {
  let kind = exercise?.kind ?? 'lift';
  const nameInput = h('input', { class: 'input', type: 'text', autocomplete: 'off', autocapitalize: 'sentences', value: exercise?.name ?? name });
  const group = h('select', { class: 'input' }, GROUPS.map((option) => h('option', { value: option }, option)));
  group.value = GROUPS.includes(exercise?.group) ? exercise.group : exercise ? 'Other' : 'Chest';
  return sheet({
    title: exercise ? 'Edit exercise' : 'New exercise',
    focus: name || exercise ? null : nameInput,
    body: (close) => h('form', {
      class: 'workouts-form',
      onsubmit: async (event) => {
        event.preventDefault();
        const typed = nameInput.value.trim();
        if (!typed) return toast('Give the exercise a name');
        await attempt(async () => {
          const twin = (await db.getAll('exercises')).find((other) => other.id !== exercise?.id && sameName(other.name, typed));
          if (twin && !(twin.archived && twin.kind === kind && !exercise)) return toast(`${twin.name} is already used${twin.archived ? ' by a removed exercise' : ' in your library'}`);
          // Adding one that was removed brings it back, with its history.
          const base = exercise ?? twin ?? { kind, builtIn: false };
          close(await db.put('exercises', { ...base, name: typed, group: group.value, archived: false }));
        });
      },
    },
    h('label', { class: 'field' }, h('span', {}, 'Name'), nameInput),
    !exercise && h('div', { class: 'field' }, h('span', {}, 'How it is logged'), segmented({
      label: 'How it is logged', options: Object.entries(KIND_NAMES), value: kind,
      onChange: (value) => {
        if (value === 'cardio') group.value = 'Cardio';
        else if (group.value === 'Cardio') group.value = 'Other';
        kind = value;
      },
    })),
    h('label', { class: 'field' }, h('span', {}, 'Group'), group),
    h('button', { class: 'btn btn-primary btn-block' }, exercise ? 'Save' : 'Add exercise')),
  }).closed;
}

/** Search field, kind filter and grouped list of exercises. `row(exercise)` draws one. */
export function exerciseBrowser({ exercises, row, whenMissing }) {
  let kind = 'all';
  const list = h('div', { class: 'workouts-groups' });
  const search = h('input', {
    class: 'input', type: 'search', placeholder: 'Search exercises', 'aria-label': 'Search exercises', autocomplete: 'off', autocorrect: 'off',
    enterkeyhint: 'search', oninput: () => draw(),
  });
  function draw() {
    const words = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const shown = exercises.filter((exercise) => !exercise.archived && (kind === 'all' || exercise.kind === kind) &&
      words.every((word) => `${exercise.name} ${exercise.group}`.toLowerCase().includes(word)))
      .sort((a, b) => a.name.localeCompare(b.name));
    const groups = [...new Set([...GROUPS, ...shown.map(({ group }) => group)])];
    const typed = search.value.trim();
    list.replaceChildren(...[
      ...groups.map((group) => {
        const items = shown.filter((exercise) => exercise.group === group);
        return items.length && h('div', {}, h('h3', { class: 'workouts-group' }, group || 'Other'), h('div', { class: 'card list' }, items.map(row)));
      }),
      !shown.length && h('p', { class: 'muted workouts-none' }, 'No exercises found.'),
      typed && whenMissing && !exercises.some((exercise) => !exercise.archived && sameName(exercise.name, typed)) &&
        h('div', { class: 'card list' }, buttonRow('plus', `Create “${typed}”`, () => whenMissing(typed))),
    ].filter(Boolean));
  }
  draw();
  const filter = segmented({
    label: 'Kind', value: 'all', options: [['all', 'All'], ['lift', 'Lifts'], ['bodyweight', 'Body'], ['cardio', 'Cardio']],
    onChange: (value) => { kind = value; draw(); },
  });
  return { element: h('div', { class: 'workouts-browser' }, search, filter, list), draw, clear: () => { search.value = ''; draw(); } };
}

/** Pick one or more exercises. Resolves to a list (empty when closed). `taken` ids can't be picked again. */
export async function pickExercises(taken) {
  const exercises = await db.getAll('exercises');
  const picked = [];
  return (await sheet({
    title: 'Add exercises',
    body: (close) => {
      const add = h('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: () => close(picked) });
      const update = () => {
        add.disabled = !picked.length;
        add.textContent = picked.length > 1 ? `Add ${picked.length} exercises` : 'Add exercise';
      };
      const browser = exerciseBrowser({
        exercises,
        row: (exercise) => {
          const isTaken = taken.includes(exercise.id);
          const button = h('button', {
            type: 'button', class: 'row workouts-pick', disabled: isTaken, 'aria-pressed': String(picked.includes(exercise)),
            onclick: () => {
              if (picked.includes(exercise)) picked.splice(picked.indexOf(exercise), 1);
              else picked.push(exercise);
              button.setAttribute('aria-pressed', String(picked.includes(exercise)));
              update();
            },
          }, h('span', { class: 'row-label' }, exercise.name), isTaken ? h('span', { class: 'muted small' }, 'Added') : h('span', { class: 'workouts-tick' }, icon('check', 18)));
          return button;
        },
        whenMissing: async (name) => {
          const created = await exerciseForm(null, { name });
          if (!created) return;
          exercises.push(created);
          picked.push(created);
          browser.clear();
          update();
        },
      });
      update();
      return [browser.element, h('div', { class: 'workouts-sheet-foot' }, add)];
    },
  }).closed) ?? [];
}
