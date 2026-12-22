// The Workouts tab: its first page, and the addresses below it.
//   /workouts                        start a workout, recent workouts
//   /workouts/start/<templateId>     starts it ("next" picks the next one, "empty" has no template), or opens the one in progress
//   /workouts/start/<templateId>?day=2026-12-20   logs one done on that earlier day
//   /workouts/active                 the workout in progress
//   /workouts/history[/<id>[/edit]]  finished workouts
//   /workouts/exercises[/<id>]       the library
//   /workouts/templates/<id>         the template editor

import * as db from '../db.js';
import { formatDay, isDayKey } from '../dates.js';
import { navigate } from '../router.js';
import { h, pageHeader, toast } from '../ui.js';
import { icon } from '../icons.js';
import { nextTemplate } from '../habits.js';
import { isFinished } from '../totals.js';
import { activeWorkout, countSets, finishedNewestFirst, newWorkout, openSets, plural, sortTemplates } from '../workouts.js';
import { mountHistory, mountWorkout, workoutRow } from './workouts-history.js';
import { mountExercise, mountExercises, mountTemplate, newTemplate } from './workouts-library.js';
import { mountLog } from './workouts-log.js';
import { buttonRow, linkRow, saved, section } from './workouts-shared.js';

let starting = null; // so opening the address twice can't start two workouts

async function start(id, today, day) {
  const loggedLater = isDayKey(day) && day < today;
  const [templates, exercises, workouts] = await Promise.all(['templates', 'exercises', 'workouts'].map((store) => db.getAll(store)));
  if (activeWorkout(workouts)) {
    toast('Finish or discard this workout first');
    return '/workouts/active';
  }
  const template = id === 'next' ? nextTemplate(templates, workouts) : templates.find((item) => item.id === id) ?? null;
  if (!template && id !== 'empty') return '/workouts';
  await db.put('workouts', newWorkout({ template, exercises, workouts, date: loggedLater ? day : today, now: Date.now(), loggedLater }));
  return '/workouts/active';
}

const startAddress = (template) => `#/workouts/start/${encodeURIComponent(template.id)}`;

async function mountHome(page, { today }) {
  const [templates, exercises, workouts] = await Promise.all(['templates', 'exercises', 'workouts'].map((store) => db.getAll(store)));
  const names = new Map(exercises.map(({ id, name }) => [id, name]));
  const listNames = (template) => template.exercises.map(({ exerciseId }) => names.get(exerciseId)).filter(Boolean).join(', ') || 'No exercises yet';
  const active = activeWorkout(workouts);
  const next = nextTemplate(templates, workouts);
  const recent = finishedNewestFirst(workouts).slice(0, 3);

  const hero = (label, title, text, href, button) => h('section', { class: 'card workouts-hero' },
    h('p', { class: 'small workouts-hero-label' }, label), h('h2', {}, title), h('p', { class: 'muted' }, text),
    h('a', { class: 'btn btn-primary btn-block', href }, icon('play', 20), button));
  let top = null;
  if (active) {
    const { filled, blank } = openSets(active);
    const done = countSets(active);
    top = hero(active.loggedLater ? `Not finished · ${formatDay(active.date, today)}` : 'In progress', active.name, `${done} of ${plural(done + filled + blank, 'set')} done`, '#/workouts/active', 'Continue');
  } else if (next) {
    top = hero('Next up', next.name, listNames(next), startAddress(next), `Start ${next.name}`);
  }

  page.append(...[
    pageHeader('Workouts'),
    top,
    section('Templates', h('div', { class: 'card list' },
      sortTemplates(templates).map((template) => h('div', { class: 'row workouts-template' },
        h('a', { class: 'workouts-link', href: startAddress(template), 'aria-label': `Start ${template.name}` },
          h('span', { class: 'workouts-play' }, icon('play', 18)),
          h('span', { class: 'row-label' }, template.name, h('span', { class: 'workouts-detail workouts-one-line' }, listNames(template)))),
        h('a', { class: 'icon-btn', href: `#/workouts/templates/${encodeURIComponent(template.id)}`, 'aria-label': `Edit ${template.name}` }, icon('edit', 20)))),
      !active && buttonRow('play', 'Start an empty workout', () => navigate('/workouts/start/empty')),
      buttonRow('plus', 'New template', newTemplate))),
    recent.length > 0 && section('Recent', h('div', { class: 'card list' }, recent.map((workout) => workoutRow(workout, today)),
      h('a', { class: 'row row-button workouts-link', href: '#/workouts/history' }, 'All workouts'))),
    section('Library', h('div', { class: 'card list' }, linkRow('/workouts/exercises', 'Exercises', 'Records, history and your own exercises'))),
  ].filter(Boolean));
}

export default {
  id: 'workouts',
  title: 'Workouts',
  async mount(page, context) {
    const [place, id, action] = context.path;
    await saved();
    const leaveTo = (address) => navigate(address, { replace: true });
    if (place === 'start') {
      starting ??= start(id, context.today, context.query.get('day')).finally(() => (starting = null));
      return leaveTo(await starting);
    }
    if (place === 'active') {
      const active = activeWorkout(await db.getAll('workouts'));
      return active ? mountLog(page, active, context) : leaveTo('/workouts');
    }
    if (place === 'history' && id) {
      const workout = await db.get('workouts', id);
      if (!workout) return leaveTo('/workouts/history');
      if (!isFinished(workout)) return leaveTo('/workouts/active');
      return action === 'edit' ? mountLog(page, workout, context) : mountWorkout(page, workout, context);
    }
    if (place === 'history') return mountHistory(page, context);
    if (place === 'exercises') return id ? mountExercise(page, id, context) : mountExercises(page);
    if (place === 'templates' && id) return mountTemplate(page, id);
    // Coming from another tab, such as after logging water, goes straight back to the workout in progress.
    if (context.from && context.from !== 'workouts' && activeWorkout(await db.getAll('workouts'))) return leaveTo('/workouts/active');
    return mountHome(page, context);
  },
};
