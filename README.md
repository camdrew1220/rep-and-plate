# Rep & Plate

A personal fitness tracker for the iPhone home screen, made for working out more and gaining weight. It works offline, has no
account and no tracking, and keeps all data on the phone.

**https://camdrew1220.github.io/rep-and-plate/**

## Install it on an iPhone

1. Open the link above in **Safari**.
2. Tap **Share**, then **Add to Home Screen**, then **Add**.
3. Open **Rep & Plate** from the home screen, once with a connection. After that it also opens offline.
4. In **Settings**, set your targets (or tap **Suggest from my body weight**), your water bottle size and your weigh-in day.

Do this before you start logging. The home screen app keeps its own data, separate from Safari.

## What it does

- **Today:** calories, protein and water against your targets, water in one tap, sleep, weigh-in, workout quick start and
  streaks. The arrows or a swipe open earlier days.
- **Food:** meals and snacks with calories and protein. Foods you have logged before come up as you type, with their numbers.
  History can be filtered by type and searched by name.
- **Workouts:** Push, Pull, Legs, Upper and Lower templates to use or change, plus your own. It logs lifts, bodyweight exercises
  and cardio, shows what you did last time, times your rests and marks personal records.
- **Progress:** a calendar where each day opens with everything logged on it, marked with the app's logo when the calorie, protein
  and water targets were all hit. Below it, charts of food, water, sleep, body weight and each lift, and weekly averages.
- **Settings:** targets, bottle size, weigh-in day and backups.

## Backups

Your data exists only on your phone, and deleting the app deletes it. **Settings > Export backup** saves everything as one file:
choose **Save to Files** and a folder in iCloud Drive. **Import backup** puts it back, on this phone or a new one, and replaces
what is in the app. Today reminds you when the last backup is more than two weeks old.

## Updates

New versions download by themselves and start the next time you open the app or come back to it. Your data stays.

## Good to know

- The rest timer plays a sound. iPhones don't let web apps vibrate, or run while the phone is locked, so the screen stays on
  while you log a workout.
- Suggested targets are common rules of thumb, not medical advice.

## Development

Plain HTML, CSS and JavaScript, with no build step. See [CLAUDE.md](CLAUDE.md) for commands and layout, [DATA.md](DATA.md) for the
data format and [DECISIONS.md](DECISIONS.md) for why things work the way they do.
