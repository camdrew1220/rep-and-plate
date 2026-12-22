// Dates. A "day" is a string key, YYYY-MM-DD, in the phone's local time zone.
// Keys sort as text, so they also work as IndexedDB keys and ranges.

const pad = (n) => String(n).padStart(2, '0');

/** Local day key for a Date (default: now). */
export function dayKey(date = new Date()) {
  return `${String(date.getFullYear()).padStart(4, '0')}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Local Date at noon on a day. Noon exists on every day, even when clocks change. */
export function dayToDate(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function isDayKey(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && dayKey(dayToDate(value)) === value;
}

export function addDays(key, count) {
  const date = dayToDate(key);
  date.setDate(date.getDate() + count);
  return dayKey(date);
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from, to) {
  const utc = (key) => {
    const [y, m, d] = key.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((utc(to) - utc(from)) / 86400000);
}

/** Every day key from `from` to `to`, both included. */
export function dayRange(from, to) {
  const days = [];
  for (let key = from; key <= to; key = addDays(key, 1)) days.push(key);
  return days;
}

/** 0 = Sunday … 6 = Saturday. */
export function weekday(key) {
  return dayToDate(key).getDay();
}

/** First day of the week holding `key`. Weeks start on Sunday across the app. */
export function startOfWeek(key) {
  return addDays(key, -weekday(key));
}

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "Today", "Yesterday", "Mon, Dec 21", or "Mon, Dec 21, 2025" in another year. */
export function formatDay(key, today = dayKey()) {
  if (key === today) return 'Today';
  if (key === addDays(today, -1)) return 'Yesterday';
  const options = { weekday: 'short', month: 'short', day: 'numeric' };
  if (key.slice(0, 4) !== today.slice(0, 4)) options.year = 'numeric';
  return dayToDate(key).toLocaleDateString('en-US', options);
}
