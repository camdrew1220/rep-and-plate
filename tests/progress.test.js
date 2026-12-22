import test from 'node:test';
import assert from 'node:assert/strict';
import { dateTicks, fitTrend, niceScale } from '../js/charts.js';
import { addDays } from '../js/dates.js';
import {
  addMonths, dailyRows, dayLogs, describeExercise, fourWeekChange, liftChange, liftHistory, monthCells, summarize, weeklyAverages, weightPoints,
} from '../js/progress.js';
import { sampleSnapshot } from './sample-data.js';

const TODAY = '2026-12-22';
const food = (date, calories, protein) => ({ date, calories, protein });
const lift = (exerciseId, ...sets) => ({ exerciseId, name: exerciseId, kind: 'lift', sets: sets.map(([weight, reps, done = true]) => ({ weight, reps, done })) });
const workout = (date, exercises, finishedAt = 2) => ({ date, name: 'Push', startedAt: 1, finishedAt, exercises });
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`);

test('axes use round values that cover the data', () => {
  assert.deepEqual(niceScale(0, 3150).ticks, [0, 2000, 4000]);
  assert.deepEqual(niceScale(0, 140).ticks, [0, 50, 100, 150]);
  assert.deepEqual(niceScale(151.2, 154.9, 4).ticks, [151, 152, 153, 154, 155]);
  for (const [min, max] of [[0, 0], [150, 150], [0, 8.5], [0, 0.3], [97.5, 312]]) {
    const scale = niceScale(min, max);
    assert.ok(scale.min <= min && scale.max >= max && scale.max > scale.min, `${min}–${max}`);
    assert.ok(scale.ticks.length <= 6);
  }
});

test('date labels stay few at every length', () => {
  assert.deepEqual(dateTicks('2026-12-16', TODAY).map((tick) => tick.label), ['Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue']);
  assert.deepEqual(dateTicks('2026-11-23', TODAY).map((tick) => tick.label), ['Nov 29', 'Dec 6', 'Dec 13', 'Dec 20']);
  assert.deepEqual(dateTicks('2026-09-23', TODAY).map((tick) => tick.label), ['Oct', 'Nov', 'Dec']);
  assert.ok(dateTicks('2023-01-01', TODAY).length <= 5);
});

test('a day without entries is empty, not zero', () => {
  const data = { food: [food('2026-12-21', 500, 20), food('2026-12-21', 300.4, 10.5)], water: [], sleep: [{ date: TODAY, hours: 7.5 }], targets: [] };
  const [first, second, third] = dailyRows(data, '2026-12-20', TODAY);
  assert.equal(first.calories, null);
  assert.deepEqual([second.calories, second.protein, second.water], [800, 30.5, null]);
  assert.equal(third.sleep, 7.5);
});

test('averages skip empty days and today, and use the targets of each day', () => {
  const target = (date, calories) => ({ date, calories, protein: 100, water: 90, weeklyWorkouts: 3 });
  const data = {
    food: [food('2026-12-18', 2500, 90), food('2026-12-20', 2500, 100), food('2026-12-21', 3100, 140), food(TODAY, 200, 5)],
    water: [], sleep: [{ date: TODAY, hours: 8 }], targets: [target('2026-12-01', 2500), target('2026-12-20', 3000)],
  };
  const rows = dailyRows(data, '2026-12-16', TODAY);
  assert.deepEqual(summarize(rows, 'calories', TODAY), { average: 2700, logged: 3, hits: 2 });
  assert.deepEqual(summarize(rows, 'water', TODAY), { average: null, logged: 0, hits: 0 });
  assert.equal(summarize(rows, 'sleep', TODAY).average, 8);
  const weeks = weeklyAverages(rows, TODAY);
  assert.deepEqual(weeks.map((week) => [week.week, week.calories]), [['2026-12-13', 2500], ['2026-12-20', 2800]]);
});

test('the weight trend is a line of best fit in pounds a week', () => {
  const points = ['2026-12-01', '2026-12-08', '2026-12-15'].map((day, i) => ({ day, value: 150 + i * 0.5 }));
  const trend = fitTrend(points);
  near(trend.perWeek, 0.5);
  near(trend.at('2026-12-22'), 151.5);
  assert.equal(fitTrend(points.slice(0, 2)), null);
});

test('the 4-week change compares weigh-ins about 4 weeks apart', () => {
  const points = (...list) => weightPoints(list.map(([date, pounds]) => ({ date, pounds })));
  const change = fourWeekChange(points(['2026-12-20', 153], ['2026-11-15', 149], ['2026-11-22', 150.5], ['2026-11-29', 151]), TODAY);
  assert.deepEqual(change, { pounds: 2.5, since: '2026-11-22' });
  assert.equal(fourWeekChange(points(['2026-12-13', 150], ['2026-12-20', 153]), TODAY), null);
  assert.equal(fourWeekChange(points(['2026-10-01', 150], ['2026-10-29', 153]), TODAY), null);
  assert.equal(fourWeekChange([], TODAY), null);
});

test('lift history takes the best of each day from finished sets of finished workouts', () => {
  const history = liftHistory([
    workout('2026-12-10', [lift('bench', [140, 5], [120, 12], [200, 1, false])]),
    workout('2026-12-03', [lift('bench', [135, 5]), lift('press', [80, 8])]),
    workout('2026-12-10', [lift('bench', [140, 6])]),
    workout('2026-12-12', [lift('bench', [300, 5])], null),
    workout('2026-12-13', [{ exerciseId: 'run', name: 'Run', kind: 'cardio', sets: [{ seconds: 60, miles: 1, done: true }] }]),
  ], [{ id: 'bench', name: 'Bench press' }]);
  assert.deepEqual(history.map(({ name, sessions }) => [name, sessions.length]), [['Bench press', 2], ['press', 1]]);
  const [first, last] = history[0].sessions;
  assert.equal(first.day, '2026-12-03');
  assert.deepEqual([last.weight, last.reps], [140, 6]);
  near(last.oneRepMax, 168); // from 120 × 12 = 168, equal to 140 × 6
});

test('lift change compares with where the range began', () => {
  const sessions = [['2026-11-01', 100], ['2026-12-01', 110], ['2026-12-20', 115]].map(([day, weight]) => ({ day, weight }));
  assert.equal(liftChange(sessions, '2026-12-10'), 5);
  assert.equal(liftChange(sessions, '2026-10-01'), 15);
  assert.equal(liftChange(sessions, '2026-12-21'), null);
  assert.equal(liftChange(sessions.slice(0, 1), '2026-10-01'), null);
});

test('the calendar lines days up under their weekday', () => {
  const cells = monthCells('2026-12-22', (day) => day);
  assert.equal(cells.length, 2 + 31); // December 2026 starts on a Tuesday
  assert.equal(cells[1], null);
  assert.equal(cells[2], '2026-12-01');
  assert.equal(cells.at(-1), '2026-12-31');
  assert.equal(addMonths('2026-01-31', -1), '2025-12-01');
  assert.equal(addMonths('2026-12-31', 1), '2027-01-01');
  assert.equal(addMonths('2026-01-31', -25), '2023-12-01');
});

test('a day in the calendar holds everything logged on it', () => {
  const target = (date, calories) => ({ date, calories, protein: 100, water: 80, weeklyWorkouts: 4 });
  const logs = dayLogs({
    food: [food('2026-12-01', 1500, 60), food('2026-12-01', 500, 40), food('2026-12-02', 2000, 100), food('2026-12-03', 2000, 100)],
    water: [{ date: '2026-12-01', ounces: 80 }, { date: '2026-12-02', ounces: 79 }, { date: '2026-12-03', ounces: 90 }],
    sleep: [{ date: '2026-12-01', hours: 7.5 }],
    weighIns: [{ date: '2026-11-29', pounds: 150 }],
    workouts: [workout('2026-12-01', []), workout('2026-12-01', []), workout('2026-12-04', [], null)],
    targets: [target('2026-11-01', 2000), target('2026-12-03', 2500)],
  });
  assert.equal(logs.firstDay, '2026-11-29');
  const first = logs.on('2026-12-01');
  assert.deepEqual(first.totals, { calories: 2000, protein: 100, water: 80 });
  assert.deepEqual([first.food.length, first.sleep.hours, first.weighIn, first.workouts.length], [2, 7.5, null, 2]);
  assert.equal(first.metGoals, true);
  assert.equal(logs.on('2026-12-02').metGoals, false); // 1 oz short
  assert.equal(logs.on('2026-12-03').metGoals, false); // the target was raised that day
  assert.equal(logs.on('2026-11-29').weighIn.pounds, 150);
  assert.equal(logs.on('2026-12-04').isEmpty, true); // still in progress
  assert.equal(dayLogs({ food: [], water: [], sleep: [], weighIns: [], workouts: [], targets: [] }).firstDay, null);
});

test('exercises are described by kind', () => {
  assert.equal(describeExercise(lift('bench', [135, 8], [140, 5], [150, 5, false])), '2 sets · top 140 lb × 5');
  assert.equal(describeExercise({ kind: 'bodyweight', sets: [{ reps: 8, addedWeight: 25, done: true }] }), '1 set · best 8 reps with +25 lb');
  assert.equal(describeExercise({ kind: 'cardio', sets: [{ seconds: 1500, miles: null, done: true }] }), '25 min');
  assert.equal(describeExercise({ kind: 'cardio', sets: [{ seconds: 1500, miles: 2.5, done: true }] }), '2.5 mi · 25 min');
});

test('the sample data gives a full set of numbers', () => {
  const data = sampleSnapshot(TODAY, 100);
  const rows = dailyRows(data, addDays(TODAY, -90), TODAY);
  assert.equal(rows.length, 91);
  assert.equal(summarize(rows, 'calories', TODAY).logged, 90);
  assert.ok(fourWeekChange(weightPoints(data.weighIns), TODAY).pounds > 0);
  assert.equal(liftHistory(data.workouts, data.exercises).length, 1);
});
