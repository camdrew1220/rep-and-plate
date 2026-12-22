// What the Progress tab shows, worked out from stored records. No browser APIs here.

import { closestTo } from './charts.js';
import { addDays, dayRange, daysBetween, startOfWeek, weekday } from './dates.js';
import { targetsOn } from './targets.js';
import { estimatedOneRepMax, foodTotals, isFinished, waterTotal } from './totals.js';

/** Days covered by each choice. Three months is 13 full weeks. */
export const RANGE_DAYS = { week: 7, month: 30, quarter: 91 };

export function groupBy(records, keyOf) {
  const groups = new Map();
  for (const record of records) {
    const key = keyOf(record);
    if (groups.has(key)) groups.get(key).push(record);
    else groups.set(key, [record]);
  }
  return groups;
}

// ---- Food, water and sleep ----

/**
 * One row per day from `from` to `to`: { day, calories, protein, water, sleep, targets }.
 * A value is null when nothing was logged, which is not the same as zero.
 */
export function dailyRows({ food, water, sleep, targets }, from, to) {
  const foodByDay = groupBy(food, (entry) => entry.date);
  const waterByDay = groupBy(water, (log) => log.date);
  const sleepByDay = new Map(sleep.map((night) => [night.date, night.hours]));
  return dayRange(from, to).map((day) => {
    const eaten = foodByDay.has(day) ? foodTotals(foodByDay.get(day)) : null;
    return {
      day,
      calories: eaten?.calories ?? null,
      protein: eaten?.protein ?? null,
      water: waterByDay.has(day) ? waterTotal(waterByDay.get(day)) : null,
      sleep: sleepByDay.get(day) ?? null,
      targets: targetsOn(targets, day),
    };
  });
}

/**
 * Average and target hits for one measure over logged days: { average, logged, hits }.
 * Today is left out, because a half-finished day would pull the average down. Sleep is
 * already complete in the morning, so today counts for it.
 */
export function summarize(rows, measure, today) {
  const counted = rows.filter((row) => row[measure] != null && (measure === 'sleep' || row.day < today));
  if (!counted.length) return { average: null, logged: 0, hits: 0 };
  return {
    average: counted.reduce((sum, row) => sum + row[measure], 0) / counted.length,
    logged: counted.length,
    hits: counted.filter((row) => row[measure] >= row.targets[measure]).length,
  };
}

/** Averages for each calendar week in `rows`, oldest first. Give it whole weeks. */
export function weeklyAverages(rows, today) {
  return [...groupBy(rows, (row) => startOfWeek(row.day))].map(([week, days]) => ({
    week,
    calories: summarize(days, 'calories', today).average,
    protein: summarize(days, 'protein', today).average,
    water: summarize(days, 'water', today).average,
    sleep: summarize(days, 'sleep', today).average,
  }));
}

// ---- Body weight ----

export const weightPoints = (weighIns) =>
  weighIns.map(({ date, pounds }) => ({ day: date, value: pounds })).sort((a, b) => (a.day < b.day ? -1 : 1));

/**
 * Change over the last 4 weeks: the newest weigh-in against the one closest to 28 days
 * before it (3 to 5 weeks). Null when there is no such pair or the newest is over 4 weeks old.
 */
export function fourWeekChange(points, today) {
  const latest = points.at(-1);
  if (!latest || daysBetween(latest.day, today) > 28) return null;
  const earlier = closestTo(points, addDays(latest.day, -28), 7);
  return earlier && { pounds: latest.value - earlier.value, since: earlier.day };
}

// ---- Lifts ----

/**
 * Every lift with at least one finished set, most recently trained first:
 * { exerciseId, name, sessions: [{ day, weight, reps, oneRepMax }] }, oldest session first.
 * `weight` is the heaviest set of the day (`reps` at that weight). `oneRepMax` is the best
 * estimate from any set of the day, which may be a lighter set with more reps.
 */
export function liftHistory(workouts, exercises = []) {
  const names = new Map(exercises.map(({ id, name }) => [id, name]));
  const lifts = new Map();
  const finished = workouts.filter(isFinished).sort((a, b) => (a.date === b.date ? a.startedAt - b.startedAt : a.date < b.date ? -1 : 1));
  for (const workout of finished) {
    for (const { exerciseId, name, kind, sets } of workout.exercises) {
      const done = kind === 'lift' ? sets.filter((set) => set.done && set.weight > 0 && set.reps > 0) : [];
      if (!done.length) continue;
      if (!lifts.has(exerciseId)) lifts.set(exerciseId, { exerciseId, sessions: [] });
      const lift = lifts.get(exerciseId);
      lift.name = names.get(exerciseId) ?? name;
      let session = lift.sessions.at(-1);
      if (session?.day !== workout.date) lift.sessions.push(session = { day: workout.date, weight: 0, reps: 0, oneRepMax: 0 });
      for (const { weight, reps } of done) {
        if (weight > session.weight || (weight === session.weight && reps > session.reps)) Object.assign(session, { weight, reps });
        session.oneRepMax = Math.max(session.oneRepMax, estimatedOneRepMax(weight, reps));
      }
    }
  }
  return [...lifts.values()].sort((a, b) =>
    b.sessions.at(-1).day.localeCompare(a.sessions.at(-1).day) || a.name.localeCompare(b.name));
}

/**
 * Change in a session value since `from`: the newest session against the last one before
 * `from`, or the first one after it. Null when there is nothing to compare in that time.
 */
export function liftChange(sessions, from, field = 'weight') {
  const latest = sessions.at(-1);
  if (!latest || latest.day < from) return null;
  const base = sessions.findLast((session) => session.day < from) ?? sessions[0];
  return base === latest ? null : latest[field] - base[field];
}

// ---- Calendar ----

/** The first day of the month `count` months away from the month of `day`. */
export function addMonths(day, count) {
  const [year, month] = day.split('-').map(Number);
  const index = year * 12 + month - 1 + count;
  return `${String(Math.floor(index / 12)).padStart(4, '0')}-${String((index % 12) + 1).padStart(2, '0')}-01`;
}

/**
 * Everything logged, by day: { firstDay, on }. `on(day)` gives { day, food, water, sleep,
 * weighIn, workouts, totals, targets, metGoals, isEmpty }. Only finished workouts count.
 * `metGoals` is true when calories, protein and water all reached that day's targets.
 */
export function dayLogs({ food, water, sleep, weighIns, workouts, targets }) {
  const finished = workouts.filter(isFinished).sort((a, b) => a.startedAt - b.startedAt);
  const [foodOn, waterOn, sleepOn, weighInOn, workoutsOn] = [food, water, sleep, weighIns, finished]
    .map((records) => groupBy(records, (record) => record.date));
  const firstDay = [foodOn, waterOn, sleepOn, weighInOn, workoutsOn].flatMap((days) => [...days.keys()]).sort()[0] ?? null;
  const on = (day) => {
    const log = {
      day,
      food: foodOn.get(day) ?? [],
      water: (waterOn.get(day) ?? []).toSorted((a, b) => a.createdAt - b.createdAt),
      sleep: sleepOn.get(day)?.[0] ?? null,
      weighIn: weighInOn.get(day)?.[0] ?? null,
      workouts: workoutsOn.get(day) ?? [],
      targets: targetsOn(targets, day),
    };
    const totals = { ...foodTotals(log.food), water: waterTotal(log.water) };
    return {
      ...log,
      totals,
      metGoals: ['calories', 'protein', 'water'].every((key) => totals[key] >= log.targets[key]),
      isEmpty: !log.food.length && !log.water.length && !log.sleep && !log.weighIn && !log.workouts.length,
    };
  };
  return { firstDay, on };
}

/** Cells for a month's calendar: null before the 1st, then `logOn(day)` for each day. */
export function monthCells(month, logOn) {
  const first = addMonths(month, 0);
  return [...Array(weekday(first)).fill(null), ...dayRange(first, addDays(addMonths(month, 1), -1)).map(logOn)];
}

/** One line for an exercise in a workout: "3 sets · top 135 lb × 8", "2.5 mi · 24 min". */
export function describeExercise({ kind, sets }) {
  const done = sets.filter((set) => set.done);
  const number = (value) => value.toLocaleString('en-US', { maximumFractionDigits: 2 });
  const count = `${done.length} ${done.length === 1 ? 'set' : 'sets'}`;
  if (!done.length) return 'No sets done';
  if (kind === 'lift') {
    const top = done.reduce((best, set) => (set.weight > best.weight || (set.weight === best.weight && set.reps > best.reps) ? set : best));
    return `${count} · top ${number(top.weight)} lb × ${top.reps}`;
  }
  if (kind === 'bodyweight') {
    const top = done.reduce((best, set) => (set.addedWeight > best.addedWeight || (set.addedWeight === best.addedWeight && set.reps > best.reps) ? set : best));
    return `${count} · best ${top.reps} reps${top.addedWeight ? ` with +${number(top.addedWeight)} lb` : ''}`;
  }
  const miles = done.reduce((sum, set) => sum + (set.miles ?? 0), 0);
  const minutes = Math.round(done.reduce((sum, set) => sum + set.seconds, 0) / 60);
  return [miles > 0 && `${number(miles)} mi`, `${minutes} min`].filter(Boolean).join(' · ');
}
