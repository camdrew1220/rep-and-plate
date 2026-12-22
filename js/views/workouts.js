// The Workouts tab.

import { emptyState, pageHeader } from '../ui.js';

export default {
  id: 'workouts',
  title: 'Workouts',
  mount(page) {
    page.append(pageHeader('Workouts'), emptyState('workouts', 'No workouts yet', 'Templates, sets and your workout history will live here.'));
  },
};
