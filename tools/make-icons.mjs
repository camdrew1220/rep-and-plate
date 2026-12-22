// Draws the app icon (a dumbbell across a plate) and writes the PNG files in icons/.
// Run: node tools/make-icons.mjs

import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const GREEN = [11, 122, 69];
const WHITE = [255, 255, 255];
const RIM = [206, 230, 216];

const circle = (x, y, r) => Math.hypot(x, y) - r;
const box = (x, y, halfWidth, halfHeight, r) => {
  const dx = Math.abs(x) - halfWidth + r;
  const dy = Math.abs(y) - halfHeight + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
};

/** Color at a point. The icon runs from -1 to 1 both ways. */
function colorAt(x, y) {
  const dumbbell = Math.min(
    box(x, y, 0.5, 0.05, 0.05),
    box(Math.abs(x) - 0.27, y, 0.062, 0.25, 0.045),
    box(Math.abs(x) - 0.415, y, 0.055, 0.165, 0.04),
  );
  if (dumbbell < 0) return GREEN;
  if (circle(x, y, 0.6) < 0) return WHITE;
  if (circle(x, y, 0.635) < 0) return RIM;
  if (circle(x, y, 0.76) < 0) return WHITE;
  return GREEN;
}

function crc(bytes) {
  let value = ~0;
  for (const byte of bytes) {
    value ^= byte;
    for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  }
  return ~value >>> 0;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc(body), body.length + 4);
  return out;
}

/** `scale` below 1 shrinks the drawing, for maskable icons that get cropped. */
function png(size, scale = 1) {
  const samples = 4;
  const rows = Buffer.alloc(size * (size * 3 + 1));
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const sum = [0, 0, 0];
      for (let i = 0; i < samples * samples; i++) {
        const x = ((px + ((i % samples) + 0.5) / samples) / size) * 2 - 1;
        const y = ((py + (Math.floor(i / samples) + 0.5) / samples) / size) * 2 - 1;
        colorAt(x / scale, y / scale).forEach((value, c) => (sum[c] += value));
      }
      sum.forEach((value, c) => (rows[py * (size * 3 + 1) + 1 + px * 3 + c] = Math.round(value / samples ** 2)));
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}

for (const [name, size, scale] of [
  ['apple-touch-icon', 180], ['icon-192', 192], ['icon-512', 512], ['icon-maskable-512', 512, 0.88], ['favicon', 48, 1.2],
]) {
  writeFileSync(new URL(`../icons/${name}.png`, import.meta.url), png(size, scale));
}
