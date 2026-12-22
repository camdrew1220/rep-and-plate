import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { stampedWorker } from '../tools/stamp-sw.mjs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

test('sw.js lists the app files as they are now', () => {
  assert.ok(read('sw.js') === stampedWorker(), 'App files changed. Run: node tools/stamp-sw.mjs');
});

test('the page and manifest link only to files that exist, with relative paths', () => {
  const links = [...read('index.html').matchAll(/(?:href|src)="([^"]+)"/g)].map((match) => match[1]);
  const manifest = JSON.parse(read('manifest.webmanifest'));
  for (const path of [...links, ...manifest.icons.map((icon) => icon.src)]) {
    assert.doesNotMatch(path, /^(\/|https?:)/);
    assert.ok(existsSync(new URL(path, root)), path);
  }
});
