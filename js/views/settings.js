// The Settings tab.

import * as db from '../db.js';
import { backupFileName, buildBackup, readBackup } from '../backup.js';
import { WEEKDAYS, dayKey, formatDay } from '../dates.js';
import { TARGET_LIMITS, suggestTargets } from '../targets.js';
import { installedVersion, isInstalled } from '../pwa.js';
import { navigate, refresh } from '../router.js';
import { confirmSheet, formatNumber, h, numberInput, pageHeader, parseNumber, sheet, toast } from '../ui.js';
import { icon } from '../icons.js';

const TARGETS = [
  ['calories', 'Calories', 'cal'],
  ['protein', 'Protein', 'g'],
  ['water', 'Water', 'oz'],
  ['weeklyWorkouts', 'Workouts', 'a week'],
];

/** Runs a save and says so if it fails, instead of failing silently. */
async function save(work) {
  try {
    await work();
  } catch (error) {
    console.error(error);
    toast('That was not saved. Try again.');
  }
}

const section = (title, rows, note) =>
  h('section', { class: 'section' }, h('h2', { class: 'section-title' }, title), h('div', { class: 'card list' }, rows),
    note && h('p', { class: 'section-note' }, note));

const numberRow = (label, unit, options, dot) =>
  h('label', { class: 'row' }, dot && h('span', { class: `dot dot-${dot}` }), h('span', { class: 'row-label' }, label),
    numberInput({ ...options, class: 'row-input', 'aria-label': `${label}, ${unit}` }), h('span', { class: 'row-unit' }, unit));

const buttonRow = (iconName, label, onclick, extra = '') =>
  h('button', { type: 'button', class: `row row-button ${extra}`, onclick }, icon(iconName, 22), h('span', { class: 'row-label' }, label));

function targetsSection(targets) {
  return section('Targets', [
    TARGETS.map(([key, label, unit]) => numberRow(label, unit, {
      value: targets[key], ...TARGET_LIMITS[key], onCommit: (value) => save(() => db.setTargets({ [key]: value })),
    }, key === 'weeklyWorkouts' ? 'accent' : key)),
    buttonRow('weight', 'Suggest from my body weight', openHelper),
  ], 'Changes count from today on. Earlier days keep the targets they had.');
}

async function openHelper() {
  const latest = (await db.getAll('weighIns')).at(-1);
  const results = h('div', { class: 'card list card-inset' });
  const use = h('button', { type: 'button', class: 'btn btn-primary btn-block' }, 'Use these targets');
  let suggestion = null;
  const update = () => {
    const pounds = parseNumber(input.value);
    suggestion = pounds >= 70 && pounds <= 500 ? suggestTargets(pounds) : null;
    use.disabled = !suggestion;
    results.replaceChildren(...TARGETS.slice(0, 3).map(([key, label, unit]) =>
      h('div', { class: 'row' }, h('span', { class: `dot dot-${key}` }), h('span', { class: 'row-label' }, label),
        h('span', { class: 'number' }, suggestion ? formatNumber(suggestion[key]) : '–'), h('span', { class: 'row-unit' }, unit))));
  };
  const input = numberInput({ value: latest?.pounds ?? null, decimals: true, placeholder: '0', oninput: update });
  update();
  const { close } = sheet({
    title: 'Suggested targets',
    focus: input,
    body: [
      h('label', { class: 'field' }, h('span', {}, 'Body weight in pounds'), input),
      results,
      h('p', { class: 'muted small' }, 'A starting point for gaining weight, not medical advice: about 15 calories per pound plus 400 extra, ' +
        '0.9 g of protein per pound, and 0.6 oz of water per pound. If your weight is not going up after 2 or 3 weeks, add 200 calories.'),
      use,
    ],
  });
  use.addEventListener('click', () => save(async () => {
    await db.setTargets(suggestion);
    close();
    await refresh();
    toast('Targets updated');
  }));
}

function loggingSection(settings) {
  return section('Logging', [
    numberRow('Water bottle size', 'oz', {
      value: settings.bottleOunces, min: 1, max: 200, decimals: true, onCommit: (value) => save(() => db.setSetting('bottleOunces', value)),
    }),
    h('label', { class: 'row' }, h('span', { class: 'row-label' }, 'Weigh-in day'),
      h('select', {
        class: 'row-select', onchange: (event) => save(() => db.setSetting('weighInDay', Number(event.target.value))),
      }, WEEKDAYS.map((name, i) => h('option', { value: String(i), selected: i === settings.weighInDay }, name)))),
  ]);
}

// ---- Backup ----

/** Hands the file to the share sheet on a phone, or downloads it. False when cancelled. */
async function saveFile(name, text) {
  const file = new File([text], name, { type: 'application/json' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if (error.name === 'AbortError') return false;
      console.warn('Sharing failed, downloading instead', error);
    }
  }
  const url = URL.createObjectURL(file);
  const link = h('a', { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}

const exportBackup = () => save(async () => {
  const now = Date.now();
  if (!(await saveFile(backupFileName(new Date(now)), buildBackup(await db.readEverything(), now)))) return;
  await db.setSetting('lastBackupAt', now);
  await refresh();
  toast('Backup exported');
});

const plural = (count, one, many = `${one}s`) => `${formatNumber(count)} ${count === 1 ? one : many}`;

async function importBackup(file) {
  let backup;
  try {
    backup = readBackup(await file.text());
  } catch (error) {
    toast(error.message);
    return;
  }
  const { food, workouts, weighIns } = backup.snapshot;
  const agreed = await confirmSheet({
    title: 'Replace current data?',
    message: `This backup is from ${formatDay(dayKey(new Date(backup.exportedAt)))} and has ${plural(food.length, 'food entry', 'food entries')}, ` +
      `${plural(workouts.length, 'workout')} and ${plural(weighIns.length, 'weigh-in')}. It replaces everything in the app now.`,
    confirmLabel: 'Replace with backup',
    danger: true,
  });
  if (!agreed) return;
  await save(async () => {
    await db.replaceEverything(backup.snapshot);
    await refresh();
    toast('Backup restored');
  });
}

function backupSection(settings) {
  const picker = h('input', {
    type: 'file', accept: '.json,application/json', hidden: true,
    onchange: async () => {
      const [file] = picker.files;
      if (file) await importBackup(file);
      picker.value = '';
    },
  });
  const last = settings.lastBackupAt == null ? 'Never' : formatDay(dayKey(new Date(settings.lastBackupAt)));
  return section('Backup', [
    h('div', { class: 'row' }, h('span', { class: 'row-label' }, 'Last backup'), h('span', { class: 'row-unit' }, last)),
    buttonRow('upload', 'Export backup', exportBackup),
    buttonRow('download', 'Import backup', () => picker.click()),
    picker,
  ], 'Your data is only on this device. Save a backup to Files or iCloud Drive now and then.');
}

async function deleteAll() {
  const agreed = await confirmSheet({
    title: 'Delete all data?',
    message: 'This erases every meal, workout, weigh-in and setting on this device. It cannot be undone. Export a backup first if you might want it back.',
    confirmLabel: 'Delete everything',
    danger: true,
    typeToConfirm: 'DELETE',
  });
  if (!agreed) return;
  await save(async () => {
    await db.deleteEverything();
    navigate('/today');
    toast('All data deleted');
  });
}

export default {
  id: 'settings',
  title: 'Settings',
  async mount(page) {
    const [settings, targets, version] = await Promise.all([db.getSettings(), db.getTargets(), installedVersion()]);
    page.append(...[
      pageHeader('Settings'),
      !isInstalled() && h('p', { class: 'card notice' }, h('strong', {}, 'Add it to your home screen. '),
        'In Safari, tap Share, then Add to Home Screen. Do this before you start logging, because the home screen app keeps its own data.'),
      targetsSection(targets),
      loggingSection(settings),
      backupSection(settings),
      section('Danger zone', buttonRow('trash', 'Delete all data', deleteAll, 'row-danger')),
      h('p', { class: 'section-note settings-version' }, version ? `Version ${version} · ready offline` : 'Rep & Plate'),
    ].filter(Boolean));
  },
};
