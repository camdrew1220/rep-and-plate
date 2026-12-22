// The calendar on the Progress tab, and the sheet with everything logged on one day.

import { dayToDate, formatDay } from '../dates.js';
import { GROUP_LABELS, groupByType } from '../food.js';
import { icon } from '../icons.js';
import { addMonths, dayLogs, describeExercise, monthCells } from '../progress.js';
import { formatNumber, h, sheet } from '../ui.js';
import { lengthInMinutes } from '../workouts.js';

const GOALS = [['calories', 'Calories', 'cal'], ['protein', 'Protein', 'g'], ['water', 'Water', 'oz']];

// The month shown, kept until the next day so that coming back from a day finds it again.
let shown = { month: null, today: null };

const plural = (count, one) => `${formatNumber(count)} ${one}${count === 1 ? '' : 's'}`;

/** The app's logo, the mark of a day with all goals met. Same drawing as tools/make-icons.mjs, bolder for its size. */
function logo(size) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  for (const [name, value] of Object.entries({ viewBox: '0 0 24 24', width: size, height: size, class: 'progress-logo', 'aria-hidden': 'true' })) svg.setAttribute(name, value);
  const plate = document.createElementNS(ns, 'circle');
  for (const [name, value] of Object.entries({ cx: 12, cy: 12, r: 12 })) plate.setAttribute(name, value);
  const dumbbell = document.createElementNS(ns, 'path');
  dumbbell.setAttribute('d', 'M5 12h14M8.300 7.800v8.400M15.700 7.800v8.400M5.300 10v4M18.700 10v4');
  svg.append(plate, dumbbell);
  return svg;
}

// ---- One day ----

function daySheet(log, today) {
  const { day, totals, targets, metGoals } = log;
  const time = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });
  const group = (title, note, ...rows) => h('section', {},
    h('div', { class: 'progress-log-head' }, h('h3', {}, title), note && h('span', { class: 'small muted' }, note)),
    h('div', { class: 'card card-inset list' }, rows));
  const row = (label, value, unit, note) => h('div', { class: 'row' },
    h('span', { class: 'row-label' }, label),
    h('span', { class: 'progress-log-value' }, h('span', { class: 'number' }, formatNumber(value)), ` ${unit}`, note && h('span', { class: 'small muted' }, note)));

  const goals = h('div', { class: 'progress-goals' }, GOALS.map(([id, label, unit]) =>
    h('div', { class: 'progress-goal' },
      h('span', { class: 'small muted' }, label, totals[id] >= targets[id] && h('span', { class: 'progress-goal-hit', role: 'img', 'aria-label': 'target hit' }, icon('check', 15))),
      h('span', { class: 'number' }, formatNumber(totals[id])),
      h('span', { class: 'small muted' }, `of ${formatNumber(targets[id])} ${unit}`),
      h('div', { class: `meter meter-${id}`, style: { '--value': totals[id] / targets[id] } }, h('i')))));

  const workouts = log.workouts.map((workout) => {
    const minutes = lengthInMinutes(workout);
    const details = [!workout.loggedLater && time.format(workout.startedAt), minutes && `${formatNumber(minutes)} min`].filter(Boolean).join(' · ');
    return h('div', { class: 'card card-inset list' },
      h('a', { class: 'row progress-lift', href: `#/workouts/history/${encodeURIComponent(workout.id)}` },
        h('span', { class: 'row-label' }, h('strong', {}, workout.name), details && h('span', { class: 'small muted' }, details)),
        icon('forward', 18)),
      workout.exercises.map((exercise) => h('div', { class: 'row' },
        h('span', { class: 'row-label progress-exercise' }, exercise.name, h('span', { class: 'small muted' }, describeExercise(exercise))))),
      workout.notes && h('p', { class: 'row muted' }, workout.notes));
  });

  sheet({
    title: formatDay(day, today),
    body: [
      metGoals && h('p', { class: 'progress-met' }, logo(28), 'All goals met'),
      log.isEmpty ? h('p', { class: 'muted' }, 'Nothing logged on this day.') : goals,
      groupByType(log.food).map(({ type, entries, totals: sum }) =>
        group(GROUP_LABELS[type], `${formatNumber(sum.calories)} cal · ${formatNumber(sum.protein)} g protein`,
          entries.map((entry) => row(entry.name, entry.calories, 'cal', `${formatNumber(entry.protein)} g protein`)))),
      log.water.length > 0 && group('Water', `${formatNumber(totals.water)} oz`,
        h('p', { class: 'row' }, log.water.map(({ ounces }) => `${formatNumber(ounces)} oz`).join(' · '))),
      (log.sleep || log.weighIn) && group('Body', null,
        log.sleep && row('Sleep', log.sleep.hours, 'h'), log.weighIn && row('Weight', log.weighIn.pounds, 'lb')),
      workouts.length > 0 && h('section', { class: 'progress-log-workouts' }, h('h3', {}, workouts.length === 1 ? 'Workout' : 'Workouts'), workouts),
      h('a', { class: 'btn btn-block', href: day === today ? '#/today' : `#/today?day=${day}` }, icon('edit', 20), log.isEmpty ? 'Add to this day' : 'Edit this day'),
    ].flat().filter(Boolean),
  });
}

// ---- The month ----

/** `data` holds all records of food, water, sleep, weighIns, workouts and targets. */
export function calendarCard(data, today) {
  const logs = dayLogs(data);
  const firstMonth = addMonths(logs.firstDay && logs.firstDay < today ? logs.firstDay : today, 0);
  const lastMonth = addMonths(today, 0);
  if (shown.today !== today || shown.month < firstMonth) shown = { month: lastMonth, today };
  const title = h('h2', { 'aria-live': 'polite' });
  const total = h('p', { class: 'small muted' });
  const grid = h('div', { class: 'progress-month' });
  const step = (name, label, count) => h('button', { type: 'button', class: 'icon-btn', 'aria-label': label, onclick: () => { shown.month = addMonths(shown.month, count); draw(); } }, icon(name));
  const previous = step('back', 'Previous month', -1);
  const next = step('forward', 'Next month', 1);

  function dayCell(log) {
    if (!log) return h('span', {});
    const { day, workouts, metGoals, isEmpty } = log;
    const number = h('span', { class: 'progress-day', 'aria-current': day === today ? 'date' : null }, Number(day.slice(8)));
    if (day > today) return h('span', { class: 'progress-cell progress-future' }, number);
    const says = [metGoals && 'all goals met', ...workouts.map(({ name }) => name), isEmpty && 'nothing logged'].filter(Boolean);
    return h('button', {
      type: 'button', class: `progress-cell${workouts.length ? ' progress-worked' : ''}${metGoals ? ' progress-all-met' : ''}`,
      'aria-label': [formatDay(day, today), says.join(', ')].filter(Boolean).join(': '),
      onclick: () => daySheet(log, today),
    }, number, h('span', { class: 'progress-mark' }, metGoals ? logo(18) : !isEmpty && h('i', { class: 'progress-logged' })));
  }

  function draw() {
    const { month } = shown;
    const cells = monthCells(month, logs.on);
    const workouts = cells.reduce((sum, log) => sum + (log?.workouts.length ?? 0), 0);
    const met = cells.filter((log) => log?.metGoals).length;
    title.textContent = dayToDate(month).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    total.textContent = `${plural(workouts, 'workout')} · all goals met on ${plural(met, 'day')}`;
    previous.disabled = month <= firstMonth;
    next.disabled = month >= lastMonth;
    grid.replaceChildren(
      ...['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((letter) => h('span', { class: 'progress-weekday', 'aria-hidden': 'true' }, letter)),
      ...cells.map(dayCell));
  }
  draw();
  return h('section', { class: 'card progress-calendar' },
    h('div', { class: 'progress-month-head' }, previous, h('div', {}, title, total), next), grid,
    h('div', { class: 'progress-legend' },
      h('span', {}, logo(16), 'All goals met'),
      h('span', {}, h('i', { class: 'progress-key-worked' }), 'Workout'),
      h('span', {}, h('i', { class: 'progress-logged' }), 'Logged')));
}
