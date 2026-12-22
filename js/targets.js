// Daily targets. Changes are kept with the day they start, so an earlier day is
// always judged by the targets that applied then (streaks and charts need this).

export const DEFAULT_TARGETS = { calories: 2800, protein: 140, water: 100, weeklyWorkouts: 4 };

/** Allowed values, used by the Settings fields and by the data format. */
export const TARGET_LIMITS = {
  calories: { min: 500, max: 10000 },
  protein: { min: 10, max: 600 },
  water: { min: 8, max: 400 },
  weeklyWorkouts: { min: 1, max: 14 },
};

/**
 * Targets that apply on `day`. `history` holds the records of the `targets` store.
 * Days before the first record use the first record.
 */
export function targetsOn(history, day) {
  let match = null;
  let first = null;
  for (const record of history) {
    if (!first || record.date < first.date) first = record;
    if (record.date <= day && (!match || record.date > match.date)) match = record;
  }
  const { calories, protein, water, weeklyWorkouts } = match ?? first ?? DEFAULT_TARGETS;
  return { calories, protein, water, weeklyWorkouts };
}

const roundTo = (value, step) => Math.round(value / step) * step;

/**
 * Starting targets for gaining weight, from body weight in pounds. Rules of thumb:
 * about 15 cal/lb to maintain plus 400 to gain, 0.9 g protein/lb, 0.6 oz water/lb.
 */
export function suggestTargets(pounds) {
  return {
    calories: roundTo(pounds * 15 + 400, 50),
    protein: roundTo(pounds * 0.9, 5),
    water: roundTo(pounds * 0.6, 5),
  };
}
