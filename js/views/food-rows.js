// Pieces shared by the Food tab's day and history pages.

import { formatNumber, h } from '../ui.js';
import { openEditFood } from './food-entry.js';

export const totalsText = ({ calories, protein }) => `${formatNumber(calories)} cal · ${formatNumber(protein)} g protein`;

/** An entry as a row that opens it for editing. `note` is an optional second line. */
export const entryRow = (entry, note) =>
  h('button', { type: 'button', class: 'row food-row', onclick: () => openEditFood(entry) },
    h('span', { class: 'row-label' }, entry.name, note && h('span', { class: 'small muted' }, note)),
    h('span', { class: 'food-row-numbers' },
      h('span', {}, h('span', { class: 'number' }, formatNumber(entry.calories)), ' cal'),
      h('span', { class: 'small muted' }, `${formatNumber(entry.protein)} g protein`)));
