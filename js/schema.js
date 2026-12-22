// The data format: stores, record rules and migrations. No browser APIs here.
// DATA.md explains every field. Change both together.

import { isDayKey } from './dates.js';
import { TARGET_LIMITS } from './targets.js';

/** Also the IndexedDB version. Raise it with a migration in MIGRATIONS below. */
export const FORMAT_VERSION = 1;

export const FOOD_TYPES = ['breakfast', 'lunch', 'dinner', 'snack'];
export const EXERCISE_KINDS = ['lift', 'bodyweight', 'cardio'];

export const SETTING_DEFAULTS = {
  weighInDay: 0, // 0 = Sunday
  bottleOunces: 24,
  restSeconds: 120,
  lastBackupAt: null,
  installedAt: null,
  seedVersion: 0, // which built-in exercises and templates have been added
};

// ---- Field rules: each returns the value to store, or throws ----

const fail = (path, need) => {
  throw new Error(`${path} must be ${need}`);
};
const number = (min, max) => (value, path) =>
  Number.isFinite(value) && value >= min && value <= max ? value : fail(path, `a number from ${min} to ${max}`);
const nullable = (rule) => (value, path) => (value == null ? null : rule(value, path));
const optional = (rule, fallback) => (value, path) => (value === undefined ? fallback : rule(value, path));
const oneOf = (values) => (value, path) => (values.includes(value) ? value : fail(path, `one of ${values.join(', ')}`));
const day = (value, path) => (isDayKey(value) ? value : fail(path, 'a YYYY-MM-DD day'));
const string = (value, path) => (typeof value === 'string' ? value : fail(path, 'text'));
const text = (value, path) => string(value, path).trim() || fail(path, 'filled in');
const flag = (value, path) => (typeof value === 'boolean' ? value : fail(path, 'true or false'));
const time = number(0, 8.64e15);
const list = (rule) => (value, path) =>
  Array.isArray(value) ? value.map((item, i) => rule(item, `${path}[${i}]`)) : fail(path, 'a list');
// Fields without a rule are kept as they are, so small additions need no migration.
const object = (fields) => (value, path) => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) fail(path, 'an object');
  const clean = { ...value };
  for (const [name, rule] of Object.entries(fields)) clean[name] = rule(value[name], `${path}.${name}`);
  return clean;
};

const count = number(0, 10000);
const pounds = number(0, 5000);
// Numbers may be blank while a set is being logged, but not once it is done.
const setRule = (required, others = {}) => (value, path) => {
  const done = value?.done === true;
  const fields = { done: optional(flag, false), ...others };
  for (const [name, rule] of Object.entries(required)) fields[name] = done ? rule : nullable(rule);
  return object(fields)(value, path);
};
const SET_RULES = {
  lift: setRule({ weight: pounds, reps: count }),
  bodyweight: setRule({ reps: count }, { addedWeight: optional(pounds, 0) }),
  cardio: setRule({ seconds: number(0, 86400) }, { miles: nullable(number(0, 1000)) }),
};
const loggedExercise = (value, path) => {
  const entry = object({ exerciseId: text, name: text, kind: oneOf(EXERCISE_KINDS) })(value, path);
  entry.sets = list(SET_RULES[entry.kind])(value.sets, `${path}.sets`);
  return entry;
};

const target = (name) => number(TARGET_LIMITS[name].min, TARGET_LIMITS[name].max);
const SETTING_RULES = {
  weighInDay: oneOf([0, 1, 2, 3, 4, 5, 6]),
  bottleOunces: number(1, 200),
  restSeconds: number(5, 3600),
  lastBackupAt: nullable(time),
  installedAt: nullable(time),
  seedVersion: count,
};
const setting = (value, path) => {
  const record = object({ key: text })(value, path);
  if (record.value === undefined) fail(`${path}.value`, 'set');
  const rule = Object.hasOwn(SETTING_RULES, record.key) ? SETTING_RULES[record.key] : null;
  if (rule) record.value = rule(record.value, `${path}.${record.key}`);
  return record;
};

// ---- Stores ----
// key: the primary key. byDate: has an index on `date` (stores keyed by date need none).

const stamps = { createdAt: time, updatedAt: time };

export const STORES = {
  food: {
    key: 'id',
    byDate: true,
    rule: object({
      id: text, date: day, type: oneOf(FOOD_TYPES), name: text,
      calories: number(0, 20000), protein: number(0, 2000), ...stamps,
    }),
  },
  water: { key: 'id', byDate: true, rule: object({ id: text, date: day, ounces: number(0, 1000), ...stamps }) },
  sleep: { key: 'date', rule: object({ date: day, hours: number(0, 24), ...stamps }) },
  weighIns: { key: 'date', rule: object({ date: day, pounds: number(20, 1500), ...stamps }) },
  exercises: {
    key: 'id',
    rule: object({
      id: text, name: text, kind: oneOf(EXERCISE_KINDS), group: optional(string, ''),
      builtIn: optional(flag, false), archived: optional(flag, false), ...stamps,
    }),
  },
  templates: {
    key: 'id',
    rule: object({
      id: text, name: text, order: optional(number(0, 1e6), 0), builtIn: optional(flag, false),
      exercises: list(object({ exerciseId: text, sets: number(1, 50), reps: optional(string, '') })), ...stamps,
    }),
  },
  workouts: {
    key: 'id',
    byDate: true,
    rule: object({
      id: text, date: day, name: text, templateId: nullable(text), startedAt: time, finishedAt: nullable(time),
      notes: optional(string, ''), exercises: list(loggedExercise), ...stamps,
    }),
  },
  targets: {
    key: 'date',
    rule: object({
      date: day, calories: target('calories'), protein: target('protein'), water: target('water'),
      weeklyWorkouts: target('weeklyWorkouts'), ...stamps,
    }),
  },
  settings: { key: 'key', rule: setting },
};

export const STORE_NAMES = Object.keys(STORES);

/** Checks a complete record and returns a clean copy. Throws an Error naming the bad field. */
export function cleanRecord(store, record) {
  if (!Object.hasOwn(STORES, store)) throw new Error(`Unknown store "${store}"`);
  return STORES[store].rule(record, store);
}

/** Adds what the app fills in itself: id, createdAt, updatedAt. */
export function stampRecord(store, record, now, makeId) {
  if (store === 'settings') return record;
  const stamped = { ...record, createdAt: record.createdAt ?? now, updatedAt: now };
  if (STORES[store].key === 'id') stamped.id ??= makeId();
  return stamped;
}

// ---- Migrations ----
// A snapshot is { storeName: [records] }. MIGRATIONS[n] turns a version n-1 snapshot
// into version n. The same steps upgrade the phone's database and older backup files.

export const MIGRATIONS = {
  // 2: (snapshot) => ({ ...snapshot, food: snapshot.food.map((entry) => ({ ...entry, fiber: 0 })) }),
};

export function migrateSnapshot(snapshot, fromVersion, toVersion = FORMAT_VERSION, migrations = MIGRATIONS) {
  let result = snapshot;
  for (let version = fromVersion + 1; version <= toVersion; version++) {
    if (!migrations[version]) throw new Error(`No migration to data format ${version}`);
    result = migrations[version](result);
  }
  return result;
}

/** Checks every record of a snapshot. Missing stores become empty lists. */
export function cleanSnapshot(snapshot) {
  const clean = {};
  for (const store of STORE_NAMES) {
    const records = snapshot[store] ?? [];
    if (!Array.isArray(records)) throw new Error(`${store} must be a list`);
    clean[store] = records.map((record, i) => {
      try {
        return cleanRecord(store, record);
      } catch (error) {
        throw new Error(`Record ${i + 1} in ${store}: ${error.message}`);
      }
    });
  }
  return clean;
}
