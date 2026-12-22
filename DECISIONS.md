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

- **Suggestions show each name once, with the numbers from the last time**, so a corrected number replaces the old one. They
  are ranked by how well the name matches, then by how often and how recently it was eaten, with a boost for the same type.
  They show before anything is typed, so a usual food takes three taps: Add, the food, Add.
- **Add meal picks the type itself**: by the clock today (lunch from 11 AM, dinner from 4 PM), and the first missing meal on an
  earlier day. The + beside a group adds to that group.
- **Calories are required, blank protein counts as 0**, because many foods have none.
- **Delete works at once and offers Undo**, instead of asking first.
- **Errors show inside the sheet**, because the iPhone keyboard would cover a toast.
- **No future days.** The app records what was eaten.
- **`add=meal` and `add=snack` in a Food address open the form.** Prefer calling `openAddFood` from a tap: iOS only shows the
  keyboard for a field focused directly by a tap.

## Workouts

## Today and habits

- **A streak needs the full target** (at least the number, not close to it), because the goal is to gain weight. Eating more
  than the target still counts.
- **Today adds to a streak once its target is hit, but doesn't break it before then.** Otherwise every morning would show 0.
- **The workout count is workouts this week, Sunday to Saturday.** Two on one day count as two, matching the weekly target.
- **Streaks and nudges show only on today.** An earlier day shows what was logged then, by the targets of that day.
- **The suggested workout repeats your own order**: whatever followed the last one the time before, or else the next template.
  Someone who only does Push, Pull and Legs is then not sent to Upper every third day.
- **Each water tap offers Undo**, and "other" lists the day's water so older taps can be removed.
- **Sleep is a grid of half hours**, so the usual night takes two taps and no typing.
- **The weigh-in nudge is at the top but only on its day; the backup reminder is at the bottom** because it stays until done.
- **Arrows and swipes replace the address**, so Back doesn't step through every day looked at. Swipes that start at the screen
  edge are left to iOS.

## Progress
