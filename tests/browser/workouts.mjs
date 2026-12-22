// Checks the Workouts tab in a real browser: logging from a template, last time, records,
// the rest timer, reloads, history, the library and templates.
// Run: node tests/browser/workouts.mjs [folder for screenshots]

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openBrowser, startServer } from './harness.mjs';

const shots = process.argv[2] ?? join(tmpdir(), 'rep-and-plate-workouts');
mkdirSync(shots, { recursive: true });
const server = await startServer();
const step = (name) => console.log(`✓ ${name}`);

async function checkWorkouts(colorScheme) {
  const { browser, context, errors } = await openBrowser({ colorScheme });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  const shot = async (name) => {
    await page.waitForTimeout(350);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(overflow <= 0, `${name} is wider than the screen`);
    await page.screenshot({ path: join(shots, `${colorScheme}-${name}.png`) });
  };
  const heading = (text) => page.locator('h1', { hasText: text }).waitFor();
  const button = (name) => page.getByRole('button', { name, exact: true });
  const card = (name) => page.locator('.workouts-entry', { has: page.getByRole('heading', { name, exact: true }) });
  const fill = async (name, set, field, value) => {
    await card(name).getByLabel(`Set ${set}: ${field}`).fill(String(value));
  };
  const tick = (name, set) => card(name).getByLabel(`Set ${set} done`).tap();
  const workouts = () => page.evaluate(async () => (await import('./js/db.js')).getAll('workouts'));
  const sheetsGone = () => page.waitForFunction(() => !document.querySelector('dialog'));

  await page.goto(`${server.url}#/workouts`);
  await page.getByText('Start Push').waitFor();
  await shot('home-first');

  // First Push ever.
  await page.getByText('Start Push').tap();
  await heading('Push');
  assert.equal(await page.locator('.workouts-entry').count(), 5);
  await tick('Bench press', 1);
  await page.locator('.toast', { hasText: 'Enter the weight and reps first' }).waitFor();
  await fill('Bench press', 1, 'Weight in pounds', 135);
  await fill('Bench press', 1, 'Reps', 8);
  await tick('Bench press', 1);
  await page.locator('.workouts-rest.is-running').waitFor();
  assert.equal(await page.locator('.workouts-cheer').count(), 0, 'a first time is no record');
  await tick('Bench press', 2); // one tap: same numbers
  assert.equal(await card('Bench press').getByLabel('Set 2: Weight in pounds').inputValue(), '135');
  await shot('log-first');
  await fill('Bench press', 3, 'Reps', 5); // still being typed when the app reloads
  await page.getByLabel('Set 3: Reps').first().blur();
  await page.reload();
  await heading('Push');
  assert.equal(await card('Bench press').getByLabel('Set 3: Reps').inputValue(), '5');
  await page.locator('.workouts-rest.is-running').waitFor();
  assert.equal(await card('Bench press').locator('.is-done').count(), 2);
  await page.goBack();
  await heading('Workouts');
  assert.equal((await workouts()).length, 1, 'Back does not start another workout');
  await page.goto(`${server.url}#/workouts/start/pull`);
  await heading('Push');
  assert.equal((await workouts()).length, 1, 'only one workout at a time');
  await page.goto(`${server.url}#/today`);
  await page.getByText('Continue').tap(); // from the Today tab
  await heading('Push');
  await page.goto(`${server.url}#/progress`);
  await heading('Progress');
  await page.locator('.tab-bar a', { hasText: 'Workouts' }).tap();
  await heading('Push'); // straight back to the workout in progress
  await page.getByLabel('Back', { exact: true }).tap();
  await page.getByText('Continue').waitFor();
  await shot('home-active');
  await page.getByText('Continue').tap();
  await button('Finish').tap();
  await button('Finish workout').tap();
  await page.getByText('Pounds lifted').waitFor();
  const [first] = await workouts();
  assert.ok(first.finishedAt && !('restEndsAt' in first));
  assert.deepEqual(first.exercises.map(({ name, sets }) => [name, sets.length]), [['Bench press', 2]]);
  step(`${colorScheme}: a workout is logged, survives a reload, and finishes`);

  // Second Push, two days earlier moved: last time, records, rest timer end.
  await page.evaluate(async () => {
    const db = await import('./js/db.js');
    const { addDays, dayKey } = await import('./js/dates.js');
    const [workout] = await db.getAll('workouts');
    await db.put('workouts', { ...workout, date: addDays(dayKey(), -3) });
    await db.setSetting('restSeconds', 5);
  });
  await page.goto(`${server.url}#/workouts/start/push`);
  await heading('Push');
  await card('Bench press').getByText('135 lb × 8, 8').waitFor();
  await tick('Bench press', 1);
  assert.equal(await card('Bench press').getByLabel('Set 1: Reps').inputValue(), '8');
  assert.equal(await page.locator('.workouts-cheer').count(), 0, 'a tie is no record');
  await fill('Bench press', 2, 'Weight in pounds', 142.5);
  await tick('Bench press', 2);
  await page.getByText('Heaviest weight: 142.5 lb').waitFor();
  await shot('record');
  assert.equal(await card('Bench press').getByLabel('Set 3: Weight in pounds').getAttribute('placeholder'), '142.5');
  await page.locator('.tab-bar a', { hasText: 'Food' }).tap();
  await page.locator('.toast', { hasText: 'Rest is over' }).waitFor({ timeout: 9000 });
  await page.goto(`${server.url}#/workouts/active`);
  await heading('Push');
  assert.equal(await page.locator('.workouts-rest.is-running').count(), 0);
  step(`${colorScheme}: last time, one-tap sets, records and the rest timer`);

  // Add exercises of the other kinds, one of them new.
  await button('Add exercise').tap();
  await page.getByLabel('Search exercises').fill('running');
  await page.locator('.workouts-pick', { hasText: 'Running' }).tap();
  await page.getByLabel('Search exercises').fill('Ring dip');
  await page.getByText('Create “Ring dip”').tap();
  await page.locator('dialog').last().getByRole('button', { name: 'Bodyweight' }).tap();
  await page.waitForTimeout(350);
  await shot('new-exercise');
  await page.locator('dialog').last().getByRole('button', { name: 'Add exercise' }).tap();
  await page.waitForFunction(() => document.querySelectorAll('dialog').length === 1);
  await shot('picker');
  await button('Add 2 exercises').tap();
  await sheetsGone();
  await fill('Running', 1, 'Minutes', 20.5);
  await fill('Running', 1, 'Miles', 2.1);
  await tick('Running', 1);
  await fill('Ring dip', 1, 'Reps', 8);
  await fill('Ring dip', 1, 'Added weight in pounds', 25);
  await tick('Ring dip', 1);
  assert.equal(await card('Ring dip').getByLabel('Set 2: Added weight in pounds').inputValue(), '25', 'added weight carries on');
  await card('Ring dip').getByRole('button', { name: 'Add set' }).tap();
  assert.equal(await card('Ring dip').locator('.workouts-sets > .workouts-set').count(), 4);
  await shot('log-kinds');
  await card('Overhead press').getByLabel('Options for Overhead press').tap();
  await shot('options');
  await button('Move up').tap();
  await sheetsGone();
  assert.equal(await page.locator('.workouts-entry h2').first().textContent(), 'Overhead press');
  await page.getByLabel('Change rest time').tap();
  await page.getByRole('button', { name: '1:30' }).tap();
  await sheetsGone();
  await button('Rest 1:30').tap();
  await page.getByLabel('Add 15 seconds').tap();
  assert.match(await page.locator('.workouts-rest-time').textContent(), /^1:4\d$/);
  await button('Skip').tap();
  // Typed in but not ticked.
  await fill('Lateral raise', 1, 'Weight in pounds', 15);
  await fill('Lateral raise', 1, 'Reps', 15);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await shot('log-bottom');
  await button('Finish').tap();
  await button('Yes, count them').tap();
  await button('Finish workout').tap();
  await page.getByText('New records').waitFor();
  await shot('detail');
  const second = (await workouts()).find(({ id }) => id !== first.id);
  assert.deepEqual(second.exercises.map(({ name, sets }) => [name, sets.length]),
    [['Bench press', 2], ['Lateral raise', 1], ['Running', 1], ['Ring dip', 1]]);
  assert.deepEqual(second.exercises[2].sets, [{ seconds: 1230, miles: 2.1, done: true }]);
  step(`${colorScheme}: all three kinds, adding, reordering and finishing`);

  // Edit the finished one.
  await page.getByRole('link', { name: 'Edit' }).tap();
  await button('Done').waitFor();
  assert.equal(await page.locator('.workouts-rest').count(), 0);
  await fill('Bench press', 2, 'Reps', 6);
  await page.getByLabel('Notes').fill('Felt good');
  await button('Done').tap();
  await page.getByText('Felt good').waitFor();
  await page.getByText('135 lb × 8 · 142.5 lb × 6').tap();
  await page.getByText('Personal records').waitFor();
  await shot('exercise');
  await page.goto(`${server.url}#/workouts/history`);
  await heading('History');
  await shot('history');
  await page.goto(`${server.url}#/workouts`);
  await page.getByText('Start Push').waitFor(); // both so far were Push, so the pattern repeats
  await shot('home');
  await page.goto(`${server.url}#/workouts/exercises`);
  await heading('Exercises');
  await shot('library');
  step(`${colorScheme}: editing, history and the library`);

  // Templates.
  await page.goto(`${server.url}#/workouts`);
  await page.getByText('New template').tap();
  await page.getByLabel('Name').fill('Quick');
  await button('Create template').tap();
  await heading('Quick');
  await button('Add exercise').tap();
  await page.locator('.workouts-pick', { hasText: 'Push-up' }).tap();
  await page.locator('.workouts-pick', { hasText: 'Stationary bike' }).tap();
  await button('Add 2 exercises').tap();
  await sheetsGone();
  await page.getByLabel('Push-up: sets').fill('4');
  await page.getByLabel('Push-up: rep goal').fill('15');
  await page.getByLabel('Push-up: rep goal').blur();
  await shot('template');
  await page.getByRole('link', { name: 'Start' }).tap();
  await page.getByText('Goal 15 reps').waitFor();
  assert.equal(await card('Push-up').locator('.workouts-sets > .workouts-set').count(), 4);
  await button('Discard workout').tap();
  await page.locator('dialog').getByRole('button', { name: 'Discard workout' }).tap();
  await heading('Workouts');
  assert.equal((await workouts()).length, 2);
  await page.getByLabel('Edit Quick').tap();
  await button('Delete template').tap();
  await page.locator('dialog').getByRole('button', { name: 'Delete template' }).tap();
  await heading('Workouts');
  assert.equal(await page.getByLabel('Edit Quick').count(), 0);
  await page.goto(`${server.url}#/workouts/history/${second.id}`);
  await button('Delete workout').tap();
  await page.locator('dialog').getByRole('button', { name: 'Delete workout' }).tap();
  await heading('History');
  assert.equal((await workouts()).length, 1);
  assert.deepEqual(errors, []);
  await browser.close();
  step(`${colorScheme}: templates, discarding and deleting, with no console errors`);
}

await Promise.all(['light', 'dark'].map(checkWorkouts));
await server.close();
console.log(`All good. Screenshots: ${shots}`);
