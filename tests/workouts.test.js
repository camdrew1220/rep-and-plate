import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanRecord, stampRecord } from '../js/schema.js';
import { SEED_EXERCISES, SEED_TEMPLATES, SEED_VERSION, seedRecords } from '../js/workout-seed.js';
import {
  activeWorkout, completeSet, copySet, exerciseHistory, finishWorkout, formatClock, formatMinutes, formatSets, hintFor, lastTime, newEntry,
  lengthInMinutes, newRecords, newWorkout, openSets, recordSummary, recordsIn, summaryLine,
} from '../js/workouts.js';

const lift = (...sets) => ({ exerciseId: 'bench', name: 'Bench', kind: 'lift', sets: sets.map(([weight, reps, done = true]) => ({ weight, reps, done })) });
const pullUps = (...sets) => ({ exerciseId: 'pull', name: 'Pull-up', kind: 'bodyweight', sets: sets.map(([reps, addedWeight = 0]) => ({ reps, addedWeight, done: true })) });
const workout = (date, exercises, extra) =>
  ({ id: `w-${date}`, date, name: 'Push', templateId: null, startedAt: 1e6, finishedAt: 4e6, notes: '', exercises, ...extra });
const EXERCISES = [{ id: 'bench', name: 'Bench', kind: 'lift' }, { id: 'pull', name: 'Pull-up', kind: 'bodyweight' }];
const TEMPLATE = { id: 't', name: 'Push', exercises: [{ exerciseId: 'bench', sets: 3, reps: '8' }, { exerciseId: 'pull', sets: 2, reps: '' }, { exerciseId: 'gone', sets: 2, reps: '' }] };

test('built-ins are valid, linked, and added once', () => {
  const seed = seedRecords(0);
  for (const store of ['exercises', 'templates']) for (const record of seed[store]) cleanRecord(store, stampRecord(store, record, 1));
  const ids = SEED_EXERCISES.map(({ id }) => id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(SEED_EXERCISES.map(({ name }) => name)).size, ids.length);
  for (const template of SEED_TEMPLATES) for (const { exerciseId } of template.exercises) assert.ok(ids.includes(exerciseId), exerciseId);
  assert.deepEqual(SEED_TEMPLATES.map(({ name }) => name), ['Push', 'Pull', 'Legs', 'Upper', 'Lower']);
  assert.equal(seedRecords(SEED_VERSION), null);
  assert.ok(!seedRecords(0, { exercises: [{ id: ids[0] }], templates: [] }).exercises.some(({ id }) => id === ids[0]), 'edited ones are kept');
});

test('starting a template plans its sets and skips missing exercises', () => {
  const history = [workout('2026-01-01', [pullUps([8, 25], [6, 10])])];
  const started = newWorkout({ template: TEMPLATE, exercises: EXERCISES, workouts: history, date: '2026-01-05', now: 5 });
  assert.deepEqual(started.exercises.map(({ sets }) => sets.length), [3, 2]);
  assert.deepEqual(started.exercises[1].sets.map(({ addedWeight }) => addedWeight), [25, 10], 'added weight carries over');
  cleanRecord('workouts', stampRecord('workouts', started, 5, () => 'x'));
  assert.equal(newEntry(EXERCISES[1], history, started).sets.length, 2, 'as many as last time');
  assert.equal(newWorkout({ template: null, exercises: [], workouts: [], date: '2026-01-05', now: 5 }).exercises.length, 0);
});

test('last time is the latest finished workout before this one', () => {
  const history = [
    workout('2026-01-03', [lift([140, 8], [140, 5, false])]), workout('2026-01-01', [lift([135, 8])]),
    workout('2026-01-04', [lift([200, 1])], { finishedAt: null }), workout('2026-01-04', [lift([150, null, false])], { id: 'none-done' }),
  ];
  assert.deepEqual(lastTime(history, 'bench', 'lift'), { date: '2026-01-03', workoutId: 'w-2026-01-03', sets: [{ weight: 140, reps: 8, done: true }] });
  assert.equal(lastTime(history, 'bench', 'lift', history[0]).date, '2026-01-01');
  assert.equal(lastTime(history, 'bench', 'lift', history[1]), null);
  assert.equal(activeWorkout(history).date, '2026-01-04');
});

test('suggestions follow last time until the weight changes', () => {
  const last = lift([135, 8], [135, 7], [145, 5]).sets;
  const blank = lift([null, null, false], [null, null, false], [null, null, false], [null, null, false]);
  assert.deepEqual([0, 1, 2, 3].map((i) => hintFor(blank, i, last)), [
    { weight: 135, reps: 8 }, { weight: 135, reps: 7 }, { weight: 145, reps: 5 }, { weight: 145, reps: 5 }]);
  const heavier = lift([140, 8], [null, null, false], [null, null, false]);
  assert.deepEqual(hintFor(heavier, 1, last), { weight: 140, reps: 7 });
  assert.deepEqual(hintFor(heavier, 2, last), { weight: 140, reps: 5 });
  assert.deepEqual(hintFor(heavier, 1), { weight: 140, reps: 8 }, 'first time: the set before');
  assert.deepEqual(hintFor(blank, 0), { weight: null, reps: null });
});

test('ticking fills blanks from the suggestion, or asks for the number', () => {
  assert.deepEqual(completeSet('lift', { weight: null, reps: 9, done: false }, { weight: 135, reps: 8 }), { weight: 135, reps: 9, done: true });
  assert.equal(completeSet('lift', { weight: 135, reps: null, done: false }, {}), null);
  assert.deepEqual(completeSet('lift', { weight: 0, reps: 0, done: false }, { weight: 5, reps: 5 }), { weight: 0, reps: 0, done: true });
  const run = { seconds: 1200, miles: null, done: false };
  assert.equal(completeSet('cardio', run, { seconds: 900, miles: 2 }).miles, null, 'an old distance is not added to a new time');
  assert.equal(completeSet('cardio', { ...run, seconds: null }, { seconds: 900, miles: 2 }).miles, 2);
  assert.deepEqual(copySet(lift([135, 8])), { weight: 135, reps: 8, done: false });
});

test('finishing keeps ticked sets only', () => {
  const now = 100 * 60000;
  const open = workout('2026-01-01', [lift([135, 8], [135, 7, false], [null, null, false]), lift([null, null, false])],
    { startedAt: 0, finishedAt: null, updatedAt: now - 60000, restEndsAt: 5 });
  assert.deepEqual(openSets(open), { filled: 1, blank: 2 });
  const finished = finishWorkout(open, now);
  assert.equal(finished.finishedAt, now);
  assert.ok(!('restEndsAt' in finished));
  assert.deepEqual(finished.exercises.map(({ sets }) => sets.length), [1]);
  assert.equal(finishWorkout(open, now, { countFilled: true }).exercises[0].sets.length, 2);
  assert.equal(finishWorkout(open, now * 20).finishedAt, now - 60000, 'forgotten: ends at the last change');
  assert.equal(summaryLine(finished), '1 exercise · 1 set · 1 h 40 min');
});

test('personal records', () => {
  const types = (kind, set, earlier) => newRecords(kind, set, earlier).map(({ type }) => type);
  const before = lift([135, 8], [145, 5]).sets;
  assert.deepEqual(types('lift', { weight: 150, reps: 1 }, before), ['weight']);
  assert.deepEqual(types('lift', { weight: 135, reps: 9 }, before), ['reps', 'oneRepMax']);
  assert.deepEqual(types('lift', { weight: 135, reps: 8 }, before), [], 'a tie is no record');
  assert.deepEqual(types('lift', { weight: 125, reps: 7 }, [...before, { weight: 125, reps: 6 }]), [], 'more reps were done with more weight');
  assert.deepEqual(types('lift', { weight: 200, reps: 0 }, before), []);
  assert.deepEqual(types('lift', { weight: 150, reps: 1 }, []), [], 'the first time is a starting point');
  assert.deepEqual(types('bodyweight', { reps: 9, addedWeight: 0 }, pullUps([8]).sets), ['reps']);
  assert.deepEqual(types('bodyweight', { reps: 5, addedWeight: 10 }, pullUps([8]).sets), ['weight']);
  assert.deepEqual(types('cardio', { seconds: 900, miles: 2 }, [{ seconds: 1000, miles: null }]), ['distance']);
});

test('records in a workout compare with everything before each set', () => {
  const history = [workout('2026-01-01', [lift([135, 8])]), workout('2026-01-09', [lift([300, 8])])];
  const current = workout('2026-01-05', [lift([140, 8], [145, 8], [145, 8]), pullUps([5], [9])]);
  const records = recordsIn(current, [...history, current]);
  assert.deepEqual(current.exercises[0].sets.map((set) => records.has(set)), [true, true, false]);
  assert.equal(records.size, 2, 'nothing for a first-ever exercise');
  assert.deepEqual(recordSummary(current, history).map(({ label }) => label), ['Heaviest weight: 145 lb', 'Best estimated one-rep max: 184 lb']);
});

test('wording', () => {
  assert.equal(formatSets('lift', lift([135, 8], [135, 7], [142.5, 5]).sets), '135 lb × 8, 7 · 142.5 lb × 5');
  assert.equal(formatSets('bodyweight', pullUps([8], [6, 25]).sets), '8 reps · 6 reps + 25 lb');
  assert.equal(formatSets('cardio', [{ seconds: 1230, miles: 2.25 }]), '20.5 min · 2.25 mi');
  assert.equal(formatMinutes(3600), '1 h');
  assert.equal(formatClock(65.9), '1:05');
  assert.equal(formatClock(3725), '1:02:05');
  const { bests, sessions } = exerciseHistory([workout('2026-01-01', [lift([135, 8], [145, 3])])], 'bench', 'lift');
  assert.deepEqual(bests, [['Heaviest set', '145 lb × 3'], ['Estimated one-rep max', '171 lb']]);
  assert.equal(sessions.length, 1);
});

test('a workout logged later belongs to its day and has no made-up length', () => {
  const older = workout('2026-12-10', [lift([100, 8])]);
  const newer = workout('2026-12-20', [lift([150, 8])]);
  const make = (workouts) => newWorkout({ template: TEMPLATE, exercises: EXERCISES, workouts, date: '2026-12-15', now: Date.now(), loggedLater: true });
  const late = make([older, newer]);
  assert.equal(late.startedAt, new Date(2026, 11, 15, 12).getTime());
  assert.equal(lastTime([older, newer], 'bench', 'lift', late).date, '2026-12-10', 'not the later one');
  assert.equal(make([late]).startedAt, late.startedAt + 60000, 'a second one that day comes after');
  const done = { ...late, exercises: [lift([110, 8])] };
  const plain = finishWorkout(done, Date.now());
  assert.equal(lengthInMinutes(plain), null);
  assert.equal(summaryLine(plain), '1 exercise · 1 set');
  const timed = finishWorkout({ ...done, minutes: 50 }, Date.now());
  assert.equal(lengthInMinutes(timed), 50);
  assert.ok(!('minutes' in timed));
});
