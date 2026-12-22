import test from 'node:test';
import assert from 'node:assert/strict';
import { checkEntry, defaultMealType, filterFoods, groupByDay, groupByType, suggestFoods } from '../js/food.js';

const TODAY = '2026-03-10';
let time = 0;
const food = (name, type = 'snack', date = TODAY, calories = 200, protein = 5) =>
  ({ id: `f${++time}`, name, type, date, calories, protein, createdAt: time });
const names = (list) => list.map(({ name }) => name);

test('a day is grouped in meal order with totals', () => {
  const groups = groupByType([food('Bar'), food('Pasta', 'dinner', TODAY, 800, 40.2), food('Eggs', 'breakfast'), food('Salad', 'dinner', TODAY, 100, 2.1)]);
  assert.deepEqual(groups.map(({ type }) => type), ['breakfast', 'dinner', 'snack']);
  assert.deepEqual(names(groups[1].entries), ['Pasta', 'Salad']);
  assert.deepEqual(groups[1].totals, { calories: 900, protein: 42.3 });
  assert.deepEqual(groupByType([]), []);
});

test('the meal type follows the clock today and the gaps on earlier days', () => {
  const at = (hour) => defaultMealType({ day: TODAY, today: TODAY, hour });
  assert.deepEqual([7, 11, 15, 16, 22].map(at), ['breakfast', 'lunch', 'lunch', 'dinner', 'dinner']);
  const earlier = (entries) => defaultMealType({ day: '2026-03-08', today: TODAY, hour: 8, entries });
  assert.equal(earlier([food('Eggs', 'breakfast')]), 'lunch');
  assert.equal(earlier([food('Eggs', 'breakfast'), food('Soup', 'lunch'), food('Rice', 'dinner')]), 'dinner');
});

test('suggestions list each name once with its latest numbers', () => {
  const list = [
    food('granola bar', 'snack', '2026-03-09', 210, 5),
    food('Granola Bar', 'snack', '2026-03-01', 190, 4),
    food('Rice', 'dinner', '2026-03-02'),
  ];
  assert.deepEqual(suggestFoods(list, { text: 'gran', type: 'snack', today: TODAY }), [{ name: 'granola bar', calories: 210, protein: 5 }]);
});

test('suggestions rank by match, then by type, habit and recency', () => {
  const list = [
    food('Chocolate protein bar', 'snack', '2026-03-09'), food('Protein shake', 'snack', '2026-01-01'),
    food('Pancakes', 'breakfast', '2026-03-09'), food('Pasta', 'dinner', '2026-03-09'),
  ];
  assert.deepEqual(names(suggestFoods(list, { text: 'prot', type: 'snack', today: TODAY })), ['Protein shake', 'Chocolate protein bar']);
  assert.equal(suggestFoods(list, { type: 'breakfast', today: TODAY })[0].name, 'Pancakes');
  assert.equal(suggestFoods(list, { type: 'dinner', today: TODAY })[0].name, 'Pasta');
  assert.equal(suggestFoods(list, { type: 'dinner', today: TODAY, limit: 2 }).length, 2);
  assert.deepEqual(suggestFoods(list, { text: 'zzz', type: 'snack', today: TODAY }), []);
});

test('searching ignores case, accents and word order', () => {
  const list = [food('Jalapeño chips'), food('Granola bar'), food('Chicken bowl', 'dinner')];
  assert.deepEqual(names(filterFoods(list, { text: 'jalapeno' })), ['Jalapeño chips']);
  assert.deepEqual(names(filterFoods(list, { text: ' BAR gran ' })), ['Granola bar']);
  assert.deepEqual(names(filterFoods(list, { type: 'dinner' })), ['Chicken bowl']);
  assert.deepEqual(filterFoods(list, { type: 'dinner', text: 'bar' }), []);
  assert.equal(filterFoods(list).length, 3);
});

test('history has the newest day first', () => {
  const days = groupByDay([food('Old', 'dinner', '2026-03-01'), food('Bar'), food('Eggs', 'breakfast')]);
  assert.deepEqual(days.map(({ date }) => date), [TODAY, '2026-03-01']);
  assert.deepEqual(names(days[0].entries), ['Eggs', 'Bar']);
  assert.equal(days[0].totals.calories, 400);
});

test('typed entries are tidied, and bad ones name the field', () => {
  const typed = { name: '  Greek   yogurt ', type: 'snack', date: TODAY, calories: 149.6, protein: 14.26 };
  assert.deepEqual(checkEntry(typed, TODAY).entry, { name: 'Greek yogurt', type: 'snack', date: TODAY, calories: 150, protein: 14.3 });
  const badField = (change) => checkEntry({ ...typed, ...change }, TODAY).field;
  assert.equal(badField({ name: '  ' }), 'name');
  assert.equal(badField({ calories: null }), 'calories');
  assert.equal(badField({ calories: -5 }), 'calories');
  assert.equal(badField({ protein: 2001 }), 'protein');
  assert.equal(badField({ date: '2026-03-11' }), 'date');
  assert.equal(badField({ date: '' }), 'date');
});
