// Uses the app through its screens for eight days, as its owner would, and offline from the
// third day on. Then backs up, deletes everything and restores it. Counts the taps of common jobs.
// Run: node tests/browser/days.mjs [folder for screenshots]

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openBrowser, startServer } from './harness.mjs';

const shots = process.argv[2] ?? join(tmpdir(), 'rep-and-plate-days');
mkdirSync(shots, { recursive: true });
const server = await startServer();

async function useForDays(colorScheme) {
  const { browser, context, errors } = await openBrowser({ colorScheme, acceptDownloads: true });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const step = (name) => console.log(`✓ ${colorScheme}: ${name}`);
  let taps = 0;
  const tap = async (target) => { await target.tap(); taps++; };
  const button = (name, exact = true) => page.getByRole('button', { name, exact });
  const tab = (name) => tap(page.locator('.tab-bar a', { hasText: name }));
  const heading = (text) => page.locator('h1', { hasText: text }).waitFor();
  const sheetsGone = () => page.waitForFunction(() => !document.querySelector('dialog'));
  const read = (store) => page.evaluate(async (name) => (await import('./js/db.js')).getAll(name), store);
  const everything = () => page.evaluate(async () => (await import('./js/db.js')).readEverything());
  /** A picture of the whole page, after checking that nothing sticks out or is too small to tap. */
  const shot = async (name, fullPage = true) => {
    await page.waitForTimeout(400);
    const problems = await page.evaluate(() => {
      const found = document.documentElement.scrollWidth > innerWidth ? ['the page is wider than the screen'] : [];
      for (const element of document.querySelectorAll('button, a, input:not([hidden]), select')) {
        const { width, height } = element.getBoundingClientRect();
        if (width && height && Math.min(width, height) < 36) found.push(`${element.textContent || element.ariaLabel}: ${width}×${height}`);
      }
      return found;
    });
    assert.deepEqual(problems, [], name);
    await page.screenshot({ path: join(shots, `${colorScheme}-${name}.png`), fullPage });
  };
  /** The next morning: the phone wakes the app, which has stayed open overnight. */
  const wakeOn = async (time) => {
    await page.clock.setSystemTime(new Date(`${time}-05:00`));
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.waitForTimeout(150);
  };
  const addFood = async (kind, name, calories, protein) => {
    await tap(button(`Add ${kind}`));
    await page.getByLabel('Name').fill(name);
    await page.getByRole('textbox', { name: 'Calories' }).fill(String(calories));
    if (protein != null) await page.getByRole('textbox', { name: 'Protein (g)' }).fill(String(protein));
    await page.keyboard.press('Enter');
    await sheetsGone();
  };
  const sleep = async (hours) => {
    await tap(button('Sleep last night', false));
    await tap(button(hours));
    await sheetsGone();
  };
  const card = (name) => page.locator('.workouts-entry', { has: page.getByRole('heading', { name, exact: true }) });

  await page.clock.install({ time: new Date('2027-01-04T08:00:00-05:00') }); // a Monday
  await page.goto(`${server.url}?sw`);
  await heading('Today');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await shot('1-first-open');

  // Monday: sets targets, eats, drinks, does a first Push.
  await tab('Settings');
  await tap(button('Suggest from my body weight'));
  await page.getByLabel('Body weight in pounds').fill('150');
  await tap(button('Use these targets'));
  await sheetsGone();
  await page.getByLabel('Water bottle size').fill('32');
  await page.keyboard.press('Enter');
  await tab('Today');
  await sleep('7.5');
  await addFood('meal', 'Oatmeal with peanut butter', 520, 21);
  await wakeOn('2027-01-04T12:30:00');
  await addFood('meal', 'Chicken burrito bowl', 950, 52);
  await addFood('snack', 'Granola bar', 190);
  await tap(button('Add 32 oz'));
  await tap(button('Add 16 oz'));
  assert.deepEqual((await read('food')).map(({ type }) => type).sort(), ['breakfast', 'lunch', 'snack']);
  await wakeOn('2027-01-04T17:00:00');
  await tap(page.getByText('Start Push'));
  await heading('Push');
  const first = { 'Bench press': [95, 8], 'Overhead press': [65, 8], 'Incline dumbbell press': [35, 10], 'Lateral raise': [15, 12], 'Triceps pushdown': [40, 12] };
  for (const [name, [weight, reps]] of Object.entries(first)) {
    await card(name).getByLabel('Set 1: Weight in pounds').fill(String(weight));
    await card(name).getByLabel('Set 1: Reps').fill(String(reps));
    const count = await card(name).locator('.workouts-check').count();
    for (let i = 1; i <= count; i++) await card(name).getByLabel(`Set ${i} done`).tap();
  }
  await shot('1-push-filled', false);
  // Water in the middle of it: the timer goes on, and the tab leads straight back.
  await tab('Today');
  await tap(button('Add 8 oz'));
  await tab('Workouts');
  await heading('Push');
  await wakeOn('2027-01-04T17:52:00');
  await button('Finish').tap();
  await page.getByText('Pounds lifted').waitFor();
  assert.equal(await page.locator('dialog[open]').count(), 0, 'nothing to ask when every set is ticked');
  await shot('1-push-done');
  await tab('Today');
  await page.getByText('Push', { exact: true }).waitFor();
  await page.getByText('52 min').waitFor();
  await addFood('meal', 'Pasta with meat sauce', 990, 63);
  await page.getByText('Calorie and protein targets hit').waitFor();
  await shot('1-evening');
  step('Monday: targets, food, water, sleep and a first Push');

  // Tuesday: the same food again, from suggestions, and one forgotten snack from Monday.
  await wakeOn('2027-01-05T08:10:00');
  await page.getByText('Tuesday, January 5').waitFor();
  assert.match(await page.locator('.today-ring-calories').getAttribute('aria-label'), /^Calories: 0 of/);
  taps = 0;
  await tap(button('Add meal'));
  await tap(page.locator('.food-suggestions .row', { hasText: 'Oatmeal' }));
  await tap(button('Add'));
  await sheetsGone();
  assert.equal(taps, 3, 'a usual breakfast takes three taps');
  taps = 0;
  await sleep('8');
  assert.equal(taps, 2);
  await page.getByLabel('Day before').tap();
  await heading('Yesterday');
  await addFood('snack', 'Protein shake', 310, 32);
  await shot('2-yesterday');
  await page.getByLabel('Day after').tap();
  await heading('Today');
  assert.equal((await read('food')).filter(({ date }) => date === '2027-01-04').length, 5);
  await page.locator('.today-streak-calories', { hasText: '1 day' }).waitFor();
  await tap(button('Add 32 oz'));
  await tap(page.getByText('Start Pull'));
  await heading('Pull');
  await card('Pull-up').getByLabel('Set 1: Reps').fill('6');
  await card('Pull-up').getByLabel('Set 1 done').tap();
  await button('Finish').tap();
  await button('Finish workout').tap();
  await page.getByText('Exercises', { exact: true }).waitFor();
  step('Tuesday: suggestions, a late snack for Monday, a short Pull');

  // Wednesday to Saturday, with no connection.
  await context.setOffline(true);
  await wakeOn('2027-01-06T07:30:00');
  await page.reload();
  await tab('Today');
  await page.getByText('Wednesday, January 6').waitFor();
  for (const [i, day] of ['06', '07', '08', '09'].entries()) {
    await wakeOn(`2027-01-${day}T09:00:00`);
    await page.locator('.today-date', { hasText: `January ${Number(day)}` }).waitFor();
    await sleep(['6.5', '7', '8.5', '9'][i]);
    for (const food of ['Oatmeal', 'Chicken', 'Pasta', 'shake', 'Granola']) {
      const isSnack = ['shake', 'Granola'].includes(food);
      await tap(button(isSnack ? 'Add snack' : 'Add meal'));
      if (!isSnack) await button({ Oatmeal: 'Breakfast', Chicken: 'Lunch', Pasta: 'Dinner' }[food]).tap();
      await tap(page.locator('.food-suggestions .row', { hasText: food }));
      await tap(button('Add'));
      await sheetsGone();
    }
    for (const ounces of [32, 32, 32]) await tap(button(`Add ${ounces} oz`));
  }
  await page.locator('.today-streak-calories', { hasText: '4 days' }).waitFor();
  await page.locator('.today-streak', { hasText: '2 of 4' }).waitFor();
  await shot('6-saturday');
  // A run on Saturday, in an empty workout.
  await tab('Workouts');
  await tap(button('Start an empty workout'));
  await heading('Workout');
  await tap(button('Add exercise'));
  await page.getByPlaceholder('Search exercises').fill('runn');
  await page.locator('.workouts-pick', { hasText: 'Running' }).first().tap();
  await page.locator('.workouts-sheet-foot button').tap();
  await sheetsGone();
  await card('Running').getByLabel('Set 1: Minutes').fill('24.5');
  await card('Running').getByLabel('Set 1: Miles').fill('2.6');
  await card('Running').getByLabel('Set 1 done').tap();
  await button('Finish').tap();
  await page.getByText('24.5 min · 2.6 mi').waitFor();
  step('Wednesday to Saturday: logged offline, streaks add up');

  // Sunday is weigh-in day, and a new week.
  await wakeOn('2027-01-10T09:30:00');
  await tab('Today');
  await page.getByText("It's weigh-in day.").waitFor();
  await page.locator('.today-streak', { hasText: '0 of 4' }).waitFor();
  await shot('7-sunday');
  await tap(button('Log weight'));
  await page.getByLabel(/Weight in pounds/).fill('151.4');
  await page.keyboard.press('Enter');
  await sheetsGone();
  assert.equal(await page.getByText("It's weigh-in day.").count(), 0);
  await tab('Progress');
  await tap(button('Log weight'));
  assert.equal(await page.getByLabel(/Weight in pounds/).inputValue(), '151.4', 'Progress opens the same weigh-in');
  await page.getByLabel(/Weight in pounds/).fill('151.8');
  await page.keyboard.press('Enter');
  await sheetsGone();
  await page.locator('.progress-figure', { hasText: '151.8 lb' }).waitFor();
  await heading('Progress');
  assert.equal((await read('weighIns')).length, 1);
  await shot('7-progress');
  step('Sunday: weigh-in from Today, corrected from Progress');

  // Monday: Push again. Ticking accepts last time's numbers, more weight is a record.
  await wakeOn('2027-01-11T17:00:00');
  await tab('Workouts');
  await tap(page.getByLabel('Start Pull')); // any template can be started
  await heading('Pull');
  await button('Discard workout').tap();
  await page.locator('dialog').getByRole('button', { name: 'Discard workout' }).tap();
  await heading('Workouts');
  await page.getByLabel('Start Push').tap();
  await heading('Push');
  await card('Bench press').getByText('Mon, Jan 4: 95 lb × 8').waitFor();
  await card('Bench press').getByLabel('Set 1 done').tap();
  assert.equal(await page.locator('.workouts-cheer').count(), 0, 'the same again is no record');
  await card('Bench press').getByLabel('Set 2: Weight in pounds').fill('100');
  await card('Bench press').getByLabel('Set 2 done').tap();
  await page.locator('.workouts-cheer', { hasText: 'Heaviest weight: 100 lb' }).waitFor();
  await shot('8-record', false);
  await button('Finish').tap();
  await button('Finish workout').tap();
  await page.locator('.workouts-records').waitFor();
  await tab('Progress');
  await page.getByRole('link', { name: 'Bench press' }).tap();
  await page.locator('.progress-table').getByText('100 lb × 8').waitFor();
  await shot('8-lift');
  step('Monday: last time, a record, and the lift chart');

  await tab('Food');
  await page.getByRole('link', { name: 'History' }).tap();
  await button('Dinner').tap();
  await page.getByText('5 entries').waitFor();
  await button('All').tap();
  await page.getByLabel('Search by name').fill('granola');
  await page.getByText('5 entries').waitFor();
  await shot('8-food-history');
  await tab('Food');
  await shot('8-food');
  step('food history: all dinners, and granola bars');

  // Two weeks later the reminder saves a backup in one tap. Then a new phone restores it.
  await wakeOn('2027-01-19T09:00:00');
  await tab('Today');
  const download = page.waitForEvent('download');
  await tap(button('Back up'));
  const file = join(shots, `${colorScheme}-backup.json`);
  await (await download).saveAs(file);
  await page.locator('.toast', { hasText: 'Backup exported' }).waitFor();
  await page.waitForTimeout(200);
  assert.equal(await button('Back up').count(), 0, 'the reminder goes away');
  const before = await everything();
  await tab('Settings');
  await tap(button('Delete all data'));
  await page.getByLabel('Type DELETE to confirm').fill('delete');
  await button('Delete everything').tap();
  await heading('Today');
  assert.equal((await read('food')).length, 0);
  await tab('Settings');
  await page.locator('input[type=file]').setInputFiles(file);
  await button('Replace with backup').tap();
  await page.locator('.toast', { hasText: 'Backup restored' }).waitFor();
  const withoutTime = (data) => ({ ...data, settings: data.settings.filter(({ key }) => key !== 'lastBackupAt') });
  assert.deepEqual(withoutTime(await everything()), withoutTime(before));
  await shot('9-settings');
  for (const name of ['Today', 'Food', 'Workouts', 'Progress']) {
    await tab(name);
    await heading(name);
    await shot(`9-${name.toLowerCase()}`);
  }
  step('backup, delete and restore bring everything back, still offline');

  assert.deepEqual(errors, []);
  await browser.close();
}

try {
  await Promise.all(['light', 'dark'].map(useForDays));
  console.log(`All good. Screenshots: ${shots}`);
} finally {
  await server.close();
}
process.exit();
