// Rules for the Today screen: daily totals, streaks, what's left, nudges and the next workout.

import { addDays, startOfWeek, weekday } from './dates.js';
import { targetsOn } from './targets.js';
import { foodTotals, isFinished, waterTotal } from './totals.js';

const groupByDay = (records) => {
  const days = new Map();
  for (const record of records) {
    if (days.has(record.date)) days.get(record.date).push(record);
    else days.set(record.date, [record]);
  }
  return days;
};

/** Returns a function: day → { calories, protein, water } eaten and drunk that day. */
export function dailyTotals(food, water) {
  const foodByDay = groupByDay(food);
  const waterByDay = groupByDay(water);
  return (day) => ({ ...foodTotals(foodByDay.get(day) ?? []), water: waterTotal(waterByDay.get(day) ?? []) });
}

/**
 * Days in a row that reached a target. `key` is calories, protein or water. Today adds to
 * the streak once it is reached, but does not break it before then.
 */
export function targetStreak(key, totalsOn, targetHistory, today) {
  const isHit = (day) => totalsOn(day)[key] >= targetsOn(targetHistory, day)[key];
  const hitToday = isHit(today);
  let days = 0;
  for (let day = hitToday ? today : addDays(today, -1); isHit(day); day = addDays(day, -1)) days++;
  return { days, hitToday };
}

/** Finished workouts in the week (Sunday to Saturday) that holds `day`. */
export function workoutsInWeek(workouts, day) {
  const from = startOfWeek(day);
  const to = addDays(from, 6);
  return workouts.filter((workout) => isFinished(workout) && workout.date >= from && workout.date <= to).length;
}

/** What is still missing to reach a target. Never negative. Whole numbers, rounded up. */
export const left = (total, target) => Math.max(0, Math.ceil(target - total));

/** "620 cal · 45 g protein to go". */
export function remainingText(totals, targets, isPast = false) {
  const calories = left(totals.calories, targets.calories);
  const protein = left(totals.protein, targets.protein);
  if (!calories && !protein) return 'Calorie and protein targets hit';
  const parts = [calories && `${calories.toLocaleString('en-US')} cal`, protein && `${protein.toLocaleString('en-US')} g protein`];
  return `${parts.filter(Boolean).join(' · ')} ${isPast ? 'short' : 'to go'}`;
}

/** True on the weigh-in day until a weight is logged. */
export const weighInIsDue = (weighIns, weighInDay, today) =>
  weekday(today) === weighInDay && !weighIns.some(({ date }) => date === today);

/** The latest weigh-in on or before `day`, or null. */
export const weighInBefore = (weighIns, day) =>
  weighIns.reduce((latest, entry) => (entry.date <= day && (!latest || entry.date > latest.date) ? entry : latest), null);

/**
 * The template to offer first. It repeats your own order: whatever followed the last
 * workout the time before. With no such history, it is the next template in the list.
 */
export function nextTemplate(templates, workouts) {
  const ordered = [...templates].sort((a, b) => a.order - b.order);
  const known = new Set(ordered.map(({ id }) => id));
  const done = workouts
    .filter((workout) => isFinished(workout) && known.has(workout.templateId))
    .sort((a, b) => a.date.localeCompare(b.date) || a.startedAt - b.startedAt)
    .map(({ templateId }) => templateId);
  if (!done.length) return ordered[0] ?? null;
  const last = done.at(-1);
  const before = done.lastIndexOf(last, -2);
  if (done.length > 1 && before >= 0) return ordered.find(({ id }) => id === done[before + 1]);
  return ordered[(ordered.findIndex(({ id }) => id === last) + 1) % ordered.length];
}
