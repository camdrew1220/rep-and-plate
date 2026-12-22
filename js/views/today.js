// The Today tab.

import { emptyState, pageHeader } from '../ui.js';

export default {
  id: 'today',
  title: 'Today',
  mount(page) {
    page.append(pageHeader('Today'), emptyState('today', 'Your day will show here', 'Calories, protein, water, sleep and streaks at a glance.'));
  },
};
