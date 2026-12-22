// The Food tab.

import { emptyState, pageHeader } from '../ui.js';

export default {
  id: 'food',
  title: 'Food',
  mount(page) {
    page.append(pageHeader('Food'), emptyState('food', 'No meals yet', 'Meals and snacks will be logged here.'));
  },
};
