// The Today tab: one day at a glance. #/today is today, #/today?day=2026-12-20 an earlier day.

import * as db from '../db.js';
import { backupIsDue } from '../backup.js';
import { addDays, dayKey, dayToDate, formatDay, isDayKey } from '../dates.js';
import { dailyTotals, left, nextTemplate, remainingText, targetStreak, weighInBefore, weighInIsDue, workoutsInWeek } from '../habits.js';
import { icon } from '../icons.js';
import { needsInstall } from '../pwa.js';
import { navigate } from '../router.js';
import { targetsOn } from '../targets.js';
import { isFinished } from '../totals.js';
import { activeWorkout, lengthInMinutes } from '../workouts.js';
import { formatNumber, h, toast, trySave } from '../ui.js';
import { exportBackup } from './export-backup.js';
import { openAddFood } from './food-entry.js';
import { openLogWorkout, openSleep, openWater } from './today-sheets.js';
import { openWeighIn } from './weigh-in-sheet.js';

const STORES = ['food', 'water', 'sleep', 'weighIns', 'workouts', 'templates', 'targets'];
const plural = (count, one) => `${formatNumber(count)} ${one}${count === 1 ? '' : 's'}`;
const section = (title, ...children) => h('section', { class: 'section' }, h('h2', { class: 'section-title' }, title), children);
const longDate = (day, options) => dayToDate(day).toLocaleDateString('en-US', options);

async function load() {
  const [settings, ...lists] = await Promise.all([db.getSettings(), ...STORES.map((store) => db.getAll(store))]);
  return { settings, ...Object.fromEntries(STORES.map((store, i) => [store, lists[i]])) };
}

// ---- Rings ----

function svg(tag, attributes, ...children) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children);
  return element;
}

/** A progress ring that keeps its element, so a change animates. Returns { element, set }. */
function ring({ key, label, unit, size, width }) {
  const circle = (name) => svg('circle', { class: name, cx: size / 2, cy: size / 2, r: (size - width) / 2, 'stroke-width': width, pathLength: 100 });
  const value = h('span', { class: 'number' });
  const goal = h('span', { class: 'muted small' });
  const graphic = h('div', { class: 'today-ring-graphic' },
    svg('svg', { viewBox: `0 0 ${size} ${size}`, width: size, height: size, 'aria-hidden': 'true' }, circle('today-ring-track'), circle('today-ring-fill')),
    h('span', { class: 'today-ring-check' }, icon('check', size / 3)));
  const element = h('div', { class: `today-ring today-ring-${key}`, role: 'img' }, graphic,
    h('div', { class: 'today-ring-text' }, h('strong', { class: 'small' }, label), value, goal));
  // The round ends would close the last bit of the gap, so an unfinished ring stops just before it.
  const almostFull = 1 - (1.5 * width) / (Math.PI * (size - width));
  const set = (total, target) => {
    const isHit = total >= target;
    element.style.setProperty('--fill', (isHit ? 1 : Math.min(total / target, almostFull)) * 100);
    element.classList.toggle('is-empty', total <= 0);
    element.classList.toggle('is-hit', isHit);
    element.setAttribute('aria-label', `${label}: ${formatNumber(total)} of ${formatNumber(target)} ${unit}${isHit ? ', target hit' : ''}`);
    value.textContent = formatNumber(total);
    goal.textContent = `of ${formatNumber(target)} ${unit}`;
  };
  return { element, set };
}

// ---- Parts of the page ----

/** Arrows, and a date that opens the phone's date picker. */
function dayHeader(day, today) {
  const go = (to) => navigate(to === today ? '/today' : `/today?day=${to}`, { replace: true });
  const arrow = (name, label, to) =>
    h('button', { type: 'button', class: 'icon-btn', 'aria-label': label, disabled: to > today, onclick: () => go(to) }, icon(name));
  const isRecent = day >= addDays(today, -1);
  const date = { month: 'long', day: 'numeric', ...(isRecent && { weekday: 'long' }), ...(day.slice(0, 4) !== today.slice(0, 4) && { year: 'numeric' }) };
  const picker = h('input', {
    type: 'date', class: 'today-date-picker', 'aria-label': 'Choose a day', value: day, max: today,
    onclick: () => {
      try {
        picker.showPicker?.();
      } catch { /* the field still works without it */ }
    },
    onchange: () => isDayKey(picker.value) && picker.value <= today && go(picker.value),
  });
  return h('header', { class: 'page-header today-header' },
    arrow('back', 'Day before', addDays(day, -1)),
    h('div', { class: 'today-date' }, h('h1', {}, isRecent ? formatDay(day, today) : longDate(day, { weekday: 'long' })),
      h('p', { class: 'muted small' }, longDate(day, date), icon('calendar', 15)), picker),
    arrow('forward', 'Day after', addDays(day, 1)));
}

const notice = (iconName, text, action) => h('div', { class: 'card notice today-notice' }, icon(iconName, 22), h('p', {}, text), action);

function workoutCard({ workouts, templates }, day, today) {
  const finished = workouts.filter((workout) => workout.date === day && isFinished(workout)).sort((a, b) => a.startedAt - b.startedAt);
  const rows = finished.map((workout) => {
    const minutes = lengthInMinutes(workout);
    const details = [plural(workout.exercises.length, 'exercise'), minutes && minutes < 600 && `${minutes} min`].filter(Boolean);
    return h('a', { class: 'row today-link', href: `#/workouts/history/${encodeURIComponent(workout.id)}` },
      h('span', { class: 'today-done' }, icon('check', 18)),
      h('span', { class: 'row-label' }, h('strong', {}, workout.name), h('span', { class: 'muted small today-sub' }, details.join(' · '))),
      icon('forward', 18));
  });
  const active = activeWorkout(workouts);
  if (day !== today && active?.date !== day) {
    // One workout at a time, so an unfinished one opens first (and says so).
    const log = () => (active ? navigate('/workouts/start/empty') : openLogWorkout({ day, templates }));
    const button = h('button', { type: 'button', class: `btn btn-block ${rows.length ? '' : 'btn-primary'}`, onclick: log },
      icon(rows.length ? 'plus' : 'workouts', 22), rows.length ? 'Log another workout' : 'Log workout');
    return h('div', { class: 'today-stack' }, rows.length > 0 && h('div', { class: 'card list' }, rows),
      rows.length ? button : h('div', { class: 'card' }, button));
  }
  if (active) {
    const state = !active.loggedLater ? 'In progress' : active.date === day ? 'Not finished' : `Not finished · ${formatDay(active.date, today)}`;
    return h('div', { class: 'card list' }, rows, h('div', { class: 'row' },
      h('span', { class: 'row-label' }, h('strong', {}, active.name), h('span', { class: 'muted small today-sub' }, state)),
      h('a', { class: 'btn btn-primary', href: '#/workouts/active' }, 'Continue')));
  }
  if (rows.length) return h('div', { class: 'card list' }, rows);

  const start = (template) => `#/workouts/start/${encodeURIComponent(template.id)}`;
  const next = nextTemplate(templates, workouts);
  if (!next) return h('div', { class: 'card' }, h('a', { class: 'btn btn-primary btn-block', href: '#/workouts' }, 'Choose a workout'));
  const others = templates.filter((template) => template !== next).sort((a, b) => a.order - b.order);
  return h('div', { class: 'card today-stack' },
    h('a', { class: 'btn btn-primary btn-block', href: start(next) }, icon('workouts', 22), `Start ${next.name}`),
    others.length > 0 && h('div', { class: 'today-chips' }, others.map((template) => h('a', { class: 'btn', href: start(template) }, template.name))));
}

function streakTiles({ food, water, workouts, targets }, today) {
  const totalsOn = dailyTotals(food, water);
  const tiles = [['calories', 'Calories'], ['protein', 'Protein'], ['water', 'Water']].map(([key, label]) => {
    const { days, hitToday } = targetStreak(key, totalsOn, targets, today);
    return h('div', { class: `card today-streak today-streak-${key} ${days ? '' : 'is-zero'}` },
      h('div', { class: 'today-streak-title' }, icon('flame', 20), h('span', {}, label)),
      h('p', {}, h('span', { class: 'number' }, formatNumber(days)), days === 1 ? ' day' : ' days'),
      h('p', { class: 'muted small' }, hitToday ? 'Done today' : 'Not yet today'));
  });
  const count = workoutsInWeek(workouts, today);
  const { weeklyWorkouts } = targetsOn(targets, today);
  return h('div', { class: 'today-streaks' }, tiles,
    h('div', { class: 'card today-streak' },
      h('div', { class: 'today-streak-title' }, icon('workouts', 20), h('span', {}, 'Workouts')),
      h('p', {}, h('span', { class: 'number' }, count), ` of ${weeklyWorkouts}`),
      h('p', { class: 'muted small' }, count >= weeklyWorkouts ? 'Week goal hit' : 'This week')));
}

/** Calls `go(-1 | 1)` on a sideways swipe. Swipes from the screen edge are left to iOS. */
function onSwipe(element, go, signal) {
  let start = null;
  element.addEventListener('touchstart', ({ touches }) => {
    const { clientX: x, clientY: y } = touches[0];
    start = touches.length === 1 && x > 24 && x < innerWidth - 24 ? { x, y, at: Date.now() } : null;
  }, { passive: true, signal });
  element.addEventListener('touchend', ({ changedTouches }) => {
    if (!start) return;
    const x = changedTouches[0].clientX - start.x;
    const y = changedTouches[0].clientY - start.y;
    if (Math.abs(x) > 60 && Math.abs(x) > Math.abs(y) * 2 && Date.now() - start.at < 600) go(x > 0 ? -1 : 1);
    start = null;
  }, { passive: true, signal });
}

// ---- The page ----

export default {
  id: 'today',
  title: 'Today',
  async mount(page, { query, today, signal }) {
    const asked = query.get('day');
    const day = isDayKey(asked) && asked < today ? asked : today;
    const isToday = day === today;
    let data = await load();

    const rings = {
      calories: ring({ key: 'calories', label: 'Calories', unit: 'cal', size: 148, width: 15 }),
      protein: ring({ key: 'protein', label: 'Protein', unit: 'g', size: 64, width: 8 }),
      water: ring({ key: 'water', label: 'Water', unit: 'oz', size: 64, width: 8 }),
    };
    const summaryText = h('span');
    const summary = h('a', { class: 'today-summary', href: isToday ? '#/food' : `#/food?day=${day}` }, summaryText, icon('forward', 16));
    const [nudge, waterCard, bodyCard, workout, streaks, backup] = Array.from({ length: 6 }, () => h('div'));

    const weigh = () => openWeighIn({
      day, entry: data.weighIns.find(({ date }) => date === day), previous: weighInBefore(data.weighIns, addDays(day, -1)),
    });
    // Opened here and not through the Food tab's address, because iOS shows the keyboard only straight from a tap.
    const addFood = (type, label) => h('button', {
      type: 'button', class: 'btn', onclick: () => openAddFood({ type, date: day, dayEntries: data.food.filter(({ date }) => date === day) }),
    }, icon('plus', 20), label);
    const addWater = async (ounces) => {
      let log;
      if (!(await trySave(async () => (log = await db.put('water', { date: day, ounces }))))) return;
      toast(`${formatNumber(ounces)} oz added`, { label: 'Undo', run: () => trySave(() => db.remove('water', log.id)) });
    };

    const draw = () => {
      const { settings, sleep, weighIns } = data;
      const totals = dailyTotals(data.food, data.water)(day);
      const targets = targetsOn(data.targets, day);
      for (const key of Object.keys(rings)) rings[key].set(totals[key], targets[key]);
      summaryText.textContent = remainingText(totals, targets, !isToday);

      nudge.replaceChildren(...(isToday && weighInIsDue(weighIns, settings.weighInDay, today)
        ? [notice('weight', "It's weigh-in day.", h('button', { type: 'button', class: 'btn btn-primary', onclick: weigh }, 'Log weight'))] : []));

      const amounts = [...new Set([8, 16, settings.bottleOunces])];
      const waterLeft = left(totals.water, targets.water);
      waterCard.replaceChildren(h('div', { class: 'card today-stack' },
        h('div', { class: 'today-water-head' }, h('h2', {}, 'Water'),
          h('span', { class: 'muted small' }, waterLeft ? `${formatNumber(waterLeft)} oz ${isToday ? 'to go' : 'short'}` : 'Target hit')),
        h('div', { class: 'today-water-buttons' },
          amounts.map((ounces) => h('button', { type: 'button', class: 'btn', 'aria-label': `Add ${formatNumber(ounces)} oz`, onclick: () => addWater(ounces) },
            h('span', { class: 'number' }, `+${formatNumber(ounces)}`), h('span', { class: 'small' }, ounces === settings.bottleOunces ? 'bottle' : 'oz'))),
          h('button', {
            type: 'button', class: 'btn', 'aria-label': 'Other amount, or remove water',
            onclick: () => openWater({ logs: data.water.filter(({ date }) => date === day), addWater }),
          }, icon('edit', 20), h('span', { class: 'small' }, 'other')))));

      const slept = sleep.find(({ date }) => date === day);
      const weight = weighIns.find(({ date }) => date === day);
      const last = weighInBefore(weighIns, day);
      const row = (iconName, label, sub, value, unit, onclick) => h('button', { type: 'button', class: 'row', onclick }, icon(iconName, 22),
        h('span', { class: 'row-label' }, label, sub && h('span', { class: 'muted small today-sub' }, sub)),
        value == null ? h('span', { class: 'row-button' }, 'Add') : h('span', {}, h('span', { class: 'number' }, formatNumber(value)), h('span', { class: 'row-unit' }, ` ${unit}`)));
      bodyCard.replaceChildren(h('div', { class: 'card list' },
        row('sleep', isToday ? 'Sleep last night' : 'Sleep', null, slept?.hours, 'h', () => openSleep({ day, entry: slept })),
        row('weight', 'Weight', !weight && last && `Last: ${formatNumber(last.pounds)} lb, ${formatDay(last.date, today)}`, weight?.pounds, 'lb', weigh)));

      workout.replaceChildren(workoutCard(data, day, today));
      streaks.replaceChildren(...(isToday ? [section('Streaks', streakTiles(data, today))] : []));
      backup.replaceChildren(...(isToday && backupIsDue(settings)
        ? [notice('download', settings.lastBackupAt == null ? 'You have not saved a backup yet.' : `Last backup: ${formatDay(dayKey(new Date(settings.lastBackupAt)), today)}.`,
          h('button', { type: 'button', class: 'btn', onclick: exportBackup }, 'Back up'))] : []));
    };

    let latest = 0;
    db.onChange(async () => {
      const turn = ++latest;
      const fresh = await load();
      if (turn !== latest || signal.aborted) return;
      data = fresh;
      draw();
    }, { signal });
    onSwipe(page, (step) => {
      const to = addDays(day, step);
      if (to <= today) navigate(to === today ? '/today' : `/today?day=${to}`, { replace: true });
    }, signal);

    draw();
    const install = isToday && needsInstall() &&
      notice('download', 'Add this app to your home screen first.', h('a', { class: 'btn', href: '#/settings' }, 'How'));
    page.append(...[dayHeader(day, today), install, nudge,
      h('div', { class: 'card today-stack' },
        h('div', { class: 'today-rings' }, rings.calories.element, h('div', { class: 'today-rings-side' }, rings.protein.element, rings.water.element)),
        summary,
        h('div', { class: 'today-food-buttons' },
          addFood('meal', 'Add meal'), addFood('snack', 'Add snack'))),
      waterCard, bodyCard, section('Workout', workout), streaks, backup].filter(Boolean));
  },
};
