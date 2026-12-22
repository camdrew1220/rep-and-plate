// The Progress tab.

import { emptyState, pageHeader } from '../ui.js';

export default {
  id: 'progress',
  title: 'Progress',
  mount(page) {
    page.append(pageHeader('Progress'), emptyState('progress', 'No progress to chart yet', 'Trends for food, body weight and lifts will show here.'));
  },
};
