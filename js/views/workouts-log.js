// Logging a workout, and editing a finished one. Every change is saved at once.

import * as db from '../db.js';
import { dayKey, formatDay, isDayKey } from '../dates.js';
import { addRest, allowSound, currentRest, onRestChange, startRest, stopRest } from '../rest-timer.js';
import { navigate, refresh } from '../router.js';
import { confirmSheet, formatNumber, h, numberInput, parseNumber, segmented, sheet, subHeader, toast } from '../ui.js';
import { icon } from '../icons.js';
import {
  REQUIRED_FIELDS, blankSet, completeSet, copySet, countSets, finishWorkout, formatClock, formatSets, hintFor, keepDone, lastTime, laterStart, lengthInMinutes, newEntry,
  openSets, plural, recordsIn, toMinutes,
} from '../workouts.js';
import { listActions, menuSheet, pickExercises, saveInTurn } from './workouts-shared.js';

const asIs = { show: (value) => value, read: (value) => value };
const minutes = { show: toMinutes, read: (value) => Math.round(value * 60) };
const FIELDS = {
  lift: [
    { key: 'weight', head: 'lb', label: 'Weight in pounds', max: 2000, decimals: true, ...asIs },
    { key: 'reps', head: 'Reps', label: 'Reps', max: 1000, ...asIs },
  ],
  bodyweight: [
    { key: 'reps', head: 'Reps', label: 'Reps', max: 1000, ...asIs },
    { key: 'addedWeight', head: '+ lb', label: 'Added weight in pounds', max: 1000, decimals: true, blank: 0, ...asIs },
  ],
  cardio: [
    { key: 'seconds', head: 'Minutes', label: 'Minutes', max: 1440, decimals: true, ...minutes },
    { key: 'miles', head: 'Miles', label: 'Miles, optional', max: 1000, decimals: true, ...asIs },
  ],
};
const MISSING = { lift: 'Enter the weight and reps first', bodyweight: 'Enter the reps first', cardio: 'Enter the minutes first' };

function celebrate(records) {
  document.querySelector('.workouts-cheer')?.remove();
  const cheer = h('div', { class: 'workouts-cheer', role: 'status' },
    h('div', { class: 'workouts-confetti', 'aria-hidden': 'true' }, Array.from({ length: 14 }, (_, i) => h('i', { style: { '--turn': `${(i * 360) / 14}deg`, '--far': `${80 + (i % 3) * 26}px` } }))),
    h('div', { class: 'workouts-cheer-card' }, icon('trophy', 34), h('strong', {}, records.length > 1 ? 'New records!' : 'New record!'),
      records.map(({ label }) => h('span', {}, label))));
  document.body.append(cheer);
  setTimeout(() => cheer.remove(), 2600);
}

/** Fills `page` with the logging screen for `workout`, a record this page may change. */
export async function mountLog(page, workout, { today, signal }) {
  const isOpen = workout.finishedAt == null;
  const isLive = isOpen && !workout.loggedLater; // happening now: clock, rest timer, celebrations
  const dayAddress = () => `/today?day=${workout.date}`; // one logged later was started from its day
  const [workouts, settings] = await Promise.all([db.getAll('workouts'), db.getSettings()]);
  let restSeconds = settings.restSeconds;
  let isClosed = false;

  const save = () => {
    if (isClosed) return;
    return saveInTurn(async () => {
      if (!isClosed) workout.updatedAt = (await db.put('workouts', workout)).updatedAt;
    });
  };
  /** Commits a field that is being typed in. A tap on a button doesn't do that on iPhones. */
  const commitTyping = () => document.activeElement?.matches('input, textarea') && document.activeElement.blur();
  /** Ends this page's editing and runs one last change after earlier saves. */
  const closeWith = async (work, address) => {
    await saveInTurn(async () => {
      isClosed = true;
      try {
        await work();
      } catch (error) {
        isClosed = false;
        throw error;
      }
    });
    if (isClosed) navigate(address, { replace: true });
  };

  // ---- Exercises ----

  const list = h('div', { class: 'workouts-entries' });
  const drawList = () => list.replaceChildren(...workout.exercises.map(entryCard));
  const listChanged = () => { drawList(); save(); };

  function entryCard(entry, index) {
    const last = lastTime(workouts, entry.exerciseId, entry.kind, workout);
    const rows = h('div', { class: 'workouts-sets' });
    const removeButton = h('button', { type: 'button', class: 'btn', onclick: removeSet }, 'Remove set');
    let updates = [];
    const update = () => {
      const records = recordsIn(workout, workouts);
      updates.forEach((run) => run(records));
      removeButton.disabled = entry.sets.length < 2;
    };

    function setRow(set, i) {
      const inputs = FIELDS[entry.kind].map((field) => {
        const input = numberInput({ value: field.show(set[field.key]), decimals: field.decimals, class: 'workouts-number', 'aria-label': `Set ${i + 1}: ${field.label}` });
        input.addEventListener('keydown', (event) => event.key === 'Enter' && input.blur());
        input.addEventListener('change', () => {
          const typed = parseNumber(input.value);
          const isValid = input.value.trim() === '' || (typed != null && typed >= 0 && typed <= field.max && (field.decimals || Number.isInteger(typed)));
          if (!isValid) toast(`Enter a ${field.decimals ? '' : 'whole '}number up to ${formatNumber(field.max)}`);
          else {
            const before = set[field.key];
            set[field.key] = typed == null ? field.blank ?? null : field.read(typed);
            if (set[field.key] == null && REQUIRED_FIELDS[entry.kind].includes(field.key)) set.done = false;
            if (field.key === 'addedWeight') {
              // The belt stays on: later sets that had the same added weight follow.
              for (const later of entry.sets.slice(i + 1)) if (!later.done && later.addedWeight === before) later.addedWeight = set.addedWeight;
            }
            save();
          }
          update();
        });
        return input;
      });
      const tick = h('button', { type: 'button', class: 'workouts-check', 'aria-label': `Set ${i + 1} done`, onclick: () => toggle(set, i, inputs) }, icon('check', 22));
      const number = h('span', { class: 'workouts-set-number number' });
      const row = h('div', { class: 'workouts-set' }, number, inputs, tick);
      updates.push((records) => {
        const hint = hintFor(entry, i, last?.sets);
        FIELDS[entry.kind].forEach((field, f) => {
          const shown = field.show(set[field.key]);
          if (document.activeElement !== inputs[f]) inputs[f].value = shown ?? '';
          inputs[f].placeholder = field.show(hint[field.key]) ?? '–';
        });
        row.classList.toggle('is-done', set.done);
        tick.setAttribute('aria-pressed', String(set.done));
        const isRecord = records.has(set);
        // Only when it changes, or the trophy would pop again on every edit.
        if (!number.firstChild || isRecord !== number.classList.contains('is-record')) number.replaceChildren(isRecord ? icon('trophy', 20) : String(i + 1));
        number.classList.toggle('is-record', isRecord);
        if (isRecord) number.title = records.get(set).map(({ label }) => label).join(', ');
        else number.removeAttribute('title');
      });
      return row;
    }

    function drawSets() {
      updates = [];
      rows.replaceChildren(...entry.sets.map(setRow));
      update();
    }

    function toggle(set, i, inputs) {
      if (isLive) allowSound();
      commitTyping();
      if (set.done) {
        set.done = false;
      } else {
        const complete = completeSet(entry.kind, set, hintFor(entry, i, last?.sets));
        if (!complete) {
          toast(MISSING[entry.kind]);
          const missing = FIELDS[entry.kind].findIndex(({ key }) => REQUIRED_FIELDS[entry.kind].includes(key) && set[key] == null &&
            hintFor(entry, i, last?.sets)[key] == null);
          return inputs[missing]?.focus();
        }
        Object.assign(set, complete);
        if (isLive) {
          const records = recordsIn(workout, workouts).get(set);
          if (records) celebrate(records);
          const { filled, blank } = openSets(workout);
          if (entry.kind !== 'cardio' && filled + blank) startRest(restSeconds);
        }
      }
      update();
      progress();
      save();
    }

    function addSet() {
      commitTyping();
      entry.sets.push(copySet(entry));
      drawSets();
      progress();
      save();
    }

    function removeSet() {
      commitTyping();
      const removed = entry.sets.pop();
      const redraw = () => { drawSets(); progress(); save(); };
      redraw();
      if (removed.done) toast('Set removed', { label: 'Undo', run: () => { entry.sets.push(removed); redraw(); } });
    }

    if (!entry.sets.length) entry.sets.push(blankSet(entry.kind));
    drawSets();
    return h('section', { class: 'card workouts-entry' },
      h('div', { class: 'workouts-entry-head' },
        h('div', { class: 'row-label' }, h('h2', {}, entry.name),
          h('p', { class: 'muted small' }, last ? `${formatDay(last.date, today)}: ${formatSets(entry.kind, last.sets)}` : 'First time',
            entry.goal && entry.kind !== 'cardio' && ` · Goal ${entry.goal} reps`)),
        h('button', {
          type: 'button', class: 'icon-btn', 'aria-label': `Options for ${entry.name}`,
          onclick: () => menuSheet(entry.name, [
            ['progress', 'Records and history', () => navigate(`/workouts/exercises/${encodeURIComponent(entry.exerciseId)}`)],
            ...listActions(workout.exercises, workout.exercises.indexOf(entry), listChanged),
          ]),
        }, icon('more'))),
      h('div', { class: 'workouts-set workouts-set-head', 'aria-hidden': 'true' }, h('span', {}, 'Set'),
        FIELDS[entry.kind].map(({ head }) => h('span', {}, head)), h('span', {}, 'Done')),
      rows,
      h('div', { class: 'workouts-entry-foot' },
        h('button', { type: 'button', class: 'btn', onclick: addSet }, icon('plus', 20), 'Add set'), removeButton));
  }

  const addExercises = async () => {
    commitTyping();
    const picked = await pickExercises(workout.exercises.map(({ exerciseId }) => exerciseId));
    if (!picked.length) return;
    workout.exercises.push(...picked.map((exercise) => newEntry(exercise, workouts, workout)));
    listChanged();
    progress();
    list.children[list.children.length - picked.length].scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // ---- Finishing ----

  async function finish() {
    commitTyping();
    const { filled } = openSets(workout);
    let countFilled = false;
    if (filled) {
      const answer = await sheet({
        title: filled === 1 ? 'One set is not ticked' : `${filled} sets are not ticked`,
        body: (close) => [
          h('p', {}, 'They have numbers filled in. Did you do them?'),
          h('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: () => close('count') }, 'Yes, count them'),
          h('button', { type: 'button', class: 'btn btn-block', onclick: () => close('leave') }, 'No, leave them out'),
        ],
      }).closed;
      if (!answer) return;
      countFilled = answer === 'count';
    }
    const result = isOpen ? finishWorkout(workout, Date.now(), { countFilled }) : keepDone(workout, { countFilled });
    if (!result.exercises.length) {
      return toast(isOpen ? 'Tick at least one set first, or discard the workout' : 'Tick at least one set, or delete the workout');
    }
    const { blank } = openSets(workout);
    if (isOpen && blank && !(await confirmSheet({
      title: 'Finish now?', message: `${plural(blank, 'planned set')} not done will be left out.`, confirmLabel: 'Finish workout',
    }))) return;
    await closeWith(async () => {
      await db.put('workouts', result);
      if (isLive) stopRest();
    }, isOpen && !isLive ? dayAddress() : `/workouts/history/${workout.id}`);
    if (isClosed && isOpen) toast('Workout saved');
  }

  async function discard() {
    const done = countSets(workout);
    const agreed = await confirmSheet({
      title: 'Discard this workout?', message: done ? `${plural(done, 'finished set')} will be deleted. This cannot be undone.` : 'Nothing has been logged yet.',
      confirmLabel: 'Discard workout', danger: true,
    });
    if (!agreed) return;
    await closeWith(async () => {
      await db.remove('workouts', workout.id);
      stopRest();
    }, isLive ? '/workouts' : dayAddress());
  }

  // ---- Page ----

  const status = h('p', { class: 'muted workouts-status' });
  function progress() {
    const { filled, blank } = openSets(workout);
    const done = countSets(workout);
    const time = isLive ? `${formatClock((Date.now() - workout.startedAt) / 1000)} · ` : `${formatDay(workout.date, today)} · `;
    status.textContent = `${time}${done} of ${plural(done + filled + blank, 'set')} done`;
  }

  const shownLength = () => (isOpen ? workout.minutes : lengthInMinutes(workout)) ?? '';
  const lengthInput = numberInput({ value: shownLength(), class: 'input', placeholder: workout.loggedLater ? 'Optional' : '' });
  lengthInput.addEventListener('change', () => {
    const typed = parseNumber(lengthInput.value);
    const isCleared = lengthInput.value.trim() === '' && workout.loggedLater;
    if (!isCleared && !(Number.isInteger(typed) && typed >= 1 && typed < 600)) {
      toast('Enter 1 to 599 minutes');
    } else {
      if (isOpen) workout.minutes = typed;
      else workout.finishedAt = workout.startedAt + (typed ?? 0) * 60000;
      save();
    }
    lengthInput.value = shownLength();
  });

  const details = h('section', { class: 'section' }, h('h2', { class: 'section-title' }, 'Details'), h('div', { class: 'card workouts-form' },
    h('label', { class: 'field' }, h('span', {}, 'Name'), h('input', {
      class: 'input', type: 'text', autocomplete: 'off', value: workout.name,
      onchange: (event) => {
        workout.name = event.target.value.trim() || workout.name;
        event.target.value = workout.name;
        page.querySelector('h1').textContent = workout.name;
        save();
      },
    })),
    h('label', { class: 'field' }, h('span', {}, 'Day'), h('input', {
      class: 'input', type: 'date', max: dayKey(), value: workout.date,
      onchange: async (event) => {
        const day = event.target.value;
        if (!isDayKey(day) || day > dayKey()) return void (event.target.value = workout.date);
        if (workout.loggedLater) {
          const startedAt = laterStart(workouts.filter(({ id }) => id !== workout.id), day);
          if (!isOpen) workout.finishedAt += startedAt - workout.startedAt;
          workout.startedAt = startedAt;
        }
        workout.date = day;
        await save();
        if (!signal.aborted) refresh(); // "last time" depends on the day
      },
    })),
    !isLive && h('label', { class: 'field' }, h('span', {}, 'Length in minutes'), lengthInput),
    h('label', { class: 'field' }, h('span', {}, 'Notes'), h('textarea', {
      class: 'input', rows: '2', value: workout.notes ?? '', onchange: (event) => { workout.notes = event.target.value.trim(); save(); },
    }))));

  drawList();
  progress();
  page.classList.add('workouts-log');
  page.append(...[
    subHeader(workout.name, isLive ? '/workouts' : isOpen ? dayAddress() : `/workouts/history/${workout.id}`,
      h('button', { type: 'button', class: 'btn btn-primary', onclick: finish }, isOpen ? 'Finish' : 'Done')),
    status, list,
    h('button', { type: 'button', class: 'btn btn-block workouts-add', onclick: addExercises }, icon('plus', 20), 'Add exercise'),
    details,
    isOpen && h('button', { type: 'button', class: 'btn btn-block workouts-discard', onclick: discard }, 'Discard workout'),
  ].filter(Boolean));
  if (!isLive) return;

  // ---- Rest timer and clock ----

  if (!currentRest() && workout.restEndsAt > Date.now()) startRest(restSeconds, workout.restEndsAt);
  const bar = h('div', { class: 'workouts-rest' });
  const time = h('span', { class: 'workouts-rest-time number', role: 'timer' });
  const fill = h('i');
  const showTime = (rest) => {
    const left = Math.max(0, rest.endsAt - Date.now());
    time.textContent = formatClock(Math.ceil(left / 1000));
    fill.style.setProperty('--left', Math.min(1, left / (rest.seconds * 1000)));
  };
  const nudge = (seconds) => h('button', {
    type: 'button', class: 'btn', 'aria-label': `${seconds > 0 ? 'Add' : 'Take off'} 15 seconds`, onclick: () => addRest(seconds),
  }, seconds > 0 ? '+15' : '−15');
  const drawBar = (rest) => {
    bar.classList.toggle('is-running', Boolean(rest));
    if (rest) {
      bar.replaceChildren(fill, icon('timer', 22), time, nudge(-15), nudge(15), h('button', { type: 'button', class: 'btn', onclick: stopRest }, 'Skip'));
      showTime(rest);
    } else {
      bar.replaceChildren(
        h('button', { type: 'button', class: 'btn workouts-rest-start', onclick: () => { allowSound(); startRest(restSeconds); } },
          icon('timer', 20), `Rest ${formatClock(restSeconds)}`),
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Change rest time', onclick: changeRest }, icon('edit', 20)));
    }
  };
  function changeRest() {
    const use = async (seconds, close) => {
      close();
      restSeconds = seconds;
      drawBar(currentRest());
      await saveInTurn(() => db.setSetting('restSeconds', seconds));
    };
    sheet({
      title: 'Rest between sets',
      body: (close) => {
        const presets = [60, 90, 120, 180];
        const own = numberInput({ value: restSeconds, class: 'input' });
        return [
          segmented({ label: 'Rest time', value: restSeconds, options: presets.map((seconds) => [seconds, formatClock(seconds)]), onChange: (seconds) => use(seconds, close) }),
          h('form', {
            class: 'workouts-form',
            onsubmit: (event) => {
              event.preventDefault();
              const seconds = parseNumber(own.value);
              if (!Number.isInteger(seconds) || seconds < 5 || seconds > 3600) return toast('Enter 5 to 3,600 seconds');
              use(seconds, close);
            },
          }, h('label', { class: 'field' }, h('span', {}, 'Or your own, in seconds'), own), h('button', { class: 'btn btn-primary btn-block' }, 'Use this time')),
        ];
      },
    });
  }
  onRestChange((rest) => {
    drawBar(rest);
    if (rest) workout.restEndsAt = rest.endsAt;
    else delete workout.restEndsAt;
    save();
  }, { signal });
  drawBar(currentRest());
  page.append(bar);

  const ticking = setInterval(() => {
    progress();
    if (currentRest()) showTime(currentRest());
  }, 250);

  // Keeps the screen on, so the timer can be seen and heard between sets.
  let lock = null;
  const stayAwake = async () => {
    if (document.hidden || signal.aborted) return;
    try {
      lock = await navigator.wakeLock?.request('screen');
      if (signal.aborted) lock?.release();
    } catch { /* not allowed now, such as in low power mode */ }
  };
  document.addEventListener('visibilitychange', stayAwake, { signal });
  stayAwake();
  signal.addEventListener('abort', () => {
    clearInterval(ticking);
    document.querySelector('.workouts-cheer')?.remove();
    lock?.release().catch(() => {});
  });
}
