// Draws the charts of the Progress tab as SVG. The arithmetic is in js/charts.js.

import { dateTicks, niceScale } from '../charts.js';
import { dayRange, daysBetween, formatDay } from '../dates.js';
import { formatNumber, h } from '../ui.js';

const LEFT = 40; // room for the value labels
const RIGHT = 4;
const TOP = 8;
const BOTTOM = 24; // room for the date labels

function s(tag, attributes = {}, ...children) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) if (value != null) element.setAttribute(name, value);
  element.append(...children.flat().filter(Boolean));
  return element;
}

// ---- Marks: each is a function of the plot { x, y, band, bottom } that returns SVG nodes ----

/** One bar per point, from zero. `soft` fades them behind an average line. */
export const bars = (points, color, { soft = false } = {}) => ({ x, y, band, bottom }) => {
  const width = Math.max(1.5, Math.min(24, band - Math.max(1, Math.min(8, band * 0.3))));
  return s('g', { class: `progress-bars${soft ? ' progress-bars-soft' : ''}`, fill: color }, points.map(({ day, value }) => {
    const height = bottom - y(value);
    if (height <= 0) return null;
    const r = Math.min(4, width / 2, height);
    const left = x(day) - width / 2;
    return s('path', { d: `M${left} ${bottom}v${r - height}q0 ${-r} ${r} ${-r}h${width - 2 * r}q${r} 0 ${r} ${r}v${height - r}z` });
  }));
};

/** Level lines over spans of days: [{ from, to, value }]. `joined` links them into steps (for targets). */
export const levels = (spans, className, { color, joined = false } = {}) => ({ x, y, band }) =>
  s('path', {
    class: className, stroke: color,
    d: spans.map(({ from, to, value }, i) =>
      `${joined && i ? 'L' : 'M'}${x(from) - band / 2 + (joined ? 0 : 1)} ${y(value)}H${x(to) + band / 2 - (joined ? 0 : 1)}`).join(''),
  });

export const line = (points, className, color) => ({ x, y }) =>
  points.length > 1 && s('path', { class: className, stroke: color, d: `M${points.map(({ day, value }) => `${x(day)} ${y(value)}`).join('L')}` });

/** A dot per point. With too many to tell apart, only the newest. */
export const dots = (points, color) => ({ x, y }) =>
  (points.length > 24 ? points.slice(-1) : points).map(({ day, value }) =>
    s('circle', { class: 'progress-dot', cx: x(day), cy: y(value), r: 4, fill: color }));

/** Joins neighboring days that share a value into spans for `levels`. */
export function toSpans(points) {
  const spans = [];
  for (const { day, value } of points) {
    if (spans.at(-1)?.value === value) spans.at(-1).to = day;
    else spans.push({ from: day, to: day, value });
  }
  return spans;
}

// ---- The chart ----

/**
 * A chart over days. `marks` are drawn in order. `scale` is { min, max, count } of the values.
 * `readings` are the points a finger or the arrow keys can pick:
 * [{ day, values: [{ color, value, label }] }]. `label` describes the chart to VoiceOver.
 */
export function dayChart({ from, to, scale, marks, readings, label, height = 168 }) {
  const { min, max, ticks } = niceScale(scale.min, scale.max, scale.count);
  const count = dayRange(from, to).length;
  const svg = s('svg', { role: 'img', 'aria-label': label, height });
  const guide = s('line', { class: 'progress-guide', visibility: 'hidden' });
  const tip = h('div', { class: 'progress-tip', role: 'status', hidden: true });
  const chart = h('div', { class: 'progress-chart', tabindex: readings.length ? '0' : null, role: 'group', 'aria-label': label }, svg, tip);
  let width = 0;
  let plot;
  let picked = -1;

  function draw(newWidth) {
    width = newWidth;
    const bottom = height - BOTTOM;
    const band = (width - LEFT - RIGHT) / count;
    plot = {
      band, bottom,
      x: (day) => LEFT + (daysBetween(from, day) + 0.5) * band,
      y: (value) => bottom - ((value - min) / (max - min)) * (bottom - TOP),
    };
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.replaceChildren(
      ...ticks.flatMap((tick) => [
        s('line', { class: 'progress-grid', x1: LEFT, x2: width - RIGHT, y1: plot.y(tick), y2: plot.y(tick) }),
        s('text', { x: LEFT - 8, y: plot.y(tick) + 4, 'text-anchor': 'end' }, formatNumber(tick)),
      ]),
      ...dateTicks(from, to).map((tick) => s('text', { x: plot.x(tick.day), y: height - 5, 'text-anchor': 'middle' }, tick.label)),
      guide,
      ...marks.flatMap((mark) => mark(plot)).filter(Boolean),
    );
    if (picked >= 0) pick(picked);
  }

  function pick(index) {
    picked = index;
    const reading = readings[index];
    tip.hidden = !reading;
    guide.setAttribute('visibility', reading ? 'visible' : 'hidden');
    if (!reading) return;
    const x = plot.x(reading.day);
    for (const [name, value] of Object.entries({ x1: x, x2: x, y1: TOP, y2: plot.bottom })) guide.setAttribute(name, value);
    tip.replaceChildren(
      h('div', { class: 'progress-tip-day' }, formatDay(reading.day)),
      ...reading.values.map(({ color, value, label: name }) =>
        h('div', {}, color && h('i', { style: { background: color } }), h('b', {}, value), ` ${name}`)));
    tip.style.left = `${Math.max(0, Math.min(width - tip.offsetWidth, x - tip.offsetWidth / 2))}px`;
  }

  const pickAt = (event) => {
    const x = event.clientX - chart.getBoundingClientRect().left;
    let best = -1;
    readings.forEach(({ day }, i) => {
      if (best < 0 || Math.abs(plot.x(day) - x) < Math.abs(plot.x(readings[best].day) - x)) best = i;
    });
    if (best !== picked) pick(best);
  };
  chart.addEventListener('pointerdown', pickAt);
  chart.addEventListener('pointermove', pickAt);
  // A finger lifting off keeps the reading, so it can be read. Tapping elsewhere clears it.
  chart.addEventListener('pointerleave', (event) => event.pointerType === 'mouse' && pick(-1));
  chart.addEventListener('pointercancel', () => pick(-1));
  chart.addEventListener('blur', () => pick(-1));
  chart.addEventListener('keydown', (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step || !readings.length) return;
    event.preventDefault();
    pick(picked < 0 ? readings.length - 1 : Math.max(0, Math.min(readings.length - 1, picked + step)));
  });

  // The page isn't on screen yet, so start from the usual width and correct it if needed.
  draw(Math.min(window.innerWidth, 640) - 64);
  new ResizeObserver(([entry]) => {
    const actual = Math.round(entry.contentRect.width);
    if (actual && actual !== width) draw(actual);
  }).observe(chart);
  return chart;
}

/** The key under a chart: [{ text, kind: 'bar' | 'soft' | 'line' | 'target' | 'dot', color }]. */
export function legend(items) {
  const keys = items.filter(Boolean).map(({ text, kind, color }) =>
    h('span', {}, h('i', { class: `progress-key progress-key-${kind}`, style: { color: color ?? 'var(--muted)' } }), text));
  return keys.length > 0 && h('div', { class: 'progress-legend' }, keys);
}
