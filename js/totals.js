// Sums that more than one screen needs.

export function foodTotals(entries) {
  let calories = 0;
  let protein = 0;
  for (const entry of entries) {
    calories += entry.calories;
    protein += entry.protein;
  }
  return { calories: Math.round(calories), protein: Math.round(protein * 10) / 10 };
}

export function waterTotal(logs) {
  return Math.round(logs.reduce((sum, log) => sum + log.ounces, 0) * 10) / 10;
}

/** Only finished workouts count toward "worked out", streaks, records and charts. */
export const isFinished = (workout) => workout.finishedAt != null;

/** Estimated one-rep max in pounds (Epley). One rep is its own max. */
export function estimatedOneRepMax(weight, reps) {
  if (!(weight > 0) || !(reps > 0)) return 0;
  return reps === 1 ? weight : weight * (1 + reps / 30);
}
