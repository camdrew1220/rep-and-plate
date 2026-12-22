// Writes the list of app files, with their hashes, into sw.js. The version is a hash of
// that list, so any changed file makes a new version. Run after changing app files:
// node tools/stamp-sw.mjs

import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const root = new URL('../', import.meta.url);
const BLOCK = /(\/\/ BEGIN GENERATED[^\n]*\n)[\s\S]*(\/\/ END GENERATED)/;

function appFiles() {
  const inFolder = (folder) => readdirSync(new URL(folder, root), { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? inFolder(`${folder}${entry.name}/`) : /\.(js|css|png)$/.test(entry.name) ? [folder + entry.name] : []);
  return ['index.html', 'manifest.webmanifest', ...['css/', 'icons/', 'js/'].flatMap(inFolder).sort()];
}

/** What sw.js should contain, given the app files as they are now. */
export function stampedWorker() {
  const lines = appFiles().map((path) =>
    `  '${path}': 'sha256-${createHash('sha256').update(readFileSync(new URL(path, root))).digest('base64')}',`);
  const version = createHash('sha256').update(lines.join('\n')).digest('hex').slice(0, 8);
  const block = `const VERSION = '${version}';\nconst FILES = {\n${lines.join('\n')}\n};\n`;
  return readFileSync(new URL('sw.js', root), 'utf8').replace(BLOCK, (_, start, end) => start + block + end);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(new URL('sw.js', root), stampedWorker());
}
