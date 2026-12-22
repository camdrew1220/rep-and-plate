import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyTotals, left, nextTemplate, remainingText, targetStreak, weighInBefore, weighInIsDue, workoutsInWeek } from '../js/habits.js';

const TODAY = '2026-12-22'; // a Tuesday
const targets = [{ date: '2026-12-01', calories: 2000, protein: 100, water: 80, weeklyWorkouts: 4 }];
const meal = (date, calories, protein = 100) => ({ date, calories, protein });
const streak = (food, history = targets, key = 'calories') => targetStreak(key, dailyTotals(food, []), history, TODAY);

test('daily totals add up each day by itself', () => {
  const on = dailyTotals([meal(TODAY, 500, 20.1), meal(TODAY, 300, 10.2), meal('2026-12-21', 900)], [{ date: TODAY, ounces: 16 }, { date: TODAY, ounces: 8.5 }]);
  assert.deepEqual(on(TODAY), { calories: 800, protein: 30.3, water: 24.5 });
  assert.deepEqual(on('2026-12-20'), { calories: 0, protein: 0, water: 0 });
});

test('today adds to a streak when hit, and does not break it before then', () => {
  const past = [meal('2026-12-20', 2000), meal('2026-12-21', 2100)];
  assert.deepEqual(streak(past), { days: 2, hitToday: false });
  assert.deepEqual(streak([...past, meal(TODAY, 1999)]), { days: 2, hitToday: false });
  assert.deepEqual(streak([...past, meal(TODAY, 2000)]), { days: 3, hitToday: true });
});

test('a missed or empty day ends a streak', () => {
  assert.equal(streak([meal('2026-12-19', 2500), meal('2026-12-21', 2500)]).days, 1);
  assert.equal(streak([meal('2026-12-20', 2500), meal('2026-12-21', 1900)]).days, 0);
  assert.equal(streak([]).days, 0);
});

test('raising a target keeps the streak already earned', () => {
  const raised = [...targets, { ...targets[0], date: TODAY, calories: 3000 }];
  assert.deepEqual(streak([meal('2026-12-20', 2000), meal('2026-12-21', 2000), meal(TODAY, 2500)], raised), { days: 2, hitToday: false });
});

test('decimals that add up to the target count as hit', () => {
  const food = Array.from({ length: 10 }, () => meal(TODAY, 0, 10)).concat(meal('2026-12-21', 0, 33.3), meal('2026-12-21', 0, 33.3), meal('2026-12-21', 0, 33.4));
  assert.deepEqual(streak(food, targets, 'protein'), { days: 2, hitToday: true });
});

test('the week runs Sunday to Saturday and counts only finished workouts', () => {
  const workout = (date, finishedAt = 1) => ({ date, finishedAt });
  const workouts = [workout('2026-12-19'), workout('2026-12-20'), workout('2026-12-22'), workout('2026-12-22'), workout('2026-12-22', null), workout('2026-12-27')];
  assert.equal(workoutsInWeek(workouts, TODAY), 3);
  assert.equal(workoutsInWeek(workouts, '2026-12-19'), 1);
});

test('the text says what is left', () => {
  const target = { calories: 2800, protein: 140 };
  assert.equal(left(139.5, 140), 1);
  assert.equal(remainingText({ calories: 1180, protein: 95 }, target), '1,620 cal · 45 g protein to go');
  assert.equal(remainingText({ calories: 3000, protein: 95 }, target), '45 g protein to go');
  assert.equal(remainingText({ calories: 2700, protein: 150 }, target, true), '100 cal short');
  assert.equal(remainingText({ calories: 2800, protein: 140 }, target), 'Calorie and protein targets hit');
});

test('the weigh-in nudge shows on its day until a weight is logged', () => {
  assert.equal(weighInIsDue([{ date: '2026-12-15' }], 2, TODAY), true);
  assert.equal(weighInIsDue([{ date: TODAY }], 2, TODAY), false);
  assert.equal(weighInIsDue([], 0, TODAY), false);
  const entries = [{ date: '2026-12-13' }, { date: '2026-12-20' }];
  assert.equal(weighInBefore(entries, '2026-12-19').date, '2026-12-13');
  assert.equal(weighInBefore(entries, '2026-12-01'), null);
});

test('the next workout follows the list, then your own order', () => {
  const templates = ['push', 'pull', 'legs', 'upper'].map((id, order) => ({ id, order }));
  const next = (...ids) => nextTemplate([...templates].reverse(), ids.map((templateId, i) => ({ templateId, date: TODAY, startedAt: i, finishedAt: i + 1 })))?.id;
  assert.equal(next(), 'push');
  assert.equal(next('push'), 'pull');
  assert.equal(next('upper'), 'push');
  assert.equal(next('push', 'pull', 'legs', 'push', 'pull', 'legs'), 'push');
  assert.equal(next('push', 'pull', 'deleted', null), 'legs');
  assert.equal(next('push', 'push'), 'push');
  assert.equal(nextTemplate([], []), null);
  const done = (templateId, date, startedAt) => ({ templateId, date, startedAt, finishedAt: startedAt });
  assert.equal(nextTemplate(templates, [done('pull', '2026-12-21', 1), done('push', '2026-12-20', 2)]).id, 'legs', 'by day, not by when it was entered');
});
