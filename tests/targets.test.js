import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_TARGETS, TARGET_LIMITS, suggestTargets, targetsOn } from '../js/targets.js';
import { estimatedOneRepMax, foodTotals, waterTotal } from '../js/totals.js';

test('a day uses the targets that applied then', () => {
  const history = [
    { date: '2026-03-01', calories: 3000, protein: 150, water: 100, weeklyWorkouts: 4 },
    { date: '2026-01-01', calories: 2600, protein: 130, water: 90, weeklyWorkouts: 3 },
  ];
  assert.equal(targetsOn(history, '2026-02-28').calories, 2600);
  assert.equal(targetsOn(history, '2026-03-01').calories, 3000);
  assert.equal(targetsOn(history, '2026-09-01').calories, 3000);
  assert.equal(targetsOn(history, '2025-12-01').calories, 2600, 'before the first record');
  assert.deepEqual(targetsOn([], '2026-01-01'), DEFAULT_TARGETS);
});

test('suggested targets follow the rules of thumb', () => {
  assert.deepEqual(suggestTargets(150), { calories: 2650, protein: 135, water: 90 });
  for (const pounds of [70, 500]) {
    for (const [name, value] of Object.entries(suggestTargets(pounds))) {
      assert.ok(value >= TARGET_LIMITS[name].min && value <= TARGET_LIMITS[name].max, `${name} for ${pounds} lb`);
    }
  }
});

test('totals', () => {
  assert.deepEqual(foodTotals([{ calories: 200, protein: 10.1 }, { calories: 350, protein: 20.2 }]), { calories: 550, protein: 30.3 });
  assert.deepEqual(foodTotals([]), { calories: 0, protein: 0 });
  assert.equal(waterTotal([{ ounces: 8 }, { ounces: 16.9 }]), 24.9);
  assert.equal(estimatedOneRepMax(100, 1), 100);
  assert.equal(Math.round(estimatedOneRepMax(100, 10)), 133);
  assert.equal(estimatedOneRepMax(null, 5), 0);
});
