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
- **"Next up" uses the same rule as Today** (`nextTemplate` in js/habits.js), so the two never disagree.
- **Exercises are removed from the library, never deleted**, because old workouts and templates still point to them. Adding
  the same name again brings it back. The kind can't change afterwards, since that would mix up its history.
- **Cardio time is typed in minutes** (20.5), because the iPhone number keypad has no colon.
- **A workout can be logged from any earlier day on Today** ("Log workout"), because that is where a missing one is noticed, and
  the Progress calendar leads there too. It opens the normal logging screen without the clock, rest timer and celebrations,
  and returns to that day.
- **A workout logged later has no length unless one is typed**, since the time spent typing it in says nothing. The length of
  any finished workout can be corrected under Edit.
- **Last time, records and "Next up" go by the day a workout was done**, not when it was entered.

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

- **One time range at the top drives the food, water, sleep, weight and lift numbers**, so they always describe the same days.
  The calendar above it has its own month arrows. The choice lasts until the app is closed.
- **Averages use only logged days, and leave out today** until it is over. Counting an empty or half-finished day as low intake
  would make the average look worse than it was. Sleep counts today, because the night is over.
- **"Target hit" means reaching the target of that day or going over it.** For gaining weight, more is not a miss.
- **At 1 and 3 months the daily bars fade and weekly averages are drawn over them**, because single days say little there.
  Weeks run Sunday to Saturday, as everywhere in the app.
- **Body weight always shows at least 4 weeks**, since one week holds a single weigh-in.
- **The weight trend is a straight line of best fit over the days shown**, from 3 weigh-ins up. It evens out daily swings and gives
  a pace in pounds a week. The 4-week change is the plain difference between two weigh-ins, so it can be checked by hand:
  the newest against the one closest to 4 weeks earlier (3 to 5 weeks).
- **The weight axis covers at least 4 lb**, so normal swings don't look dramatic.
- **A lift's top weight is the heaviest finished set of the day. Its one-rep max is the best estimate from any set that day**,
  so a lighter set with more reps still shows as progress. Changes compare with the last session before the range.
- **Only lifts have strength charts.** Bodyweight and cardio exercises show in the calendar's day details.
- **The calendar covers everything logged, not only workouts, and is at the top of the tab**, because it is the way into any
  earlier day and was hidden below all the charts. It stays on its month when you come back from editing a day.
- **"All goals met" means the calorie, protein and water targets of that day**, the three with a daily target. Workouts have a
  weekly target, so a rest day can still earn the mark. Sleep has no target.
- **The mark is the app's logo, below the number.** Workout days have a shaded circle, so both can show on one day.
- **A day opens as a read-only sheet with a link to edit it on Today**, so there is one place for changing logs.
- **Sleep and body weight use the green accent**, because the other colors belong to calories, protein and water.
- **"Log weight" opens the same weigh-in sheet as Today, over the charts.** Going through the Today tab left you there, and iOS
  shows the keypad only for a sheet opened straight from a tap.

## Version 1 polish

- **Coming to Workouts from another tab opens the workout in progress.** Logging water between sets is common, and it cost an
  extra tap on Continue each time. The back arrow still leads to the tab's first page.
- **The backup reminder on Today saves the backup itself**, instead of leading to Settings.
- **Today asks to add the app to the home screen when it is open in Safari on an iPhone**, because anything logged there does not
  carry over to the home screen app.
- **Pages below a tab's first page share one header** (`subHeader` in js/ui.js), and the chosen part of a segmented control has
  its own color (`--selected`), because the card color looked pressed in instead of raised in dark mode.
- **`tests/browser/days.mjs` uses the app for eight days through its screens, mostly offline**, because the tabs were built
  separately and the links between them were the least tested part. It also fails if a control is too small to tap.
