// Checks the Food tab in a real browser: adding, suggestions, editing, earlier days, history.
// Run: node tests/browser/food.mjs [folder for screenshots]

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadSampleData, openBrowser, startServer } from './harness.mjs';

const shots = process.argv[2] ?? join(tmpdir(), 'rep-and-plate-shots');
mkdirSync(shots, { recursive: true });
const sheetsGone = (page) => page.waitForFunction(() => !document.querySelector('dialog'));
const foods = (page) => page.evaluate(async () => (await import('./js/db.js')).getAll('food'));
const group = (page, name) => page.locator('section', { has: page.locator('h2', { hasText: name }) });

async function check(server, colorScheme) {
  const { browser, context, errors } = await openBrowser({ colorScheme });
  const page = await context.newPage();
  const step = (name) => console.log(`✓ ${colorScheme}: ${name}`);
  const shot = async (name) => {
    await page.waitForTimeout(550);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(overflow <= 0, `${name} is wider than the screen`);
    await page.screenshot({ path: join(shots, `${colorScheme}-food-${name}.png`) });
  };
  await page.clock.install({ time: new Date('2026-03-10T17:30:00Z') }); // 1:30 PM in New York
  await page.goto(`${server.url}#/food`);
  await page.getByText('Nothing logged yet').waitFor();
  await shot('empty');

  await page.getByRole('button', { name: 'Add meal' }).tap();
  assert.equal(await page.getByRole('button', { name: 'Lunch', exact: true }).getAttribute('aria-pressed'), 'true');
  assert.ok(await page.getByLabel('Name').evaluate((input) => input === document.activeElement));
  await page.getByRole('button', { name: 'Add', exact: true }).tap();
  await page.getByText('Enter a name.').waitFor();
  await page.getByLabel('Name').fill('Rice & <b>beans</b>');
  await page.getByLabel('Name').press('Enter');
  await page.getByLabel('Calories').fill('640');
  await page.getByLabel('Protein').fill('22.5');
  await page.getByRole('button', { name: 'Add', exact: true }).tap();
  await sheetsGone(page);
  await group(page, 'Lunch').getByText('Rice & <b>beans</b>').waitFor();
  assert.match(await page.locator('.food-summary').innerText(), /640 of 2,800 cal[\s\S]*22\.5 of 140 g/);
  step('a meal can be added');

  await loadSampleData(page);
  await shot('day');
  await page.getByRole('button', { name: 'Add snack' }).tap();
  await page.locator('.food-suggestions .row').first().waitFor();
  await shot('add-snack');
  await page.getByLabel('Name').fill('gran');
  assert.equal(await page.locator('.food-suggestions .row').count(), 1);
  await page.locator('.food-suggestions .row', { hasText: 'Granola bar' }).tap();
  assert.equal(await page.getByLabel('Calories').inputValue(), '190');
  assert.equal(await page.getByLabel('Protein').inputValue(), '4');
  await shot('filled');
  await page.getByRole('button', { name: 'Add', exact: true }).tap();
  await sheetsGone(page);
  assert.equal((await foods(page)).filter((f) => f.date === '2026-03-10' && f.name === 'Granola bar' && f.type === 'snack').length >= 1, true);
  step('typing suggests past entries, and one tap fills the numbers');

  const before = await foods(page);
  const snacks = group(page, 'Snacks').locator('.food-row');
  const count = await snacks.count();
  await snacks.last().tap();
  await shot('edit');
  await page.getByLabel('Calories').fill('250');
  await page.getByRole('button', { name: 'Dinner', exact: true }).tap();
  await page.getByRole('button', { name: 'Save changes' }).tap();
  await sheetsGone(page);
  await group(page, 'Dinner').locator('.food-row', { hasText: '250' }).tap();
  await page.getByRole('button', { name: 'Delete' }).tap();
  await sheetsGone(page);
  assert.equal((await foods(page)).length, before.length - 1);
  await page.getByRole('button', { name: 'Undo' }).tap();
  await group(page, 'Dinner').locator('.food-row', { hasText: '250' }).waitFor();
  assert.equal((await foods(page)).length, before.length);
  assert.equal(await snacks.count(), count - 1);
  step('entries can be edited, deleted and restored');

  await page.getByRole('button', { name: 'Previous day' }).tap();
  await page.locator('h2', { hasText: 'Yesterday' }).waitFor();
  await page.getByRole('button', { name: 'Previous day' }).tap();
  await page.locator('h2', { hasText: 'Sun, Mar 8' }).waitFor();
  await page.getByRole('button', { name: 'Add snack' }).tap();
  await page.getByLabel('Name').fill('Late popcorn');
  await page.getByLabel('Calories').fill('150');
  await page.getByRole('button', { name: 'Add', exact: true }).tap();
  await group(page, 'Snacks').getByText('Late popcorn').waitFor();
  const late = (await foods(page)).find((f) => f.name === 'Late popcorn');
  assert.deepEqual([late.date, late.protein], ['2026-03-08', 0]);
  await sheetsGone(page);
  await page.getByLabel('Choose a day').fill('2026-02-14');
  await page.locator('h2', { hasText: 'Sat, Feb 14' }).waitFor();
  step('entries can be added to an earlier day');

  await page.evaluate(() => (location.hash = '#/food?day=2026-03-05&add=snack'));
  await page.locator('dialog h2', { hasText: 'Add snack' }).waitFor();
  assert.equal(await page.getByLabel('Day', { exact: true }).inputValue(), '2026-03-05');
  assert.equal(await page.evaluate(() => location.hash), '#/food?day=2026-03-05');
  await page.getByRole('button', { name: 'Close' }).tap();
  await sheetsGone(page);
  step('other screens can link to a day and its add form');

  await page.getByRole('link', { name: 'History' }).tap();
  await page.locator('h1', { hasText: 'History' }).waitFor();
  await shot('history');
  assert.equal(await page.locator('section').count(), 30);
  await page.getByRole('button', { name: 'Show earlier days' }).tap();
  assert.equal(await page.locator('section').count(), 60);
  await page.getByRole('button', { name: 'Dinner', exact: true }).tap();
  assert.deepEqual([...new Set(await page.locator('.food-row .row-label .small').allInnerTexts())], ['Dinner']);
  await page.getByRole('button', { name: 'All', exact: true }).tap();
  await page.getByLabel('Search by name').fill('granola bar');
  assert.ok((await page.locator('.food-row .row-label').allInnerTexts()).every((text) => text.startsWith('Granola bar')));
  await shot('history-search');
  await page.reload();
  assert.equal(await page.getByLabel('Search by name').inputValue(), 'granola bar');
  await page.getByLabel('Search by name').fill('zzz');
  await page.getByText('Nothing found').waitFor();
  step('history filters by type and searches by name');

  assert.deepEqual(errors, []);
  await browser.close();
}

const server = await startServer();
try {
  await Promise.all(['light', 'dark'].map((colorScheme) => check(server, colorScheme)));
} finally {
  await server.close();
}
