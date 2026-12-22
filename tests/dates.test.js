import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, dayKey, dayRange, dayToDate, daysBetween, formatDay, isDayKey, startOfWeek, weekday } from '../js/dates.js';

/** Runs a check in several time zones: behind UTC, ahead of it, and with midnight clock changes. */
function inZones(check) {
  const before = process.env.TZ;
  for (const zone of ['America/New_York', 'Pacific/Auckland', 'America/Santiago', 'UTC']) {
    process.env.TZ = zone;
    check(zone);
  }
  if (before === undefined) delete process.env.TZ;
  else process.env.TZ = before;
}

test('a day runs from local midnight to local midnight', () => inZones((zone) => {
  assert.equal(dayKey(new Date(2026, 11, 21, 0, 0, 1)), '2026-12-21', zone);
  assert.equal(dayKey(new Date(2026, 11, 21, 23, 59, 59)), '2026-12-21', zone);
}));

test('adding days never skips or repeats a day, also when clocks change', () => inZones((zone) => {
  let key = '2026-01-01';
  for (let i = 0; i < 730; i++) {
    const next = addDays(key, 1);
    assert.equal(daysBetween(key, next), 1, `${zone} ${key}`);
    assert.equal(addDays(next, -1), key, `${zone} ${key}`);
    assert.equal(weekday(next), (weekday(key) + 1) % 7, `${zone} ${key}`);
    key = next;
  }
  assert.equal(key, '2028-01-01');
}));

test('ranges include both ends', () => {
  assert.deepEqual(dayRange('2028-02-28', '2028-03-01'), ['2028-02-28', '2028-02-29', '2028-03-01']);
  assert.deepEqual(dayRange('2026-01-02', '2026-01-01'), []);
});

test('only real days are day keys', () => {
  assert.ok(isDayKey('2028-02-29'));
  for (const bad of ['2026-02-29', '2026-13-01', '2026-1-1', '', null, 20260101]) assert.ok(!isDayKey(bad), String(bad));
});

test('weeks start on Sunday', () => {
  assert.equal(startOfWeek('2026-12-22'), '2026-12-20');
  assert.equal(startOfWeek('2026-12-20'), '2026-12-20');
  assert.equal(dayToDate('2026-12-20').getDay(), 0);
});

test('day names are short and relative', () => {
  assert.equal(formatDay('2026-01-01', '2026-01-01'), 'Today');
  assert.equal(formatDay('2025-12-31', '2026-01-01'), 'Yesterday');
  assert.equal(formatDay('2026-12-20', '2026-12-22'), 'Sun, Dec 20');
  assert.equal(formatDay('2025-12-20', '2026-12-22'), 'Sat, Dec 20, 2025');
});
