// Finished workouts: the list, and one workout.

import * as db from '../db.js';
import { dayToDate, formatDay } from '../dates.js';
import { navigate } from '../router.js';
import { confirmSheet, emptyState, h, toast } from '../ui.js';
import { icon } from '../icons.js';
import { countSets, finishedNewestFirst, formatMinutes, formatSets, recordSummary, summaryLine, totalLifted } from '../workouts.js';
import { attempt, linkRow, section, subHeader } from './workouts-shared.js';

export const workoutRow = (workout, today) =>
  linkRow(`/workouts/history/${workout.id}`, workout.name, `${formatDay(workout.date, today)} · ${summaryLine(workout)}`);

export async function mountHistory(page, { today }) {
  const workouts = finishedNewestFirst(await db.getAll('workouts'));
  page.append(subHeader('History', '/workouts'));
  if (!workouts.length) return page.append(emptyState('calendar', 'No workouts yet', 'Workouts you finish show up here.'));
  const months = groupByMonth(workouts);
  for (const [month, items] of months) {
    const title = dayToDate(`${month}-01`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    page.append(section(title, h('div', { class: 'card list' }, items.map((workout) => workoutRow(workout, today)))));
  }
}

function groupByMonth(workouts) {
  const months = new Map();
  for (const workout of workouts) {
    const month = workout.date.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), workout]);
  }
  return months;
}

export async function mountWorkout(page, workout, { today }) {
  const workouts = await db.getAll('workouts');
  const records = recordSummary(workout, workouts);
  const lifted = Math.round(totalLifted(workout));
  const stat = (value, label) => h('div', { class: 'card workouts-stat' }, h('span', { class: 'number' }, value), h('span', { class: 'muted small' }, label));

  async function remove() {
    const agreed = await confirmSheet({
      title: 'Delete this workout?', message: `${workout.name} from ${formatDay(workout.date, today)} will be deleted. This cannot be undone.`,
      confirmLabel: 'Delete workout', danger: true,
    });
    if (!agreed) return;
    if (await attempt(() => db.remove('workouts', workout.id))) {
      navigate('/workouts/history', { replace: true });
      toast('Workout deleted');
    }
  }

  page.append(...[
    subHeader(workout.name, '/workouts/history', h('a', { class: 'btn', href: `#/workouts/history/${workout.id}/edit` }, 'Edit')),
    h('p', { class: 'muted workouts-status' }, formatDay(workout.date, today)),
    h('div', { class: 'workouts-stats' },
      stat(formatMinutes(Math.max(60, Math.round((workout.finishedAt - workout.startedAt) / 60000) * 60)), 'Time'),
      stat(countSets(workout), countSets(workout) === 1 ? 'Set' : 'Sets'),
      lifted > 0 && stat(lifted.toLocaleString('en-US'), 'Pounds lifted')),
    records.length > 0 && h('div', { class: 'card notice workouts-records' }, icon('trophy', 26),
      h('div', {}, h('h2', {}, records.length === 1 ? 'New record' : 'New records'),
        records.map(({ name, label }) => h('p', {}, h('strong', {}, name), ` ${label}`)))),
    section('Exercises', h('div', { class: 'card list' }, workout.exercises.filter(({ sets }) => sets.some(({ done }) => done)).map((entry) =>
      linkRow(`/workouts/exercises/${encodeURIComponent(entry.exerciseId)}`, entry.name, formatSets(entry.kind, entry.sets.filter(({ done }) => done)))))),
    workout.notes && section('Notes', h('p', { class: 'card workouts-notes' }, workout.notes)),
    h('button', { type: 'button', class: 'btn btn-block workouts-discard', onclick: remove }, 'Delete workout'),
  ].filter(Boolean));
}
