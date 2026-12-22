// The exercise library, one exercise, and the template editor.

import * as db from '../db.js';
import { formatDay } from '../dates.js';
import { navigate, refresh } from '../router.js';
import { confirmSheet, h, numberInput, sheet, subHeader, toast } from '../ui.js';
import { icon } from '../icons.js';
import { KIND_NAMES, exerciseHistory, formatSets } from '../workouts.js';
import { attempt, exerciseBrowser, exerciseForm, linkRow, listActions, menuSheet, pickExercises, saveInTurn, section } from './workouts-shared.js';

const exerciseAddress = (id) => `/workouts/exercises/${encodeURIComponent(id)}`;

export async function mountExercises(page) {
  const exercises = await db.getAll('exercises');
  const add = async (name) => {
    const created = await exerciseForm(null, { name });
    if (created) navigate(exerciseAddress(created.id));
  };
  page.append(
    subHeader('Exercises', '/workouts', h('button', { type: 'button', class: 'btn btn-primary', onclick: () => add() }, icon('plus', 20), 'New')),
    exerciseBrowser({ exercises, row: (exercise) => linkRow(exerciseAddress(exercise.id), exercise.name), whenMissing: add }).element);
}

export async function mountExercise(page, id, { today }) {
  const [saved, workouts] = await Promise.all([db.get('exercises', id), db.getAll('workouts')]);
  // After an import, history can name an exercise that is not in the library.
  const exercise = saved ?? workouts.flatMap((workout) => workout.exercises).filter(({ exerciseId }) => exerciseId === id).at(-1);
  if (!exercise) return navigate('/workouts/exercises', { replace: true });
  const { bests, sessions } = exerciseHistory(workouts, id, exercise.kind);

  const setArchived = async (archived) => {
    if (await attempt(() => db.put('exercises', { ...saved, archived }))) refresh();
  };
  page.append(...[
    subHeader(exercise.name, '/workouts/exercises', saved && h('button', {
      type: 'button', class: 'btn', onclick: async () => (await exerciseForm(saved)) && refresh(),
    }, 'Edit')),
    h('p', { class: 'muted workouts-status' }, [KIND_NAMES[exercise.kind], exercise.group !== KIND_NAMES[exercise.kind] && exercise.group].filter(Boolean).join(' · ')),
    bests.length > 0 && section('Personal records', h('div', { class: 'card list' }, bests.map(([label, value]) =>
      h('div', { class: 'row' }, h('span', { class: 'row-label' }, label), h('span', { class: 'number' }, value))))),
    section('History', sessions.length
      ? h('div', { class: 'card list' }, sessions.slice(0, 50).map(({ workoutId, date, sets }) =>
        linkRow(`/workouts/history/${workoutId}`, formatDay(date, today), formatSets(exercise.kind, sets))))
      : h('p', { class: 'card muted' }, 'Finish a workout with this exercise to see it here.')),
    saved && (saved.archived
      ? h('button', { type: 'button', class: 'btn btn-block workouts-discard', onclick: () => setArchived(false) }, 'Put back in the library')
      : h('button', { type: 'button', class: 'btn btn-block workouts-discard', onclick: () => setArchived(true) }, 'Remove from the library')),
    saved && h('p', { class: 'section-note' }, saved.archived ? 'Removed from the library. Its history is still here.' : 'Removing it keeps its history.'),
  ].filter(Boolean));
}

// ---- Templates ----

/** Asks for a name, saves an empty template and opens it. */
export function newTemplate() {
  const input = h('input', { class: 'input', type: 'text', autocomplete: 'off', autocapitalize: 'words' });
  sheet({
    title: 'New template',
    focus: input,
    body: (close) => h('form', {
      class: 'workouts-form',
      onsubmit: async (event) => {
        event.preventDefault();
        const name = input.value.trim();
        if (!name) return toast('Give the template a name');
        await attempt(async () => {
          const order = Math.max(-1, ...(await db.getAll('templates')).map((template) => template.order)) + 1;
          const template = await db.put('templates', { name, order, builtIn: false, exercises: [] });
          close();
          navigate(`/workouts/templates/${template.id}`);
        });
      },
    }, h('label', { class: 'field' }, h('span', {}, 'Name'), input), h('button', { class: 'btn btn-primary btn-block' }, 'Create template')),
  });
}

export async function mountTemplate(page, id) {
  const [template, exercises] = await Promise.all([db.get('templates', id), db.getAll('exercises')]);
  if (!template) return navigate('/workouts', { replace: true });
  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  let isDeleted = false;
  const save = () => saveInTurn(async () => {
    if (!isDeleted) await db.put('templates', template);
  });

  const list = h('div');
  const changed = () => { draw(); save(); };
  function draw() {
    list.replaceChildren(...template.exercises.map((item) => {
      const exercise = byId.get(item.exerciseId);
      const name = exercise?.name ?? 'Missing exercise';
      return h('div', { class: 'card workouts-plan' },
        h('div', { class: 'workouts-entry-head' }, h('h2', { class: 'row-label' }, name),
          h('button', {
            type: 'button', class: 'icon-btn', 'aria-label': `Options for ${name}`,
            onclick: () => menuSheet(name, listActions(template.exercises, template.exercises.indexOf(item), changed)),
          }, icon('more'))),
        h('div', { class: 'workouts-plan-fields' },
          h('label', { class: 'field' }, h('span', {}, 'Sets'), numberInput({
            value: item.sets, min: 1, max: 20, 'aria-label': `${name}: sets`, onCommit: (sets) => { item.sets = sets; save(); },
          })),
          exercise?.kind !== 'cardio' && h('label', { class: 'field' }, h('span', {}, 'Rep goal'), h('input', {
            class: 'input', type: 'text', autocomplete: 'off', placeholder: '8–12', 'aria-label': `${name}: rep goal`, value: item.reps,
            onchange: (event) => { item.reps = event.target.value.trim(); save(); },
          }))));
    }));
    if (!template.exercises.length) list.append(h('p', { class: 'card muted' }, 'No exercises yet.'));
  }
  draw();

  const add = async () => {
    const picked = await pickExercises(template.exercises.map(({ exerciseId }) => exerciseId));
    if (!picked.length) return;
    for (const exercise of picked) {
      byId.set(exercise.id, exercise);
      template.exercises.push({ exerciseId: exercise.id, sets: exercise.kind === 'cardio' ? 1 : 3, reps: exercise.kind === 'cardio' ? '' : '8–12' });
    }
    changed();
  };
  const remove = async () => {
    if (!(await confirmSheet({
      title: 'Delete this template?', message: `${template.name} will be deleted. Workouts you did with it stay in your history.`,
      confirmLabel: 'Delete template', danger: true,
    }))) return;
    await saveInTurn(async () => {
      await db.remove('templates', id);
      isDeleted = true;
    });
    if (isDeleted) navigate('/workouts', { replace: true });
  };

  page.append(
    subHeader(template.name, '/workouts', h('a', { class: 'btn btn-primary', href: `#/workouts/start/${encodeURIComponent(id)}` }, 'Start')),
    h('label', { class: 'field workouts-title-field' }, h('span', {}, 'Template name'), h('input', {
      class: 'input workouts-name', type: 'text', autocomplete: 'off', value: template.name,
      onchange: (event) => {
        template.name = event.target.value.trim() || template.name;
        event.target.value = template.name;
        page.querySelector('h1').textContent = template.name;
        save();
      },
    })),
    list,
    h('button', { type: 'button', class: 'btn btn-block workouts-add', onclick: add }, icon('plus', 20), 'Add exercise'),
    h('button', { type: 'button', class: 'btn btn-block workouts-discard', onclick: remove }, 'Delete template'),
    h('p', { class: 'section-note' }, 'Changes are saved as you make them and apply the next time you start it.'));
}
