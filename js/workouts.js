// Workout logic: starting and finishing, last-time numbers, personal records, wording.
// No browser APIs. "Counted" sets are ticked ones; only finished workouts are history.

import { dayToDate } from './dates.js';
import { estimatedOneRepMax, isFinished } from './totals.js';

export const KIND_NAMES = { lift: 'Lift', bodyweight: 'Bodyweight', cardio: 'Cardio' };

// ---- Order ----

/** Oldest first. A workout moved to another day counts on that day. */
export const byTime = (a, b) => a.date.localeCompare(b.date) || a.startedAt - b.startedAt;

export const finishedNewestFirst = (workouts) => workouts.filter(isFinished).sort((a, b) => byTime(b, a));

export const activeWorkout = (workouts) => workouts.filter((workout) => !isFinished(workout)).sort(byTime).at(-1) ?? null;

export const sortTemplates = (templates) => [...templates].sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);

// ---- Sets ----

export const doneSets = (entry) => entry.sets.filter((set) => set.done);

/** The fields that must be filled in before a set can be ticked. */
export const REQUIRED_FIELDS = { lift: ['weight', 'reps'], bodyweight: ['reps'], cardio: ['seconds'] };

export function blankSet(kind, addedWeight = 0) {
  if (kind === 'lift') return { weight: null, reps: null, done: false };
  if (kind === 'bodyweight') return { reps: null, addedWeight, done: false };
  return { seconds: null, miles: null, done: false };
}

/** A new set with the numbers of the one before it. */
export const copySet = (entry) => (entry.sets.length ? { ...entry.sets.at(-1), done: false } : blankSet(entry.kind));

/** The most recent earlier time an exercise was done: { date, workoutId, sets } or null. */
export function lastTime(workouts, exerciseId, kind, before = null) {
  for (const workout of finishedNewestFirst(workouts)) {
    if (before && (workout.id === before.id || byTime(workout, before) >= 0)) continue;
    const sets = workout.exercises.filter((entry) => entry.exerciseId === exerciseId && entry.kind === kind).flatMap(doneSets);
    if (sets.length) return { date: workout.date, workoutId: workout.id, sets };
  }
  return null;
}

/**
 * What to suggest in the empty fields of set `index`. Normally the same set from last time.
 * Once the weight differs from last time, the weight in use now carries on instead.
 */
export function hintFor(entry, index, lastSets = []) {
  const before = entry.sets[index - 1];
  const previous = before && { ...hintFor(entry, index - 1, lastSets), ...filledIn(before) };
  const last = lastSets[index];
  if (entry.kind === 'cardio') return { seconds: null, miles: null, ...(last ?? previous) };
  if (entry.kind === 'bodyweight') return { reps: last?.reps ?? previous?.reps ?? null };
  const changedWeight = previous?.weight != null && previous.weight !== lastSets[index - 1]?.weight;
  return {
    weight: changedWeight ? previous.weight : last?.weight ?? previous?.weight ?? null,
    reps: last?.reps ?? previous?.reps ?? null,
  };
}
const filledIn = (set) => Object.fromEntries(Object.entries(set).filter(([, value]) => value != null));

/** The set as it would be ticked: empty fields take the suggestion. Null when a number is still missing. */
export function completeSet(kind, set, hint) {
  const complete = { ...set, done: true };
  const isBlank = REQUIRED_FIELDS[kind].every((field) => set[field] == null);
  for (const field of REQUIRED_FIELDS[kind]) complete[field] ??= hint[field] ?? null;
  // Distance is optional, so it is only suggested along with the time it was done in.
  if (kind === 'cardio' && isBlank) complete.miles ??= hint.miles ?? null;
  return REQUIRED_FIELDS[kind].every((field) => complete[field] != null) ? complete : null;
}

// ---- Starting and finishing ----

const planEntry = (exercise, count, reps, last) => ({
  exerciseId: exercise.id, name: exercise.name, kind: exercise.kind, goal: reps,
  sets: Array.from({ length: count }, (_, i) => blankSet(exercise.kind, (last?.sets[i] ?? last?.sets.at(-1))?.addedWeight ?? 0)),
});

/** An exercise added while logging: as many sets as last time, or one for cardio and three for the rest. */
export function newEntry(exercise, workouts, before) {
  const last = lastTime(workouts, exercise.id, exercise.kind, before);
  return planEntry(exercise, last?.sets.length ?? (exercise.kind === 'cardio' ? 1 : 3), '', last);
}

/** The start time given to a workout logged after its day: noon, or just after the other workouts of that day. */
export const laterStart = (workouts, date) =>
  Math.max(dayToDate(date).getTime(), ...workouts.filter((workout) => workout.date === date).map(({ startedAt }) => startedAt + 60000));

/** A new unfinished workout. `template` may be null for an empty one. `loggedLater` is for one done on an earlier day. */
export function newWorkout({ template, exercises, workouts, date, now, loggedLater = false }) {
  const startedAt = loggedLater ? laterStart(workouts, date) : now;
  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  return {
    date, name: template?.name ?? 'Workout', templateId: template?.id ?? null, startedAt, finishedAt: null, notes: '',
    ...(loggedLater && { loggedLater }),
    exercises: (template?.exercises ?? []).filter(({ exerciseId }) => byId.has(exerciseId)).map(({ exerciseId, sets, reps }) => {
      const exercise = byId.get(exerciseId);
      return planEntry(exercise, sets, reps, lastTime(workouts, exerciseId, exercise.kind, loggedLater ? { date, startedAt } : null));
    }),
  };
}

/** Sets not ticked: `filled` have all their numbers typed in, `blank` do not. */
export function openSets(workout) {
  let filled = 0;
  let blank = 0;
  for (const { kind, sets } of workout.exercises) {
    for (const set of sets) {
      if (set.done) continue;
      if (REQUIRED_FIELDS[kind].every((field) => set[field] != null)) filled++;
      else blank++;
    }
  }
  return { filled, blank };
}

/** The workout with only its ticked sets. With `countFilled`, sets with all numbers typed in count too. */
export function keepDone(workout, { countFilled = false } = {}) {
  const exercises = workout.exercises.map((entry) => ({
    ...entry,
    sets: doneSets(countFilled ? { sets: entry.sets.map((set) => completeSet(entry.kind, set, {}) ?? set) } : entry),
  })).filter(({ sets }) => sets.length);
  return { ...workout, exercises };
}

const FORGOTTEN_AFTER = 45 * 60000;

/**
 * Ends a workout. If nothing was logged for a long while, it ended at the last change, not now.
 * One logged later takes the length typed in, or none.
 */
export function finishWorkout(workout, now, options) {
  const { restEndsAt, minutes, ...rest } = keepDone(workout, options);
  if (workout.loggedLater) return { ...rest, finishedAt: workout.startedAt + (minutes ?? 0) * 60000 };
  const lastChange = Math.max(workout.updatedAt ?? now, workout.startedAt);
  return { ...rest, finishedAt: now - lastChange > FORGOTTEN_AFTER ? lastChange : now };
}

// ---- Personal records ----

const best = (sets, value) => sets.reduce((max, set) => Math.max(max, value(set)), 0);

/** Records `set` beats, given every counted set before it. The first time ever is a starting point, not a record. */
export function newRecords(kind, set, earlier) {
  if (!earlier.length) return [];
  const records = [];
  const add = (type, label) => records.push({ type, label });
  const load = kind === 'lift' ? 'weight' : 'addedWeight';
  if (kind === 'cardio') {
    if (set.miles > best(earlier, (s) => s.miles ?? 0)) add('distance', `Longest distance: ${formatWeight(set.miles)} mi`);
    if (set.seconds > best(earlier, (s) => s.seconds)) add('time', `Longest time: ${formatMinutes(set.seconds)}`);
    return records;
  }
  if (!(set.reps > 0)) return [];
  const counted = earlier.filter((s) => s.reps > 0);
  if (set[load] > best(counted, (s) => s[load])) {
    add('weight', `${kind === 'lift' ? 'Heaviest weight' : 'Most added weight'}: ${formatWeight(set[load])} lb`);
  }
  // Fewer reps at this weight than already done with a heavier one is no record.
  if (counted.some((s) => s[load] === set[load]) && set.reps > best(counted.filter((s) => s[load] >= set[load]), (s) => s.reps)) {
    add('reps', `Most reps${set[load] > 0 || kind === 'lift' ? ` at ${kind === 'lift' ? '' : '+'}${formatWeight(set[load])} lb` : ''}: ${set.reps}`);
  }
  if (kind === 'lift') {
    const oneRepMax = estimatedOneRepMax(set.weight, set.reps);
    if (oneRepMax > best(counted, (s) => estimatedOneRepMax(s.weight, s.reps)) + 0.01) {
      add('oneRepMax', `Best estimated one-rep max: ${Math.round(oneRepMax)} lb`);
    }
  }
  return records;
}

/** Records set in a workout, by comparing each ticked set with everything before it. Returns Map(set → records). */
export function recordsIn(workout, workouts) {
  const earlier = new Map();
  const key = (entry) => `${entry.kind} ${entry.exerciseId}`;
  const wanted = new Set(workout.exercises.map(key));
  for (const other of workouts) {
    if (!isFinished(other) || other.id === workout.id || byTime(other, workout) >= 0) continue;
    for (const entry of other.exercises) {
      if (!wanted.has(key(entry))) continue;
      if (!earlier.has(key(entry))) earlier.set(key(entry), []);
      earlier.get(key(entry)).push(...doneSets(entry));
    }
  }
  const found = new Map();
  for (const entry of workout.exercises) {
    const before = earlier.get(key(entry)) ?? [];
    const hasHistory = before.length > 0;
    for (const set of doneSets(entry)) {
      const records = hasHistory ? newRecords(entry.kind, set, before) : [];
      if (records.length) found.set(set, records);
      before.push(set);
    }
  }
  return found;
}

/** The records of a finished workout for its summary: the last (best) of each type per exercise. */
export function recordSummary(workout, workouts) {
  const records = recordsIn(workout, workouts);
  return workout.exercises.flatMap((entry) => {
    const byType = new Map();
    for (const set of entry.sets) for (const record of records.get(set) ?? []) byType.set(record.type, record);
    return [...byType.values()].map((record) => ({ ...record, name: entry.name }));
  });
}

/** Best results ever for an exercise, as [label, text] pairs, and its sessions, newest first. */
export function exerciseHistory(workouts, exerciseId, kind) {
  const sessions = finishedNewestFirst(workouts).map((workout) => ({
    workoutId: workout.id, date: workout.date,
    sets: workout.exercises.filter((entry) => entry.exerciseId === exerciseId && entry.kind === kind).flatMap(doneSets),
  })).filter(({ sets }) => sets.length);
  const sets = sessions.flatMap((session) => session.sets);
  if (!sets.length) return { sessions, bests: [] };
  const topSet = (value) => sets.reduce((top, set) => (value(set) > value(top) ? set : top));
  const bests = [];
  if (kind === 'lift') {
    const heaviest = topSet((set) => set.weight * 10000 + set.reps);
    const strongest = topSet((set) => estimatedOneRepMax(set.weight, set.reps));
    bests.push(['Heaviest set', formatSet(kind, heaviest)]);
    if (strongest.weight > 0) bests.push(['Estimated one-rep max', `${Math.round(estimatedOneRepMax(strongest.weight, strongest.reps))} lb`]);
  } else if (kind === 'bodyweight') {
    bests.push(['Most reps', formatSet(kind, topSet((set) => set.reps * 10000 + set.addedWeight))]);
    const heaviest = topSet((set) => set.addedWeight * 10000 + set.reps);
    if (heaviest.addedWeight > 0) bests.push(['Most added weight', formatSet(kind, heaviest)]);
  } else {
    bests.push(['Longest time', formatMinutes(best(sets, (set) => set.seconds))]);
    const miles = best(sets, (set) => set.miles ?? 0);
    if (miles > 0) bests.push(['Longest distance', `${formatWeight(miles)} mi`]);
  }
  return { sessions, bests };
}

// ---- Wording ----

export const formatWeight = (value) => value.toLocaleString('en-US', { maximumFractionDigits: 2 });

export const toMinutes = (seconds) => (seconds == null ? null : Math.round(seconds / 6) / 10);

export function formatMinutes(seconds) {
  const minutes = toMinutes(seconds);
  if (minutes < 60) return `${minutes} min`;
  const whole = Math.round(minutes);
  return `${Math.floor(whole / 60)} h${whole % 60 ? ` ${whole % 60} min` : ''}`;
}

/** A clock such as 1:05 or 1:02:05. */
export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const pad = (n) => String(n).padStart(2, '0');
  const [hours, minutes] = [Math.floor(total / 3600), Math.floor(total / 60) % 60];
  return hours ? `${hours}:${pad(minutes)}:${pad(total % 60)}` : `${minutes}:${pad(total % 60)}`;
}

/** One set: "135 lb × 8", "8 reps + 25 lb", "20 min · 2 mi". */
export function formatSet(kind, set) {
  if (kind === 'lift') return `${formatWeight(set.weight)} lb × ${set.reps}`;
  if (kind === 'bodyweight') return `${set.reps} ${set.reps === 1 ? 'rep' : 'reps'}${set.addedWeight > 0 ? ` + ${formatWeight(set.addedWeight)} lb` : ''}`;
  return `${formatMinutes(set.seconds)}${set.miles ? ` · ${formatWeight(set.miles)} mi` : ''}`;
}

/** Sets in one line, with equal weights together: "135 lb × 8, 8, 7 · 145 lb × 5". */
export function formatSets(kind, sets) {
  if (kind === 'cardio') return sets.map((set) => formatSet(kind, set)).join(', ');
  const groups = [];
  for (const set of sets) {
    const load = kind === 'lift' ? set.weight : set.addedWeight;
    if (groups.at(-1)?.load === load) groups.at(-1).reps.push(set.reps);
    else groups.push({ load, reps: [set.reps] });
  }
  return groups.map(({ load, reps }) => {
    if (kind === 'lift') return `${formatWeight(load)} lb × ${reps.join(', ')}`;
    return `${reps.join(', ')} reps${load > 0 ? ` + ${formatWeight(load)} lb` : ''}`;
  }).join(' · ');
}

export const countSets = (workout) => workout.exercises.reduce((sum, entry) => sum + doneSets(entry).length, 0);

export const plural = (count, word) => `${count.toLocaleString('en-US')} ${word}${count === 1 ? '' : 's'}`;

/** Whole minutes from start to finish, at least 1. Null when a workout logged later has no length. */
export function lengthInMinutes({ startedAt, finishedAt, loggedLater }) {
  if (loggedLater && finishedAt === startedAt) return null;
  return Math.max(1, Math.round((finishedAt - startedAt) / 60000));
}

/** "5 exercises · 16 sets · 52 min" */
export function summaryLine(workout) {
  const parts = [plural(workout.exercises.length, 'exercise'), plural(countSets(workout), 'set')];
  const minutes = isFinished(workout) ? lengthInMinutes(workout) : null;
  if (minutes) parts.push(formatMinutes(minutes * 60));
  return parts.join(' · ');
}

/** Pounds lifted in all (weight × reps of lifts). */
export const totalLifted = (workout) => workout.exercises.filter(({ kind }) => kind === 'lift')
  .flatMap(doneSets).reduce((sum, set) => sum + set.weight * set.reps, 0);
