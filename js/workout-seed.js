// The exercises and templates that come with the app. They are saved as ordinary records
// once (see seedRecords), so edits last. To add more later: raise SEED_VERSION and put
// `since: <that version>` on the new items. Never change an id.

export const SEED_VERSION = 1;

const lifts = (group, items) => items.map(([id, name]) => ({ id, name, kind: 'lift', group }));
const bodyweight = (group, items) => items.map(([id, name]) => ({ id, name, kind: 'bodyweight', group }));

export const SEED_EXERCISES = [
  ...lifts('Chest', [
    ['bench-press', 'Bench press'], ['incline-bench-press', 'Incline bench press'], ['dumbbell-bench-press', 'Dumbbell bench press'],
    ['incline-dumbbell-press', 'Incline dumbbell press'], ['machine-chest-press', 'Machine chest press'], ['cable-fly', 'Cable fly'],
  ]),
  ...bodyweight('Chest', [['push-up', 'Push-up'], ['dip', 'Dip']]),
  ...lifts('Back', [
    ['barbell-row', 'Barbell row'], ['dumbbell-row', 'Dumbbell row'], ['lat-pulldown', 'Lat pulldown'],
    ['seated-cable-row', 'Seated cable row'], ['deadlift', 'Deadlift'], ['face-pull', 'Face pull'],
  ]),
  ...bodyweight('Back', [['pull-up', 'Pull-up'], ['chin-up', 'Chin-up'], ['inverted-row', 'Inverted row']]),
  ...lifts('Shoulders', [
    ['overhead-press', 'Overhead press'], ['dumbbell-shoulder-press', 'Dumbbell shoulder press'],
    ['lateral-raise', 'Lateral raise'], ['rear-delt-fly', 'Rear delt fly'], ['shrug', 'Shrug'],
  ]),
  ...lifts('Arms', [
    ['barbell-curl', 'Barbell curl'], ['dumbbell-curl', 'Dumbbell curl'], ['hammer-curl', 'Hammer curl'], ['preacher-curl', 'Preacher curl'],
    ['triceps-pushdown', 'Triceps pushdown'], ['overhead-triceps-extension', 'Overhead triceps extension'], ['skull-crusher', 'Skull crusher'],
  ]),
  ...lifts('Legs', [
    ['back-squat', 'Back squat'], ['front-squat', 'Front squat'], ['goblet-squat', 'Goblet squat'], ['leg-press', 'Leg press'],
    ['romanian-deadlift', 'Romanian deadlift'], ['hip-thrust', 'Hip thrust'], ['walking-lunge', 'Dumbbell lunge'],
    ['bulgarian-split-squat', 'Bulgarian split squat'], ['leg-extension', 'Leg extension'], ['leg-curl', 'Leg curl'],
    ['standing-calf-raise', 'Standing calf raise'], ['seated-calf-raise', 'Seated calf raise'],
  ]),
  ...bodyweight('Legs', [['bodyweight-squat', 'Bodyweight squat']]),
  ...bodyweight('Core', [
    ['hanging-leg-raise', 'Hanging leg raise'], ['crunch', 'Crunch'], ['sit-up', 'Sit-up'], ['back-extension', 'Back extension'],
  ]),
  ...lifts('Core', [['cable-crunch', 'Cable crunch']]),
  ...[
    ['running', 'Running'], ['walking', 'Walking'], ['treadmill', 'Treadmill'], ['stationary-bike', 'Stationary bike'], ['cycling', 'Cycling'],
    ['elliptical', 'Elliptical'], ['rowing-machine', 'Rowing machine'], ['stair-climber', 'Stair climber'], ['swimming', 'Swimming'],
  ].map(([id, name]) => ({ id, name, kind: 'cardio', group: 'Cardio' })),
];

const template = (id, name, order, exercises) =>
  ({ id, name, order, exercises: exercises.map(([exerciseId, sets, reps]) => ({ exerciseId, sets, reps })) });

export const SEED_TEMPLATES = [
  template('push', 'Push', 0, [
    ['bench-press', 4, '6–8'], ['overhead-press', 3, '8–10'], ['incline-dumbbell-press', 3, '8–12'],
    ['lateral-raise', 3, '12–15'], ['triceps-pushdown', 3, '10–12'],
  ]),
  template('pull', 'Pull', 1, [
    ['pull-up', 3, '6–10'], ['barbell-row', 4, '6–8'], ['seated-cable-row', 3, '8–12'],
    ['face-pull', 3, '12–15'], ['barbell-curl', 3, '8–12'],
  ]),
  template('legs', 'Legs', 2, [
    ['back-squat', 4, '6–8'], ['romanian-deadlift', 3, '8–10'], ['leg-press', 3, '10–12'],
    ['leg-curl', 3, '10–12'], ['standing-calf-raise', 4, '12–15'],
  ]),
  template('upper', 'Upper', 3, [
    ['bench-press', 3, '6–8'], ['barbell-row', 3, '6–8'], ['dumbbell-shoulder-press', 3, '8–10'],
    ['lat-pulldown', 3, '8–12'], ['dumbbell-curl', 2, '10–12'], ['triceps-pushdown', 2, '10–12'],
  ]),
  template('lower', 'Lower', 4, [
    ['deadlift', 3, '4–6'], ['front-squat', 3, '6–8'], ['walking-lunge', 3, '10–12'],
    ['leg-extension', 3, '10–15'], ['seated-calf-raise', 3, '12–15'],
  ]),
];

/** What to add to a phone that has seen the built-ins up to `seenVersion`. Records it already has stay as they are. */
export function seedRecords(seenVersion, existing = { exercises: [], templates: [] }) {
  if (seenVersion >= SEED_VERSION) return null;
  const missing = (items, records) => {
    const ids = new Set(records.map(({ id }) => id));
    return items.filter(({ id, since = 1 }) => since > seenVersion && !ids.has(id)).map(({ since, ...item }) => ({ ...item, builtIn: true }));
  };
  return {
    exercises: missing(SEED_EXERCISES, existing.exercises),
    templates: missing(SEED_TEMPLATES, existing.templates),
    settings: [{ key: 'seedVersion', value: SEED_VERSION }],
  };
}
