// Opens the app in headless Chromium at iPhone size, served under /rep-and-plate/ like on
// GitHub Pages. Needs Playwright, which Claude's cloud sandbox already has.

import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.webmanifest': 'application/manifest+json',
};

export async function startServer(root = ROOT) {
  const server = createServer(async (request, response) => {
    const path = decodeURIComponent(new URL(request.url, 'http://x').pathname).replace(/^\/rep-and-plate\//, '/');
    const file = join(root, normalize(path.endsWith('/') ? `${path}index.html` : path));
    try {
      if (!request.url.startsWith('/rep-and-plate/')) throw new Error('outside the app folder');
      const body = await readFile(file);
      response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
    } catch {
      response.writeHead(404).end('Not found');
    }
  });
  await new Promise((resolve) => server.listen(0, resolve));
  return {
    url: `http://localhost:${server.address().port}/rep-and-plate/`,
    close: () => {
      server.closeAllConnections();
      return new Promise((resolve) => server.close(resolve));
    },
  };
}

/** Starts a browser context. `errors` collects console errors, page errors and failed loads. */
export async function openBrowser({ colorScheme = 'light', ...options } = {}) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, colorScheme,
    timezoneId: 'America/New_York', locale: 'en-US', ...options,
  });
  const errors = [];
  context.on('page', (page) => {
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    page.on('pageerror', (error) => errors.push(String(error)));
    page.on('response', (response) => response.status() >= 400 && errors.push(`${response.status()} ${response.url()}`));
  });
  return { browser, context, errors };
}

/** Fills an open app page with the made-up data from tests/sample-data.js, then redraws it. */
export async function loadSampleData(page, days = 100) {
  await page.locator('h1').waitFor(); // the app has started
  await page.evaluate(async (count) => {
    const { sampleSnapshot } = await import('./tests/sample-data.js');
    const { dayKey } = await import('./js/dates.js');
    await (await import('./js/db.js')).replaceEverything(sampleSnapshot(dayKey(), count));
    await (await import('./js/router.js')).refresh();
  }, days);
}
