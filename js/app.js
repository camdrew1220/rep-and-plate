// Starts the app: data first, then the screens.

import * as db from './db.js';
import { dayKey } from './dates.js';
import { startPwa } from './pwa.js';
import { refresh, startRouter } from './router.js';
import { emptyState, isBusy, startUi } from './ui.js';
import today from './views/today.js';
import food from './views/food.js';
import workouts from './views/workouts.js';
import progress from './views/progress.js';
import settings from './views/settings.js';

/** Redraws the page when midnight passes, once nothing is being typed. */
function watchForNewDay() {
  let shownDay = dayKey();
  const check = () => {
    if (document.hidden || dayKey() === shownDay || isBusy()) return;
    shownDay = dayKey();
    refresh();
  };
  document.addEventListener('visibilitychange', check);
  setInterval(check, 30000);
}

startUi();
startPwa(); // before the data, so a fix can still arrive if opening the data fails
try {
  await db.initialise();
  await startRouter([today, food, workouts, progress, settings]);
  watchForNewDay();
} catch (error) {
  console.error(error);
  document.querySelector('#app').replaceChildren(
    emptyState('close', 'Your data could not be opened', 'Close the app completely and open it again. Nothing has been deleted.'));
}
