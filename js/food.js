// Food logic: groups, suggestions from past entries, history search. No browser APIs here.

import { daysBetween, isDayKey } from './dates.js';
import { FOOD_TYPES } from './schema.js';
import { foodTotals } from './totals.js';

export const MEAL_TYPES = FOOD_TYPES.filter((type) => type !== 'snack');
export const TYPE_LABELS = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' };
/** Headings for a group of entries. */
export const GROUP_LABELS = { ...TYPE_LABELS, snack: 'Snacks' };

/** Lower case, without accents or extra spaces, so "Jalapeño  Chips" and "jalapeno chips" match. */
export const foldName = (name) =>
  name.normalize('NFD').replace(/\p{M}/gu, '').replace(/[’‘]/g, "'").toLowerCase().trim().replace(/\s+/g, ' ');

const wordsOf = (text) => foldName(text).split(' ').filter(Boolean);
const isLater = (a, b) => (a.date === b.date ? a.createdAt > b.createdAt : a.date > b.date);

/** One day's entries as [{ type, entries, totals }], in meal order, leaving out empty types. */
export function groupByType(entries) {
  return FOOD_TYPES.map((type) => {
    const group = entries.filter((entry) => entry.type === type).sort((a, b) => a.createdAt - b.createdAt);
    return { type, entries: group, totals: foodTotals(group) };
  }).filter((group) => group.entries.length);
}

/**
 * The meal type to start with. Today it goes by the clock. On an earlier day it is
 * the first meal that is still missing.
 */
export function defaultMealType({ day, today, hour, entries = [] }) {
  if (day !== today) return MEAL_TYPES.find((type) => !entries.some((entry) => entry.type === type)) ?? 'dinner';
  if (hour < 11) return 'breakfast';
  return hour < 16 ? 'lunch' : 'dinner';
}

/** 0 when the name does not match, higher for a better match. An empty search matches everything. */
function matchQuality(folded, search) {
  if (!search || folded.startsWith(search)) return 3;
  const names = folded.split(/[^\p{L}\p{N}']+/u);
  const words = search.split(' ');
  if (words.every((word) => names.some((name) => name.startsWith(word)))) return 2;
  return words.every((word) => folded.includes(word)) ? 1 : 0;
}

/**
 * Past foods for a typed name, best first: how well the name matches, then how often and how
 * recently it was eaten, with a boost for the same type. Each name appears once, with the numbers
 * from the last time.
 */
export function suggestFoods(entries, { text = '', type, today, limit = 4 }) {
  const search = foldName(text);
  const foods = new Map();
  for (const entry of entries) {
    const key = foldName(entry.name);
    const food = foods.get(key) ?? { last: entry, score: 0 };
    if (isLater(entry, food.last)) food.last = entry;
    const age = Math.max(0, daysBetween(entry.date, today));
    food.score += (entry.type === type ? 3 : 1) / (1 + age / 14);
    foods.set(key, food);
  }
  return [...foods]
    .map(([key, food]) => ({ ...food, quality: matchQuality(key, search) }))
    .filter(({ quality }) => quality > 0)
    .sort((a, b) => b.quality - a.quality || b.score - a.score || a.last.name.localeCompare(b.last.name))
    .slice(0, limit)
    .map(({ last: { name, calories, protein } }) => ({ name, calories, protein }));
}

/** Entries of one type (or all) whose name holds every typed word. */
export function filterFoods(entries, { type = null, text = '' } = {}) {
  const words = wordsOf(text);
  return entries.filter((entry) => {
    if (type && entry.type !== type) return false;
    const name = foldName(entry.name);
    return words.every((word) => name.includes(word));
  });
}

/** Entries as [{ date, entries, totals }], newest day first and in eating order within a day. */
export function groupByDay(entries) {
  const days = new Map();
  for (const entry of entries) {
    if (!days.has(entry.date)) days.set(entry.date, []);
    days.get(entry.date).push(entry);
  }
  return [...days]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([date, list]) => ({ date, entries: groupByType(list).flatMap((group) => group.entries), totals: foodTotals(list) }));
}

/**
 * Checks what was typed. Returns { entry } ready to save, or { error, field }.
 * Numbers come in parsed: null means blank or not a number.
 */
export function checkEntry({ name, type, date, calories, protein }, today) {
  if (!name.trim()) return { field: 'name', error: 'Enter a name.' };
  if (calories == null || calories < 0 || calories > 20000) return { field: 'calories', error: 'Enter the calories, from 0 to 20,000.' };
  if (protein == null || protein < 0 || protein > 2000) return { field: 'protein', error: 'Enter protein from 0 to 2,000 grams.' };
  if (!isDayKey(date) || date > today) return { field: 'date', error: 'Pick today or an earlier day.' };
  return {
    entry: {
      name: name.trim().replace(/\s+/g, ' '), type, date, calories: Math.round(calories), protein: Math.round(protein * 10) / 10,
    },
  };
}
