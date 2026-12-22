// Checks the Today tab in a real browser. Run: node tests/browser/today.mjs [folder for screenshots]

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadSampleData, openBrowser, startServer } from './harness.mjs';

const shots = process.argv[2] ?? join(tmpdir(), 'rep-and-plate-today');
mkdirSync(shots, { recursive: true });
const step = (name) => console.log(`✓ ${name}`);
const all = (page, store) => page.evaluate(async (name) => (await import('./js/db.js')).getAll(name), store);
const put = (page, store, record) => page.evaluate(async ([name, value]) => (await import('./js/db.js')).put(name, value), [store, record]);
const ring = (page, name) => page.locator(`.today-ring-${name}`).getAttribute('aria-label');
const sheetsGone = (page) => page.waitForFunction(() => !document.querySelector('dialog'));
const waterIs = (page, ounces) => page.locator(`.today-ring-water[aria-label^="Water: ${ounces} of"]`).waitFor();

/** A Sunday evening, 22 days after the first launch. */
const NOW = new Date('2026-12-20T18:30:00-05:00');

async function open(server, colorScheme, viewport = { width: 390, height: 844 }) {
  const session = await openBrowser({ colorScheme, viewport });
  const page = await session.context.newPage();
  await page.clock.setFixedTime(NOW);
  await page.goto(server.url);
  await page.locator('h1').waitFor();
  return { ...session, page };
}

const shot = async (page, name) => {
  await page.waitForTimeout(800);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - screen.width);
  assert.ok(overflow <= 0, `${name} is wider than the screen`);
  await page.screenshot({ path: join(shots, `${name}.png`), fullPage: !name.includes('sheet') });
};

async function checkLogging(server) {
  const { browser, page, errors } = await open(server, 'light');
  await shot(page, 'light-empty');
  await page.getByText("It's weigh-in day.").waitFor();

  await page.getByRole('button', { name: 'Add 8 oz' }).tap();
  await waterIs(page, 8);
  await page.getByRole('button', { name: 'Add 24 oz' }).tap();
  await waterIs(page, 32);
  await page.locator('.toast button', { hasText: 'Undo' }).tap();
  await waterIs(page, 8);
  await page.getByRole('button', { name: 'Other amount' }).tap();
  await page.getByLabel('Ounces').fill('12.5');
  await page.keyboard.press('Enter');
  await waterIs(page, 20.5);
  await sheetsGone(page);
  await page.getByRole('button', { name: 'Other amount' }).tap();
  await page.getByRole('button', { name: 'Delete 8 oz' }).tap();
  await waterIs(page, 12.5);
  await shot(page, 'light-sheet-water');
  await page.getByRole('button', { name: 'Close' }).tap();
  await sheetsGone(page);
  step('water: quick add, undo, custom amount and delete');

  await page.getByRole('button', { name: /Sleep/ }).tap();
  await shot(page, 'light-sheet-sleep');
  await page.getByRole('button', { name: '7.5', exact: true }).tap();
  await page.getByRole('button', { name: /Sleep last night 7.5 h/ }).waitFor();
  await sheetsGone(page);
  await page.getByRole('button', { name: /Sleep/ }).tap();
  await page.getByLabel('Other hours').fill('4.25');
  await page.keyboard.press('Enter');
  await page.locator('.today-error', { hasText: 'half hours' }).waitFor();
  await page.getByLabel('Other hours').fill('4.5');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: /Sleep last night 4.5 h/ }).waitFor();
  assert.equal((await all(page, 'sleep')).length, 1);
  await sheetsGone(page);
  step('sleep: one tap, or any half hour typed');

  await page.getByRole('button', { name: 'Log weight' }).tap();
  await page.getByLabel(/Weight in pounds/).fill('15');
  await page.keyboard.press('Enter');
  await page.locator('.today-error', { hasText: 'from 50 to 700' }).waitFor();
  await page.getByLabel(/Weight in pounds/).fill('151.25');
  await shot(page, 'light-sheet-weight');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: /Weight 151.3 lb/ }).waitFor();
  assert.equal(await page.getByText("It's weigh-in day.").count(), 0);
  await sheetsGone(page);
  await page.getByRole('button', { name: /Weight 151.3 lb/ }).tap();
  await page.getByRole('button', { name: 'Delete weigh-in' }).tap();
  await page.locator('.toast', { hasText: 'Weigh-in deleted' }).waitFor();
  assert.equal((await all(page, 'weighIns')).length, 0);
  await page.locator('.toast button').tap();
  await page.getByRole('button', { name: /Weight 151.3 lb/ }).waitFor();
  step('weigh-in: the nudge, saving, and delete with undo');

  await put(page, 'food', { date: '2026-12-20', type: 'lunch', name: 'Sample lunch', calories: 2180, protein: 95 });
  await page.getByText('620 cal · 45 g protein to go').waitFor();
  await put(page, 'food', { date: '2026-12-20', type: 'dinner', name: 'Sample dinner', calories: 700, protein: 50 });
  await page.getByText('Calorie and protein targets hit').waitFor();
  assert.match(await ring(page, 'calories'), /2,880 of 2,800 cal, target hit/);
  await page.locator('.today-streak-calories', { hasText: '1 day' }).waitFor();
  await page.getByRole('button', { name: 'Add snack' }).tap();
  await page.getByPlaceholder('What did you eat?').fill('Sample bar');
  await page.getByLabel(/Calories/).last().fill('120');
  await page.getByLabel(/Protein/).last().fill('5');
  await page.locator('dialog button[type=submit]').tap();
  await page.locator('.today-ring-calories[aria-label^="Calories: 3,000 of"]').waitFor();
  step('rings, what is left and streaks follow each save');
  assert.deepEqual(errors, []);
  await browser.close();
}

async function checkDaysAndWorkouts(server, colorScheme) {
  const { browser, page, errors } = await open(server, colorScheme);
  await loadSampleData(page, 60);
  await page.evaluate(async () => (await import('./js/db.js')).putAll('templates', ['Push', 'Pull', 'Legs', 'Upper', 'Lower'].map((name, order) =>
    ({ id: name.toLowerCase(), name, order, exercises: [] }))));
  await page.evaluate(async () => (await import('./js/db.js')).remove('templates', 'sample-template'));
  await page.getByText('Start Push').waitFor();
  await page.getByText('You have not saved a backup yet.').waitFor();
  await shot(page, `${colorScheme}-today`);
  assert.equal(await page.getByText('Start Push').getAttribute('href'), '#/workouts/start/push');

  await page.getByRole('button', { name: 'Day before' }).tap();
  await page.locator('h1', { hasText: 'Yesterday' }).waitFor();
  await page.getByRole('button', { name: 'Day before' }).tap();
  await page.locator('h1', { hasText: 'Friday' }).waitFor();
  await page.locator('.today-link', { hasText: '3 exercises · 60 min' }).waitFor();
  await page.waitForTimeout(100);
  const before = (await all(page, 'water')).filter(({ date }) => date === '2026-12-18').length;
  await page.getByRole('button', { name: 'Add 16 oz' }).tap();
  await page.locator('.toast', { hasText: '16 oz added' }).waitFor();
  assert.equal((await all(page, 'water')).filter(({ date }) => date === '2026-12-18').length, before + 1);
  await shot(page, `${colorScheme}-earlier`);
  await page.getByLabel('Choose a day').fill('2026-11-30');
  await page.locator('h1', { hasText: 'Monday' }).waitFor();
  await page.evaluate(() => (location.hash = '#/today?day=2027-01-01'));
  await page.locator('h1', { hasText: 'Today' }).waitFor();
  assert.ok(await page.getByRole('button', { name: 'Day after' }).isDisabled());

  const swipe = (from, to) => page.evaluate(([x1, x2]) => {
    const target = document.querySelector('.today-summary');
    const touch = (clientX) => new Touch({ identifier: 1, target, clientX, clientY: 300 });
    target.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [touch(x1)], changedTouches: [touch(x1)] }));
    target.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [touch(x2)] }));
  }, [from, to]);
  await swipe(100, 300);
  await page.locator('h1', { hasText: 'Yesterday' }).waitFor();
  await swipe(300, 100);
  await page.locator('h1', { hasText: 'Today' }).waitFor();
  step(`${colorScheme}: earlier days open by arrow, date and swipe, and can be edited`);

  const start = NOW.getTime() - 1800000;
  const workout = await put(page, 'workouts', { date: '2026-12-20', name: 'Push', templateId: 'push', startedAt: start, finishedAt: null, exercises: [] });
  await page.getByText('Continue').waitFor();
  await put(page, 'workouts', { ...workout, finishedAt: NOW.getTime() });
  await page.locator('.today-link', { hasText: 'Push' }).waitFor();
  await page.locator('.today-streak', { hasText: '1 of 3' }).waitFor();
  step(`${colorScheme}: the workout card shows start, continue and done`);
  assert.deepEqual(errors, []);
  await browser.close();
}

async function checkLogEarlier(server, colorScheme) {
  const { browser, page, errors } = await open(server, colorScheme);
  await page.evaluate(() => (location.hash = '#/today?day=2026-12-18'));
  await page.locator('h1', { hasText: 'Friday' }).waitFor();
  await shot(page, `${colorScheme}-log-workout`);
  await page.getByRole('button', { name: 'Log workout' }).tap();
  await shot(page, `${colorScheme}-sheet-log-workout`);
  await page.locator('dialog a', { hasText: 'Push' }).tap();
  await page.locator('.workouts-status', { hasText: 'Fri, Dec 18 · 0 of' }).waitFor();
  await sheetsGone(page); // a closing sheet still blocks typing
  const bench = page.locator('.workouts-entry').first();
  await bench.getByLabel('Set 1: Weight in pounds').fill('135');
  await bench.getByLabel('Set 1: Reps').fill('8');
  await bench.getByLabel('Set 1 done').tap();
  assert.equal(await page.locator('.workouts-rest').count(), 0, 'no rest timer for a past workout');
  await page.getByLabel('Length in minutes').fill('50');
  await page.getByLabel('Length in minutes').blur();
  await shot(page, `${colorScheme}-log-earlier`);
  await page.getByLabel('Back', { exact: true }).tap();
  await page.getByText('Not finished').waitFor();
  await page.evaluate(() => (location.hash = '#/today'));
  await page.getByText('Not finished · Fri, Dec 18').waitFor();
  await page.getByText('Continue').tap();
  await page.getByRole('button', { name: 'Finish', exact: true }).tap();
  await page.getByRole('button', { name: 'Finish workout' }).tap();
  await page.locator('.today-link', { hasText: '1 exercise · 50 min' }).waitFor();
  await page.locator('h1', { hasText: 'Friday' }).waitFor();
  await sheetsGone(page);
  await shot(page, `${colorScheme}-logged-earlier`);
  const [saved] = await all(page, 'workouts');
  assert.equal(saved.date, '2026-12-18');

  await page.locator('.today-link').tap();
  await page.getByRole('link', { name: 'Edit' }).tap();
  await page.getByLabel('Length in minutes').fill('');
  await page.getByLabel('Length in minutes').blur();
  await page.getByRole('button', { name: 'Done', exact: true }).tap();
  await page.getByText('Pounds lifted').waitFor();
  assert.equal(await page.locator('.workouts-stat').count(), 2, 'no time shown without a length');
  await page.evaluate(() => (location.hash = '#/today?day=2026-12-18'));
  await page.getByRole('button', { name: 'Log another workout' }).tap();
  await page.locator('dialog a', { hasText: 'Empty workout' }).tap();
  await page.getByRole('button', { name: 'Discard workout' }).tap();
  await page.locator('dialog').getByRole('button', { name: 'Discard workout' }).tap();
  await page.locator('h1', { hasText: 'Friday' }).waitFor();
  assert.equal((await all(page, 'workouts')).length, 1);
  assert.deepEqual(errors, []);
  await browser.close();
  step(`${colorScheme}: a forgotten workout is logged on its own day`);
}

const server = await startServer();
await checkLogging(server);
await checkDaysAndWorkouts(server, 'light');
await checkDaysAndWorkouts(server, 'dark');
await checkLogEarlier(server, 'light');
await checkLogEarlier(server, 'dark');
const small = await open(server, 'light', { width: 320, height: 568 });
await shot(small.page, 'light-small');
await small.browser.close();
await server.close();
console.log(`All good. Screenshots: ${shots}`);
