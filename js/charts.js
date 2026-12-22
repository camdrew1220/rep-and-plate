// The arithmetic behind the charts: round axis values, date labels and trend lines.

import { addDays, dayRange, dayToDate, daysBetween, weekday } from './dates.js';

/**
 * An axis with round values that covers min–max: { min, max, ticks }.
 * It has about `count` steps, each 1, 2, 2.5 or 5 times a power of ten.
 */
export function niceScale(min, max, count = 3) {
  const rough = (max - min || 1) / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = power * [1, 2, 2.5, 5, 10].find((size) => size * power >= rough * 0.999);
  const round = (value) => Math.round(value * 1e6) / 1e6;
  const first = Math.floor(round(min / step));
  const last = Math.max(Math.ceil(round(max / step)), first + 1);
  const ticks = [];
  for (let i = first; i <= last; i++) ticks.push(round(i * step));
  return { min: ticks[0], max: ticks.at(-1), ticks };
}

/** Labels for a date axis from day `from` to day `to`: [{ day, label }]. */
export function dateTicks(from, to) {
  const days = dayRange(from, to);
  const format = (day, options) => dayToDate(day).toLocaleDateString('en-US', options);
  if (days.length <= 8) return days.map((day) => ({ day, label: format(day, { weekday: 'short' }) }));
  if (days.length <= 45) {
    // Sundays, where the weekly averages begin.
    return days.filter((day) => weekday(day) === 0).map((day) => ({ day, label: format(day, { month: 'short', day: 'numeric' }) }));
  }
  const starts = days.filter((day) => day.endsWith('-01'));
  const every = Math.ceil(starts.length / 5);
  return starts
    .filter((_, i) => i % every === 0)
    .map((day) => ({ day, label: format(day, every > 2 ? { month: 'short', year: '2-digit' } : { month: 'short' }) }));
}

/** Straight line of best fit through [{ day, value }], or null with fewer than 3 points. */
export function fitTrend(points) {
  if (points.length < 3) return null;
  const start = points[0].day;
  const xs = points.map((point) => daysBetween(start, point.day));
  const meanX = xs.reduce((sum, x) => sum + x, 0) / xs.length;
  const meanY = points.reduce((sum, point) => sum + point.value, 0) / points.length;
  const spread = xs.reduce((sum, x) => sum + (x - meanX) ** 2, 0);
  if (!spread) return null;
  const perDay = xs.reduce((sum, x, i) => sum + (x - meanX) * (points[i].value - meanY), 0) / spread;
  const at = (day) => meanY + (daysBetween(start, day) - meanX) * perDay;
  return { perWeek: perDay * 7, at };
}

/** The point closest to `day`, no more than `within` days away, or null. */
export function closestTo(points, day, within) {
  let best = null;
  for (const point of points) {
    const distance = Math.abs(daysBetween(point.day, day));
    if (distance <= within && (!best || distance < Math.abs(daysBetween(best.day, day)))) best = point;
  }
  return best;
}

/** The span of `count` days that ends on `today`: { from, to }. */
export const lastDays = (today, count) => ({ from: addDays(today, 1 - count), to: today });
