# Data format, version 1

Everything is in one IndexedDB database, `rep-and-plate`. `js/schema.js` holds the rules in code and checks every save and
every import. Use it only through `js/db.js`.

Common to all: `date` is a local day, `YYYY-MM-DD`. Times (`createdAt`, `startedAt`, …) are milliseconds since 1970.
`db.put` fills in `id`, `createdAt` and `updatedAt`. Every store except `settings` has `createdAt` and `updatedAt`.
Weights are pounds, water is ounces, distances are miles.

| Store | Key | Fields |
| --- | --- | --- |
| `food` | `id` | `date`, `type` (`breakfast`, `lunch`, `dinner`, `snack`), `name`, `calories`, `protein` (g) |
| `water` | `id` | `date`, `ounces`. One record per tap, so the last one can be undone |
| `sleep` | `date` | `hours`. `date` is the day you woke up |
| `weighIns` | `date` | `pounds`. One per day; logging again replaces it |
| `exercises` | `id` | `name`, `kind` (`lift`, `bodyweight`, `cardio`), `group` (text, may be empty), `builtIn`, `archived` |
| `templates` | `id` | `name`, `order`, `builtIn`, `exercises`: list of `{ exerciseId, sets, reps }` |
| `workouts` | `id` | See below |
| `targets` | `date` | `calories`, `protein`, `water`, `weeklyWorkouts`. Applies from `date` until the next record |
| `settings` | `key` | `value`. One record per setting |

`food`, `water` and `workouts` have an index on `date`. `db.getRange(store, from, to)` works on them and on the stores
keyed by `date`.

## Templates

`sets` is a planned number of sets, `reps` is a text goal such as `"8–12"` (empty for cardio).

## Workouts

```js
{
  id, date, name,            // name is copied from the template, or typed
  templateId,                // or null
  startedAt, finishedAt,     // finishedAt is null while the workout is in progress
  notes,
  exercises: [
    { exerciseId, name, kind, sets: [ … ] }
  ]
}
```

`name` and `kind` are copied into the workout, so history still reads right after an exercise is renamed or removed.

Sets by kind, each with `done` (true once ticked):

- `lift`: `{ weight, reps, done }`
- `bodyweight`: `{ reps, addedWeight, done }` (`addedWeight` is 0 for none)
- `cardio`: `{ seconds, miles, done }` (`miles` may be null)

Numbers may be null until a set is done. Only finished workouts (`isFinished` in js/totals.js) and only done sets count in
streaks, records and charts. Personal records are worked out from the workouts, never stored.

A workout logged after its day has `loggedLater: true`. Its `startedAt` is only for ordering (noon, or just after that day's other
workouts), and `finishedAt` equals `startedAt` when no length was given. While unfinished, `minutes` holds the length typed in.

Two more optional extras: `goal` on an exercise (the template's `reps` text), and `restEndsAt` on an unfinished workout (when the
running rest timer ends).

## Settings

| Key | Default | Meaning |
| --- | --- | --- |
| `weighInDay` | 0 | 0 = Sunday … 6 = Saturday |
| `bottleOunces` | 24 | Own bottle size |
| `restSeconds` | 120 | Rest timer length |
| `lastBackupAt` | null | Time of the last export |
| `installedAt` | null | First launch |
| `seedVersion` | 0 | Which built-in exercises and templates have been added |

Defaults come from `SETTING_DEFAULTS`; `db.getSettings()` fills them in.

Built-in exercises and templates are ordinary records with fixed ids (such as `bench-press`) and `builtIn: true`. Add them when
`seedVersion` is lower than the version in the code, then raise it. That way edits and deletions last, backups stay
complete, and "Delete all data" brings the originals back.

## Changing the format

Extra fields on a record are kept and need no new version, as long as the code copes when they are missing. For anything else
(a new store, a renamed or required field): raise `FORMAT_VERSION`, add `MIGRATIONS[version]`, update the rules, this file and
`tests/sample-data.js`, and add a test. One migration upgrades both the phone's database and older backup files.

## Backup files

`{ app: "rep-and-plate", formatVersion, exportedAt, data: { food: [...], water: [...], … } }`. An import is checked in full
before anything is replaced, and replaces everything in one step or not at all.
