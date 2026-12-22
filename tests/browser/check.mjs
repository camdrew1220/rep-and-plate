// Checks the app shell, data, settings, backup, offline use and updates in a real browser.
// Run: node tests/browser/check.mjs [folder for screenshots]

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSampleData, openBrowser, startServer } from './harness.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const shots = process.argv[2] ?? join(tmpdir(), 'rep-and-plate-shots');
mkdirSync(shots, { recursive: true });
const TABS = ['Today', 'Food', 'Workouts', 'Progress', 'Settings'];
const step = (name) => console.log(`✓ ${name}`);
const everything = (page) => page.evaluate(async () => (await import('./js/db.js')).readEverything());
const toastSays = (page, text) => page.locator('.toast', { hasText: text }).waitFor();
/** Waits for a closed sheet to finish sliding away. */
const sheetsGone = (page) => page.waitForFunction(() => !document.querySelector('dialog'));

async function checkScreens(server, colorScheme) {
  const { browser, context, errors } = await openBrowser({ colorScheme });
  const page = await context.newPage();
  await page.goto(server.url);
  for (const tab of TABS) {
    await page.locator('.tab-bar a', { hasText: tab }).tap();
    await page.locator('h1', { hasText: tab }).waitFor();
    await page.waitForTimeout(250);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(overflow <= 0, `${tab} is wider than the screen`);
    await page.screenshot({ path: join(shots, `${colorScheme}-${tab.toLowerCase()}.png`), fullPage: tab === 'Settings' });
  }
  await page.getByText('Suggest from my body weight').tap();
  await page.getByLabel('Body weight in pounds').fill('150');
  await page.waitForTimeout(350);
  await page.screenshot({ path: join(shots, `${colorScheme}-helper.png`) });
  assert.deepEqual(errors, []);
  await browser.close();
  step(`five tabs load without errors in ${colorScheme} mode`);
}

async function checkSettings(server) {
  const { browser, context, errors } = await openBrowser();
  const page = await context.newPage();
  await page.goto(`${server.url}#/settings`);
  await loadSampleData(page);
  const before = await everything(page);

  const calories = page.getByLabel('Calories');
  assert.equal(await calories.inputValue(), '2700');
  await calories.fill('3100');
  await calories.press('Enter');
  await page.getByLabel('Water bottle size').fill('32.5');
  await page.getByLabel('Water bottle size').blur();
  await page.getByLabel('Weigh-in day').selectOption('Monday');
  await page.reload();
  assert.equal(await calories.inputValue(), '3100');
  assert.equal(await page.getByLabel('Water bottle size').inputValue(), '32.5');
  assert.equal(await page.getByLabel('Weigh-in day').inputValue(), '1');
  assert.equal((await everything(page)).targets.length, before.targets.length + 1, 'earlier days keep their targets');
  await calories.fill('12');
  await calories.press('Enter');
  await toastSays(page, 'from 500 to 10,000');
  assert.equal(await calories.inputValue(), '3100');
  await page.getByLabel('Water, oz').fill('110');
  await page.evaluate(() => (location.hash = '#/food')); // leaving with the field still focused
  await page.locator('h1', { hasText: 'Food' }).waitFor();
  await page.goto(`${server.url}#/settings`);
  assert.equal(await page.getByLabel('Water, oz').inputValue(), '110');
  step('settings save, and out-of-range targets are refused');

  await page.getByText('Suggest from my body weight').tap();
  await page.getByLabel('Body weight in pounds').fill('160');
  await page.getByText('Use these targets').tap();
  await toastSays(page, 'Targets updated');
  assert.equal(await calories.inputValue(), '2800');
  assert.equal(await page.getByLabel('Protein').inputValue(), '145');
  step('the target helper fills in targets');

  const exported = await everything(page);
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByText('Export backup').tap()]);
  assert.match(download.suggestedFilename(), /^rep-and-plate-\d{4}-\d\d-\d\d\.json$/);
  const file = join(shots, 'backup.json');
  await download.saveAs(file);
  await toastSays(page, 'Backup exported');

  await page.getByText('Delete all data').tap();
  assert.ok(await page.getByText('Delete everything').isDisabled());
  await page.getByLabel('Type DELETE to confirm').fill('delete');
  await page.getByText('Delete everything').tap();
  await toastSays(page, 'All data deleted');
  assert.equal((await everything(page)).food.length, 0);
  assert.equal(new URL(page.url()).hash, '#/today');
  await sheetsGone(page);

  await page.goto(`${server.url}#/settings`);
  const picker = page.locator('input[type=file]');
  await picker.setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await toastSays(page, 'not a Rep & Plate backup');
  await picker.setInputFiles(file);
  await page.getByText('Cancel').tap();
  assert.equal((await everything(page)).food.length, 0, 'cancel changes nothing');
  await sheetsGone(page);
  await picker.setInputFiles(file);
  await page.getByText('Replace with backup').tap();
  await toastSays(page, 'Backup restored');
  const restored = await everything(page);
  const withoutBackupTime = (data) => ({ ...data, settings: data.settings.filter(({ key }) => key !== 'lastBackupAt') });
  assert.deepEqual(withoutBackupTime(restored), withoutBackupTime(exported));
  step('a backup exported, wiped and re-imported brings everything back');
  assert.deepEqual(errors, []);
  await browser.close();
}

async function checkDatabaseUpgrade(server) {
  const { browser, context, errors } = await openBrowser();
  // Pretend the next version of the app raised the data format to 2.
  await context.route('**/js/schema.js', async (route) => {
    const page = route.request().frame().page();
    if (!page.url().includes('next')) return route.continue();
    const source = readFileSync(join(ROOT, 'js/schema.js'), 'utf8')
      .replace('FORMAT_VERSION = 1', 'FORMAT_VERSION = 2')
      .replace('MIGRATIONS = {', 'MIGRATIONS = { 2: (s) => ({ ...s, food: s.food.map((f) => ({ ...f, upgraded: true })) }),');
    await route.fulfill({ contentType: 'text/javascript', body: source });
  });
  const page = await context.newPage();
  await page.goto(server.url);
  await loadSampleData(page, 20);
  const before = await everything(page);
  await page.goto(`${server.url}?next`);
  await page.locator('h1').waitFor();
  const after = await everything(page);
  assert.deepEqual(after, { ...before, food: before.food.map((entry) => ({ ...entry, upgraded: true })) });
  assert.deepEqual(errors, []);
  await browser.close();
  step('a data format change upgrades saved data');
}

async function checkOfflineAndUpdate() {
  const copy = mkdtempSync(join(tmpdir(), 'rep-and-plate-'));
  cpSync(ROOT, copy, { recursive: true, filter: (path) => !path.includes('.git/') });
  const server = await startServer(copy);
  const { browser, context } = await openBrowser();
  let page = await context.newPage();
  const address = `${server.url}?sw`;
  const isReady = () => navigator.serviceWorker.ready.then(() => Boolean(navigator.serviceWorker.controller));
  await page.goto(address);
  await page.waitForFunction(isReady);
  await page.evaluate(async () => (await import('./js/db.js')).put('sleep', { date: '2026-12-01', hours: 7.5 }));

  await context.setOffline(true);
  await page.close();
  page = await context.newPage();
  await page.goto(`${address}#/settings`);
  await page.getByText('ready offline').waitFor();
  const oldVersion = await page.locator('.settings-version').textContent();
  step('the app opens offline');

  // Publish a half-finished deploy: the new sw.js with one old file.
  await context.setOffline(false);
  const target = join(copy, 'js/views/today.js');
  const original = readFileSync(target);
  appendFileSync(target, "\nwindow.isNewVersion = true;\n");
  execFileSync('node', [join(copy, 'tools/stamp-sw.mjs')]);
  const updated = readFileSync(target);
  cpSync(join(ROOT, 'js/views/today.js'), target);
  assert.ok(!updated.equals(original));
  const checkForUpdate = () => page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    await registration.update().catch(() => {});
    const worker = registration.installing;
    if (worker) await new Promise((resolve) => (worker.onstatechange = () => worker.state !== 'installing' && resolve()));
    return Boolean(registration.waiting);
  });
  assert.equal(await checkForUpdate(), false, 'a half-finished deploy is not installed');
  await page.reload();
  assert.equal(await page.locator('.settings-version').textContent(), oldVersion);
  step('a half-finished deploy is ignored');

  // The deploy finishes, and the app is opened again.
  appendFileSync(target, "\nwindow.isNewVersion = true;\n");
  assert.equal(await checkForUpdate(), true);
  await page.close();
  page = await context.newPage();
  await page.goto(`${address}#/settings`);
  await page.waitForFunction(() => window.isNewVersion);
  await page.locator('.settings-version', { hasText: 'Version' }).waitFor();
  assert.notEqual(await page.locator('.settings-version').textContent(), oldVersion);
  const kept = await page.evaluate(async () => (await import('./js/db.js')).get('sleep', '2026-12-01'));
  assert.equal(kept.hours, 7.5);
  assert.equal(await page.evaluate(async () => (await caches.keys()).length), 1, 'the old copy is removed');
  step('the next launch runs the new version and keeps the data');
  await browser.close();
  await server.close();
  rmSync(copy, { recursive: true });
}

const server = await startServer();
await checkScreens(server, 'light');
await checkScreens(server, 'dark');
await checkSettings(server);
await checkDatabaseUpgrade(server);
await server.close();
await checkOfflineAndUpdate();
console.log(`All good. Screenshots: ${shots}`);
