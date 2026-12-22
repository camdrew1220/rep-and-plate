# Decisions

What was decided and why. Add new ones under your area.

## Foundation

- **Days are text keys (`2026-12-21`) in local time.** They sort correctly, work as database ranges, and can't shift when the
  time zone or daylight saving changes. Weeks start on Sunday, as on a US calendar.
- **Targets keep their history.** Raising the calorie target must not break streaks already earned or redraw old charts.
- **Water is one record per tap**, not a daily total, so a wrong tap can be undone.
- **One weigh-in per day.** Logging again on the same day is a correction.
- **Workouts copy exercise names and kinds** so history survives edits to the library.
- **An unfinished workout is a normal record with no `finishedAt`.** It is saved as it goes, so closing the app loses nothing.
- **Built-in exercises are saved as data, not kept in code**, so they can be edited and are part of backups.
- **Every save and import is checked against the format.** A bad number is refused where it happens instead of breaking a
  chart months later. Unknown fields are kept, so screens can add small things without a format change.
- **An import replaces everything in one step or changes nothing.**
- **Starting targets are 2,800 cal, 140 g, 100 oz and 4 workouts a week** until changed. The helper uses about 15 cal per lb
  plus 400, 0.9 g protein per lb and 0.6 oz water per lb, which are common rules of thumb.
- **sw.js holds a generated list of files with hashes** (`tools/stamp-sw.mjs`). This is not a build step: the app runs without
  it, but offline use needs the exact file list. The hashes mean a phone that checks in the middle of a deploy never gets a mix
  of old and new files. It keeps the old version and tries again later.
- **Updates apply when the app is opened or brought back to the front**, never while a sheet or field is open. iPhones keep apps
  suspended for days, so waiting for a full restart would delay updates for too long.
- **Export uses the iPhone share sheet** (Save to Files), and a normal download elsewhere. Cancelling the share sheet does not
  count as a backup.
- **A content security policy blocks requests to other sites**, which enforces the no-tracking rule.
- **Green is the accent; calories are orange, protein purple, water blue**, with brighter versions in dark mode.
- **`tests/index.js` loads the test files**, because current Node versions open a folder's index file for `node --test tests/`.

## Food

## Workouts

- **Built-ins are added in `db.initialise()`**, so Today can offer a quick start before the Workouts tab is ever opened. Raise
  `SEED_VERSION` in js/workout-seed.js to add more; ones already edited or deleted are left alone.
- **Empty fields show last time's numbers in grey, and ticking the set accepts them.** Repeating a workout is one tap per
  set. If the weight changes, later sets suggest the new weight.
- **"Add set" copies the set above it.**
- **Ticking a set starts the rest timer**, except for cardio and the last open set. It keeps running on other tabs, and its
  end time is saved in the workout so a reload doesn't lose it.
- **The rest timer uses sound, and the screen stays on while logging.** iPhones give web apps no vibration and pause them
  when the phone is locked, so a locked phone can't sound. It tells you when you return.
- **One workout in progress at a time.** Starting another opens the one in progress.
- **Only ticked sets are kept when finishing.** Sets with numbers typed in but not ticked are asked about, because forgetting
  the tick is easy.
- **A workout forgotten for over 45 minutes ends at its last change**, so its length stays believable.
- **Records:** heaviest weight, most reps at a weight done before, and best estimated one-rep max for lifts; the same without
  the one-rep max for bodyweight; longest time and distance for cardio. The first time is a starting point, not a record,
  and more reps don't count if more were already done with a heavier weight.
- **"Next up" is the template after the last one done**, in list order. It fits both push/pull/legs and upper/lower.
- **Exercises are removed from the library, never deleted**, because old workouts and templates still point to them. Adding
  the same name again brings it back. The kind can't change afterwards, since that would mix up its history.
- **Cardio time is typed in minutes** (20.5), because the iPhone number keypad has no colon.

## Today and habits

## Progress
