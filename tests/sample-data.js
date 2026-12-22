// Made-up data in the app's format, for tests and screenshots only.
// The same day always gives the same data.

import { addDays, dayRange, dayToDate, weekday } from '../js/dates.js';

const FOODS = {
  breakfast: [['Oatmeal with peanut butter', 520, 21], ['Eggs and toast', 480, 28]],
  lunch: [['Chicken burrito bowl', 820, 48], ['Turkey sandwich', 610, 36]],
  dinner: [['Pasta with meat sauce', 890, 44], ['Salmon and rice', 760, 46]],
  snack: [['Granola bar', 190, 4], ['Protein shake', 310, 32], ['Trail mix', 280, 8]],
};
const EXERCISES = [
  ['sample-bench', 'Sample bench press', 'lift', 'Chest'],
  ['sample-pull-up', 'Sample pull-up', 'bodyweight', 'Back'],
  ['sample-run', 'Sample run', 'cardio', 'Cardio'],
];

/** A complete snapshot covering `days` days up to and including `today`. */
export function sampleSnapshot(today, days = 100) {
  const start = addDays(today, 1 - days);
  const at = (day, hour) => dayToDate(day).getTime() + (hour - 12) * 3600000;
  const stamps = (day, hour) => ({ createdAt: at(day, hour), updatedAt: at(day, hour) });
  const data = {
    food: [], water: [], sleep: [], weighIns: [], workouts: [],
    exercises: EXERCISES.map(([id, name, kind, group]) => ({ id, name, kind, group, builtIn: false, archived: false, ...stamps(start, 8) })),
    templates: [{
      id: 'sample-template', name: 'Sample day', order: 0, builtIn: false,
      exercises: EXERCISES.map(([exerciseId, , kind]) => ({ exerciseId, sets: kind === 'cardio' ? 1 : 3, reps: kind === 'cardio' ? '' : '8–10' })),
      ...stamps(start, 8),
    }],
    targets: [{ date: start, calories: 2700, protein: 130, water: 90, weeklyWorkouts: 3, ...stamps(start, 8) }],
    settings: [{ key: 'installedAt', value: at(start, 8) }],
  };
  dayRange(start, today).forEach((date, i) => {
    Object.entries(FOODS).forEach(([type, foods], t) => {
      const [name, calories, protein] = foods[(i + t) % foods.length];
      data.food.push({ id: `food-${date}-${type}`, date, type, name, calories, protein, ...stamps(date, 8 + t * 4) });
    });
    // A second snack on some days, so that some days reach every target and others don't.
    if (i % 5 < 3) data.food.push({ id: `food-${date}-extra`, date, type: 'snack', name: 'Bagel with cream cheese', calories: 450, protein: 14, ...stamps(date, 21) });
    for (let n = 0; n < 4 + (i % 3); n++) data.water.push({ id: `water-${date}-${n}`, date, ounces: n % 2 ? 24 : 16, ...stamps(date, 9 + n * 2) });
    data.sleep.push({ date, hours: 6.5 + (i % 5) / 2, ...stamps(date, 8) });
    if (weekday(date) === 0) data.weighIns.push({ date, pounds: Math.round((150 + i * 0.07 + (i % 3) * 0.4) * 10) / 10, ...stamps(date, 8) });
    if ([1, 3, 5].includes(weekday(date))) {
      const weight = 95 + Math.floor(i / 14) * 5;
      data.workouts.push({
        id: `workout-${date}`, date, name: 'Sample day', templateId: 'sample-template', startedAt: at(date, 17), finishedAt: at(date, 18), notes: '',
        exercises: [
          { exerciseId: 'sample-bench', name: 'Sample bench press', kind: 'lift', sets: [10, 9, 8].map((reps) => ({ weight, reps, done: true })) },
          { exerciseId: 'sample-pull-up', name: 'Sample pull-up', kind: 'bodyweight', sets: [8, 7, 6].map((reps) => ({ reps, addedWeight: 0, done: true })) },
          { exerciseId: 'sample-run', name: 'Sample run', kind: 'cardio', sets: [{ seconds: 900, miles: 1.5, done: true }] },
        ],
        ...stamps(date, 18),
      });
    }
  });
  return data;
}
