// Lets `node --test tests/` work: Node opens this file for the folder, and it loads
// every *.test.js beside it. New test files are picked up without a change here.

import { readdirSync } from 'node:fs';

for (const name of readdirSync(new URL('.', import.meta.url)).sort()) {
  if (name.endsWith('.test.js')) await import(`./${name}`);
}
