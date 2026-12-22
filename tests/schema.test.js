import test from 'node:test';
import assert from 'node:assert/strict';
import { STORE_NAMES, cleanRecord, cleanSnapshot, migrateSnapshot, stampRecord } from '../js/schema.js';
import { backupIsDue, buildBackup, readBackup } from '../js/backup.js';
import { sampleSnapshot } from './sample-data.js';

const stamps = { createdAt: 1, updatedAt: 1 };
const food = { id: 'a', date: '2026-12-21', type: 'snack', name: ' Granola bar ', calories: 190, protein: 4, ...stamps };
const workout = (kind, set, more = {}) => ({
  id: 'w', date: '2026-12-21', name: 'Push', templateId: null, startedAt: 1, finishedAt: null,
  exercises: [{ exerciseId: 'x', name: 'X', kind, sets: [set] }], ...stamps, ...more,
});

test('records are trimmed, and unknown fields are kept', () => {
  assert.deepEqual(cleanRecord('food', { ...food, note: 'x' }), { ...food, name: 'Granola bar', note: 'x' });
});

test('bad records are refused with the field named', () => {
  for (const [change, field] of [
    [{ calories: '190' }, 'calories'], [{ calories: NaN }, 'calories'], [{ protein: -1 }, 'protein'],
    [{ date: '2026-02-30' }, 'date'], [{ type: 'brunch' }, 'type'], [{ name: '  ' }, 'name'],
  ]) assert.throws(() => cleanRecord('food', { ...food, ...change }), new RegExp(`food\\.${field} must be`));
  assert.throws(() => cleanRecord('meals', food), /Unknown store/);
  assert.throws(() => cleanRecord('settings', { key: 'weighInDay', value: 7 }), /weighInDay/);
  assert.deepEqual(cleanRecord('settings', { key: 'newThing', value: 'ok' }), { key: 'newThing', value: 'ok' });
});

test('each exercise kind has its own sets, and only done sets must be filled in', () => {
  const setOf = (kind, set) => cleanRecord('workouts', workout(kind, set)).exercises[0].sets[0];
  assert.deepEqual(setOf('lift', { weight: 95, reps: 8, done: true }), { weight: 95, reps: 8, done: true });
  assert.deepEqual(setOf('lift', {}), { weight: null, reps: null, done: false });
  assert.deepEqual(setOf('bodyweight', { reps: 8, done: true }), { reps: 8, addedWeight: 0, done: true });
  assert.deepEqual(setOf('cardio', { seconds: 600, done: true }), { seconds: 600, miles: null, done: true });
  assert.throws(() => setOf('lift', { weight: 95, reps: null, done: true }), /sets\[0\]\.reps/);
  assert.throws(() => setOf('cardio', { done: true }), /seconds/);
});

test('stamping adds an id once and keeps createdAt', () => {
  const first = stampRecord('food', { name: 'A' }, 5, () => 'new');
  assert.deepEqual(first, { name: 'A', id: 'new', createdAt: 5, updatedAt: 5 });
  assert.deepEqual(stampRecord('food', first, 9, () => 'other'), { name: 'A', id: 'new', createdAt: 5, updatedAt: 9 });
  assert.equal('id' in stampRecord('sleep', { date: '2026-12-21', hours: 8 }, 5, () => 'x'), false);
});

test('migrations run in order, and a missing step is an error', () => {
  const steps = {
    2: (s) => ({ ...s, log: [...s.log, 2] }),
    3: (s) => ({ ...s, log: [...s.log, 3] }),
  };
  assert.deepEqual(migrateSnapshot({ log: [] }, 1, 3, steps).log, [2, 3]);
  assert.deepEqual(migrateSnapshot({ log: [] }, 2, 3, steps).log, [3]);
  assert.throws(() => migrateSnapshot({ log: [] }, 1, 4, steps), /No migration to data format 4/);
});

test('the sample data follows the format and uses every store', () => {
  const sample = sampleSnapshot('2026-12-21');
  assert.deepEqual(cleanSnapshot(sample), sample);
  for (const store of STORE_NAMES) assert.ok(sample[store].length > 0, store);
});

test('a backup brings everything back', () => {
  const sample = sampleSnapshot('2026-12-21', 30);
  const { snapshot, exportedAt } = readBackup(buildBackup(sample, 1234));
  assert.equal(exportedAt, 1234);
  assert.deepEqual(snapshot, { ...sample, settings: [...sample.settings, { key: 'lastBackupAt', value: 1234 }] });
});

test('files that are not good backups are refused', () => {
  const file = JSON.parse(buildBackup({ food: [food] }, 1));
  const read = (change) => () => readBackup(JSON.stringify({ ...file, ...change }));
  assert.throws(() => readBackup('hello'), /not a Rep & Plate backup/);
  assert.throws(() => readBackup('null'), /not a Rep & Plate backup/);
  assert.throws(read({ app: 'other' }), /not a Rep & Plate backup/);
  assert.throws(read({ data: null }), /not a Rep & Plate backup/);
  assert.throws(read({ formatVersion: 999 }), /newer version/);
  assert.throws(read({ data: { food: [{ ...food, calories: 'lots' }] } }), /damaged.*Record 1 in food/);
});

test('the backup reminder starts 2 weeks after the last backup or first use', () => {
  const day = 86400000;
  assert.equal(backupIsDue({ lastBackupAt: null, installedAt: null }, 99 * day), false);
  assert.equal(backupIsDue({ lastBackupAt: null, installedAt: day }, 14 * day), false);
  assert.equal(backupIsDue({ lastBackupAt: null, installedAt: day }, 16 * day), true);
  assert.equal(backupIsDue({ lastBackupAt: 10 * day, installedAt: day }, 16 * day), false);
});
