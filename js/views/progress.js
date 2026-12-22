// The Progress tab: charts, weekly averages, lifts and the workout calendar.
// #/progress/lift/<exercise id> shows one lift.

import { fitTrend, lastDays } from '../charts.js';
import * as db from '../db.js';
import { addDays, dayToDate, formatDay, startOfWeek } from '../dates.js';
import { weighInBefore } from '../habits.js';
import { icon } from '../icons.js';
import {
  RANGE_DAYS, addMonths, dailyRows, describeExercise, fourWeekChange, liftChange, liftHistory, monthCells, summarize, weeklyAverages, weightPoints,
} from '../progress.js';
import { emptyState, formatNumber, h, pageHeader, segmented, sheet, subHeader } from '../ui.js';
import { refresh } from '../router.js';
import { bars, dayChart, dots, legend, levels, line, toSpans } from './progress-charts.js';
import { openWeighIn } from './weigh-in-sheet.js';

const RANGES = [['week', '1 week'], ['month', '1 month'], ['quarter', '3 months']];
const LIFT_RANGES = [['month', '1 month'], ['quarter', '3 months'], ['all', 'All']];
const LIFTS_SHOWN = 6;
const SESSIONS_SHOWN = 10;
const MEASURES = [
  { id: 'calories', title: 'Calories', unit: 'cal', color: 'var(--calories)' },
  { id: 'protein', title: 'Protein', unit: 'g', color: 'var(--protein)' },
  { id: 'water', title: 'Water', unit: 'oz', color: 'var(--water)' },
  { id: 'sleep', title: 'Sleep', unit: 'hours', color: 'var(--accent)' },
];

// Kept while the app is open, so coming back from a lift shows the same range.
let range = 'week';
let liftRange = 'quarter';

const whole = (value) => formatNumber(Math.round(value));
const amount = (id, value) => (id === 'sleep' ? formatNumber(value) : whole(value));
const signed = (value) => {
  const rounded = Math.round(value * 10) / 10;
  return rounded === 0 ? 'No change' : `${rounded > 0 ? '+' : '−'}${formatNumber(Math.abs(rounded))} lb`;
};
const shortDay = (day) => dayToDate(day).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

const cardHead = (title, figure, notes, color) =>
  h('div', { class: 'progress-head' },
    h('div', {}, h('h2', {}, color && h('span', { class: 'dot', style: { background: color } }), title), figure),
    h('div', { class: 'progress-notes' }, notes.filter(Boolean).map((note) => h('div', {}, note))));
const figure = (value, unit) => h('p', { class: 'progress-figure' }, h('span', { class: 'number' }, value), ` ${unit}`);
const emptyNote = (text) => h('p', { class: 'progress-none' }, text);

// ---- Calories, protein, water and sleep ----

function measureCard({ id, title, unit, color }, rows, weeks, today) {
  const points = rows.filter((row) => row[id] != null).map((row) => ({ day: row.day, value: row[id] }));
  if (!points.length) return h('section', { class: 'card' }, cardHead(title, null, [], color), emptyNote('Nothing logged in this time.'));

  const { average, logged, hits } = summarize(rows, id, today);
  const hasTarget = id !== 'sleep';
  const goal = rows.at(-1).targets[id];
  const from = rows[0].day;
  const to = rows.at(-1).day;
  const long = range !== 'week';
  const averages = weeks.filter((week) => week[id] != null).map(({ week, [id]: value }) => ({
    from: week < from ? from : week, to: addDays(week, 6) > to ? to : addDays(week, 6), value,
  }));
  const targetSpans = hasTarget ? toSpans(rows.map((row) => ({ day: row.day, value: row.targets[id] }))) : [];
  const days = logged === 1 ? 'day' : 'days';
  return h('section', { class: 'card' },
    cardHead(title,
      average == null ? figure(amount(id, points.at(-1).value), `${unit} so far today`) : figure(amount(id, average), `${unit} a ${hasTarget ? 'day' : 'night'}`),
      average == null ? [] : hasTarget ? ['Target hit', `${hits} of ${logged} ${days}`] : ['Average of', `${logged} ${logged === 1 ? 'night' : 'nights'}`],
      color),
    dayChart({
      from, to,
      label: `${title} by day${average == null ? '' : `, average ${amount(id, average)} ${unit}`}`,
      scale: { min: 0, max: Math.max(...points.map((point) => point.value), ...targetSpans.map((span) => span.value)), count: 4 },
      marks: [
        bars(points, color, { soft: long }),
        hasTarget && levels(targetSpans, 'progress-target', { joined: true }),
        long && levels(averages, 'progress-line', { color }),
      ].filter(Boolean),
      readings: rows.filter((row) => row[id] != null).map((row) => ({
        day: row.day,
        values: [
          { color, value: amount(id, row[id]), label: row.day === today && hasTarget ? `${unit} so far` : unit },
          hasTarget && { value: whole(row.targets[id]), label: 'target' },
        ].filter(Boolean),
      })),
    }),
    legend([
      long && { kind: 'soft', color, text: id === 'sleep' ? 'Night' : 'Day' },
      long && averages.length > 0 && { kind: 'line', color, text: 'Weekly average' },
      hasTarget && { kind: 'target', text: `Target ${whole(goal)} ${unit}` },
    ]));
}

function weeklyTable(allWeeks) {
  const weeks = allWeeks.filter((week) => MEASURES.some(({ id }) => week[id] != null));
  if (!weeks.length) return null;
  const cell = (id, week) => h('td', {}, week[id] == null ? '–' : amount(id, week[id]));
  return h('section', { class: 'card' },
    h('h2', {}, 'Weekly averages'),
    h('table', { class: 'progress-table' },
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Week of'), ['Cal', 'Protein', 'Water', 'Sleep'].map((name) => h('th', { scope: 'col' }, name)))),
      h('tbody', {}, weeks.toReversed().map((week) =>
        h('tr', {}, h('th', { scope: 'row' }, shortDay(week.week)), MEASURES.map(({ id }) => cell(id, week)))))),
    h('p', { class: 'progress-foot' }, 'Averages use the days you logged. Today counts once it is over.'));
}

// ---- Body weight ----

function weightCard(weighIns, today) {
  const color = 'var(--accent)';
  const logButton = h('button', {
    type: 'button', class: 'btn btn-block progress-log',
    onclick: () => openWeighIn({ day: today, entry: weighIns.find(({ date }) => date === today), previous: weighInBefore(weighIns, addDays(today, -1)) }),
  }, icon('weight', 20), 'Log weight');
  const allPoints = weightPoints(weighIns);
  // One week holds a single weigh-in, so the shortest view here is four weeks.
  const { from, to } = lastDays(today, Math.max(28, RANGE_DAYS[range]));
  const points = allPoints.filter((point) => point.day >= from && point.day <= to);
  const latest = allPoints.at(-1);
  if (!points.length) {
    return h('section', { class: 'card' }, cardHead('Body weight', latest && figure(formatNumber(latest.value), 'lb'), latest ? ['Last weighed', formatDay(latest.day, today)] : [], color),
      emptyNote(latest ? 'No weigh-ins in this time.' : 'Your weight trend starts with the first weigh-in.'), logButton);
  }
  const change = fourWeekChange(allPoints, today);
  const trend = fitTrend(points);
  const ends = trend ? [points[0].day, points.at(-1).day].map((day) => ({ day, value: trend.at(day) })) : [];
  const values = [...points, ...ends].map((point) => point.value);
  const middle = (Math.min(...values) + Math.max(...values)) / 2;
  const reach = Math.max(2, (Math.max(...values) - Math.min(...values)) / 2 + 0.3); // small wobbles shouldn't look like cliffs
  return h('section', { class: 'card' },
    cardHead('Body weight', figure(formatNumber(latest.value), 'lb'),
      change ? ['Last 4 weeks', h('strong', {}, signed(change.pounds))] : ['Last weighed', formatDay(latest.day, today)], color),
    dayChart({
      from, to,
      label: `Body weight, latest ${formatNumber(latest.value)} pounds${change ? `, ${signed(change.pounds)} in 4 weeks` : ''}`,
      scale: { min: middle - reach, max: middle + reach, count: 4 },
      marks: [line(ends, 'progress-line progress-trend', color), dots(points, color)],
      readings: points.map(({ day, value }) => ({ day, values: [{ color, value: formatNumber(value), label: 'lb' }] })),
    }),
    legend([
      { kind: 'dot', color, text: 'Weigh-in' },
      trend && { kind: 'line', color, text: `Trend: ${trendText(trend.perWeek)}` },
    ]),
    range === 'week' && h('p', { class: 'progress-foot' }, 'Weight always shows at least 4 weeks.'),
    logButton);
}

const trendText = (perWeek) => (Math.abs(perWeek) < 0.05 ? 'steady' : `${signed(perWeek)} a week`);

// ---- Lifts ----

function liftsCard(lifts, today) {
  const { from } = lastDays(today, RANGE_DAYS[range]);
  const rows = lifts.map(({ exerciseId, name, sessions }) => {
    const latest = sessions.at(-1);
    const change = liftChange(sessions, from);
    return h('a', { class: 'row progress-lift', href: `#/progress/lift/${encodeURIComponent(exerciseId)}` },
      h('span', { class: 'row-label' }, name, h('span', { class: 'small muted' }, formatDay(latest.day, today))),
      h('span', { class: 'progress-lift-value' }, h('span', { class: 'number' }, `${formatNumber(latest.weight)} lb`),
        change != null && h('span', { class: 'small muted' }, signed(change))),
      icon('forward', 18));
  });
  const more = h('button', { type: 'button', class: 'row row-button', onclick: () => more.replaceWith(...rows.slice(LIFTS_SHOWN)) }, `Show all ${rows.length} lifts`);
  return h('section', { class: 'section' },
    h('h2', { class: 'section-title' }, 'Lifts'),
    rows.length
      ? h('div', { class: 'card list' }, rows.slice(0, LIFTS_SHOWN), rows.length > LIFTS_SHOWN && more)
      : h('div', { class: 'card' }, emptyNote('Finish a workout with a lift to follow its top weight here.')),
    rows.length > 0 && h('p', { class: 'section-note' }, `Heaviest set of the latest session, and the change over ${RANGES.find(([id]) => id === range)[1]}.`));
}

function liftPage(page, lift, today) {
  const color = 'var(--accent)';
  const second = 'var(--muted)';
  const content = h('div', {});
  if (!lift) {
    page.append(subHeader('Lift', '/progress'), emptyState('progress', 'No sets logged for this lift', 'Finish a workout with it and its progress will show here.'));
    return;
  }
  const { sessions } = lift;
  const draw = () => {
    const from = liftRange === 'all' ? [sessions[0].day, addDays(today, -29)].sort()[0] : lastDays(today, RANGE_DAYS[liftRange]).from;
    const shown = sessions.filter((session) => session.day >= from);
    if (!shown.length) {
      content.replaceChildren(h('section', { class: 'card' }, emptyNote(`Last trained ${formatDay(sessions.at(-1).day, today)}.`)));
      return;
    }
    const latest = shown.at(-1);
    const top = shown.map(({ day, weight }) => ({ day, value: weight }));
    const estimate = shown.map(({ day, oneRepMax }) => ({ day, value: oneRepMax }));
    const values = [...top, ...estimate].map((point) => point.value);
    const low = Math.min(...values);
    const high = Math.max(...values);
    const pad = Math.max(5, (high - low) * 0.05);
    const tile = (kind, title, value, field) => {
      const change = liftChange(sessions, from, field);
      return h('div', {}, h('h3', {}, h('i', { class: 'progress-key progress-key-line', style: { color: kind } }), title), figure(formatNumber(value), 'lb'),
        h('p', { class: 'small muted' }, change == null ? 'First session' : signed(field === 'oneRepMax' ? Math.round(change) : change)));
    };
    const rows = shown.toReversed().map(({ day, weight, reps, oneRepMax }) =>
      h('tr', {}, h('th', { scope: 'row' }, formatDay(day, today)), h('td', {}, `${formatNumber(weight)} lb × ${reps}`), h('td', {}, `${whole(oneRepMax)} lb`)));
    const list = h('tbody', {}, rows.slice(0, SESSIONS_SHOWN));
    const showRest = () => { list.append(...rows.slice(SESSIONS_SHOWN)); more.remove(); };
    const more = h('button', { type: 'button', class: 'btn btn-block', onclick: showRest }, `Show all ${rows.length} sessions`);
    content.replaceChildren(
      h('section', { class: 'card' },
        h('div', { class: 'progress-tiles' },
          tile(color, 'Top weight', latest.weight, 'weight'),
          tile(second, 'Est. one-rep max', Math.round(latest.oneRepMax), 'oneRepMax')),
        dayChart({
          from, to: today, height: 220,
          label: `${lift.name}: top weight and estimated one-rep max by session`,
          scale: { min: Math.max(0, low - pad), max: high + pad, count: 4 },
          marks: [line(estimate, 'progress-line', second), dots(estimate, second), line(top, 'progress-line', color), dots(top, color)],
          readings: shown.map(({ day, weight, reps, oneRepMax }) => ({
            day,
            values: [
              { color: second, value: whole(oneRepMax), label: 'lb est. max' },
              { color, value: `${formatNumber(weight)} lb`, label: `× ${reps}` },
            ],
          })),
        })),
      h('section', { class: 'card' },
        h('h2', {}, 'Sessions'),
        h('table', { class: 'progress-table' },
          h('thead', {}, h('tr', {}, ['Day', 'Top set', 'Est. max'].map((name) => h('th', { scope: 'col' }, name)))),
          list),
        rows.length > SESSIONS_SHOWN && more,
        h('p', { class: 'progress-foot' }, 'The estimate is what you could lift once, judged from your best set. It is less exact above 10 reps.')));
  };
  page.append(subHeader(lift.name, '/progress'),
    segmented({ label: 'Time shown', options: LIFT_RANGES, value: liftRange, onChange: (value) => { liftRange = value; draw(); } }), content);
  draw();
}

// ---- Workout calendar ----

function openDay(day, workouts, today) {
  const time = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });
  sheet({
    title: formatDay(day, today),
    body: workouts.map(({ name, startedAt, finishedAt, exercises, notes }) => h('section', {},
      h('h3', {}, name),
      h('p', { class: 'small muted' }, `${time.format(startedAt)} · ${formatNumber(Math.max(1, Math.round((finishedAt - startedAt) / 60000)))} min`),
      h('ul', { class: 'progress-exercises' }, exercises.map((exercise) =>
        h('li', {}, exercise.name, h('span', { class: 'small muted' }, describeExercise(exercise))))),
      notes && h('p', { class: 'muted' }, notes))),
  });
}

function calendarCard(workouts, today) {
  const days = workouts.map((workout) => workout.date).sort();
  const firstMonth = addMonths(days[0] && days[0] < today ? days[0] : today, 0);
  const lastMonth = addMonths(today, 0);
  let month = lastMonth;
  const title = h('h3', { 'aria-live': 'polite' });
  const total = h('p', { class: 'small muted' });
  const grid = h('div', { class: 'progress-month' });
  const step = (name, label, count) => h('button', { type: 'button', class: 'icon-btn', 'aria-label': label, onclick: () => { month = addMonths(month, count); draw(); } }, icon(name));
  const previous = step('back', 'Previous month', -1);
  const next = step('forward', 'Next month', 1);
  function draw() {
    const cells = monthCells(month, workouts);
    const count = cells.reduce((sum, cell) => sum + (cell?.workouts.length ?? 0), 0);
    title.textContent = dayToDate(month).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    total.textContent = count ? `${count} ${count === 1 ? 'workout' : 'workouts'}` : 'No workouts';
    previous.disabled = month <= firstMonth;
    next.disabled = month >= lastMonth;
    grid.replaceChildren(
      ...['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((letter) => h('span', { class: 'progress-weekday', 'aria-hidden': 'true' }, letter)),
      ...cells.map((cell) => {
        if (!cell) return h('span', {});
        const number = h('span', { class: 'progress-day', 'aria-current': cell.day === today ? 'date' : null }, Number(cell.day.slice(8)));
        if (!cell.workouts.length) return h('span', { class: 'progress-cell' }, number);
        return h('button', {
          type: 'button', class: 'progress-cell progress-worked',
          'aria-label': `${formatDay(cell.day, today)}: ${cell.workouts.map((workout) => workout.name).join(', ')}`,
          onclick: () => openDay(cell.day, cell.workouts, today),
        }, number);
      }));
  }
  draw();
  return h('section', { class: 'section' },
    h('h2', { class: 'section-title' }, 'Workout days'),
    h('div', { class: 'card' }, h('div', { class: 'progress-month-head' }, previous, h('div', {}, title, total), next), grid));
}

// ---- The page ----

async function overview(page, today, signal) {
  const start = startOfWeek(lastDays(today, RANGE_DAYS.quarter).from);
  const [food, water, sleep, targets, weighIns, workouts, exercises] = await Promise.all([
    ...['food', 'water', 'sleep'].map((store) => db.getRange(store, start, today)),
    ...['targets', 'weighIns', 'workouts', 'exercises'].map(db.getAll),
  ]);
  page.append(pageHeader('Progress'));
  db.onChange((stores) => stores.includes('weighIns') && refresh(), { signal }); // logged from the button here
  if (![food, water, sleep, weighIns, workouts].some((records) => records.length)) {
    page.append(emptyState('progress', 'No progress to chart yet', 'Log food, water, sleep, your weight or a workout, and trends will show here.'));
    return;
  }
  const allRows = dailyRows({ food, water, sleep, targets }, start, today);
  const lifts = liftHistory(workouts, exercises);
  const calendar = calendarCard(workouts, today);
  const content = h('div', {});
  const draw = () => {
    const { from } = lastDays(today, RANGE_DAYS[range]);
    const rows = allRows.filter((row) => row.day >= from);
    const weeks = weeklyAverages(allRows.filter((row) => row.day >= startOfWeek(from)), today);
    const [calories, protein, ...others] = MEASURES.map((measure) => measureCard(measure, rows, weeks, today));
    content.replaceChildren(calories, protein, weightCard(weighIns, today), ...others,
      ...[weeklyTable(weeks)].filter(Boolean), liftsCard(lifts, today), calendar);
  };
  page.append(segmented({ label: 'Time shown', options: RANGES, value: range, onChange: (value) => { range = value; draw(); } }), content);
  draw();
}

export default {
  id: 'progress',
  title: 'Progress',
  async mount(page, { path, today, signal }) {
    if (path[0] !== 'lift' || !path[1]) return overview(page, today, signal);
    const [workouts, exercises] = await Promise.all([db.getAll('workouts'), db.getAll('exercises')]);
    return liftPage(page, liftHistory(workouts, exercises).find((lift) => lift.exerciseId === path[1]), today);
  },
};
