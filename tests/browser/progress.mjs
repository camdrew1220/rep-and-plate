// Checks the Progress tab with made-up data in a real browser.
// Run: node tests/browser/progress.mjs [folder for screenshots]

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadSampleData, openBrowser, startServer } from './harness.mjs';

const shots = process.argv[2] ?? join(tmpdir(), 'rep-and-plate-shots');
mkdirSync(shots, { recursive: true });
const server = await startServer();

for (const colorScheme of ['light', 'dark']) {
  const { browser, context, errors } = await openBrowser({ colorScheme });
  const page = await context.newPage();
  const shot = (name) => page.screenshot({ path: join(shots, `${colorScheme}-progress-${name}.png`), fullPage: true });
  const fits = async (name) =>
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} is wider than the screen`);

  await page.goto(`${server.url}#/progress`);
  await page.getByText('No progress to chart yet').waitFor();
  await loadSampleData(page);
  for (const [range, bars] of [['1 week', 7], ['1 month', 30], ['3 months', 91]]) {
    await page.getByRole('button', { name: range }).tap();
    assert.equal(await page.locator('.progress-bars').first().locator('path').count(), bars, range);
    await page.waitForTimeout(450);
    await fits(range);
    await shot(range.replace(' ', '-'));
  }

  // Touching a chart shows that day; the arrow keys move to the next one.
  const chart = page.locator('.progress-chart').first();
  const box = await chart.boundingBox();
  await page.touchscreen.tap(box.x + box.width / 2, box.y + 80);
  assert.match(await chart.locator('.progress-tip').innerText(), /cal[\s\S]*2,700 target/);
  await page.screenshot({ path: join(shots, `${colorScheme}-progress-reading.png`) });
  const before = await chart.locator('.progress-tip-day').innerText();
  await chart.focus();
  await page.keyboard.press('ArrowRight');
  assert.notEqual(await chart.locator('.progress-tip-day').innerText(), before);

  await page.getByRole('link', { name: 'Sample bench press' }).tap();
  await page.locator('h1', { hasText: 'Sample bench press' }).waitFor();
  await page.getByRole('button', { name: 'All', exact: true }).tap();
  await page.waitForTimeout(250);
  await fits('lift');
  await shot('lift');
  await page.getByLabel('Back').tap();
  await page.locator('h1', { hasText: /^Progress$/ }).waitFor();
  assert.equal(await page.getByRole('button', { name: '3 months' }).getAttribute('aria-pressed'), 'true');

  // The calendar: any past day opens with all its logs, and days with every goal met carry the logo.
  await page.getByRole('button', { name: 'Previous month' }).tap();
  const month = await page.locator('.progress-month-head h2').innerText();
  await page.locator('.progress-calendar').scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(shots, `${colorScheme}-progress-calendar.png`) });
  assert.ok(await page.locator('.progress-all-met').count() > 0, 'some days met every goal');
  assert.ok(await page.locator('button.progress-cell:not(.progress-all-met)').count() > 0, 'and some did not');
  await page.locator('.progress-all-met.progress-worked').first().tap();
  const sheet = page.locator('dialog');
  for (const text of ['All goals met', 'Breakfast', 'Dinner', 'Snacks', 'Water', 'Sleep', 'Sample bench press']) await sheet.getByText(text).first().waitFor();
  await page.waitForTimeout(350);
  await page.screenshot({ path: join(shots, `${colorScheme}-progress-day.png`) });
  await sheet.evaluate((element) => element.scrollTo(0, element.scrollHeight));
  await page.screenshot({ path: join(shots, `${colorScheme}-progress-day-end.png`) });
  await sheet.getByRole('link', { name: 'Edit this day' }).tap();
  await page.locator('.page-today').waitFor();
  assert.match(page.url(), /#\/today\?day=/);
  await page.goBack();
  await page.locator('.page-progress').waitFor();
  assert.equal(await page.locator('.progress-month-head h2').innerText(), month, 'the calendar stays on its month');
  await page.locator('button.progress-cell:not(.progress-all-met)').first().tap();
  assert.equal(await sheet.getByText('All goals met').count(), 0);
  await page.getByRole('button', { name: 'Close' }).tap();
  await sheet.waitFor({ state: 'detached' });

  // The first day of use: one meal, one weigh-in, one finished lift.
  await page.evaluate(async () => {
    const db = await import('./js/db.js');
    const date = (await import('./js/dates.js')).dayKey();
    await db.replaceEverything({});
    await db.put('food', { date, type: 'lunch', name: 'Sample meal', calories: 700, protein: 40 });
    await db.put('weighIns', { date, pounds: 150 });
    const exercises = [{ exerciseId: 'first-lift', name: 'First lift', kind: 'lift', sets: [{ weight: 95, reps: 8, done: true }] }];
    await db.put('workouts', { date, name: 'Sample day', templateId: null, startedAt: Date.now() - 60000, finishedAt: Date.now(), exercises });
    await (await import('./js/router.js')).refresh();
  });
  await page.getByText('cal so far today').waitFor();
  await page.waitForTimeout(450);
  await shot('first-day');
  await page.getByRole('link', { name: 'First lift' }).tap();
  await page.getByText('First session').first().waitFor();
  await page.waitForTimeout(250);
  await shot('first-lift');

  await page.goto(`${server.url}#/progress/lift/missing`);
  await page.getByText('No sets logged for this lift').waitFor();
  assert.deepEqual(errors, []);
  await browser.close();
  console.log(`✓ Progress works in ${colorScheme} mode`);
}
await server.close();
console.log(`Screenshots: ${shots}`);
