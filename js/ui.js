// Shared interface pieces. Screens build their DOM with h() and these helpers.

import { icon } from './icons.js';

/**
 * Makes an element: h('button', { class: 'btn', onclick: save }, 'Save').
 * Text children are always plain text, so typed names can never become markup.
 * Children may be nodes, text, numbers, lists of those, or null/false to skip.
 */
export function h(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(props ?? {})) {
    if (value == null || value === false) continue;
    if (name.startsWith('on')) element.addEventListener(name.slice(2).toLowerCase(), value);
    else if (name === 'style') for (const [key, v] of Object.entries(value)) element.style.setProperty(key, v);
    else if (name === 'value') element.value = value;
    else element.setAttribute(name, value === true ? '' : value);
  }
  element.append(...children.flat(Infinity).filter((child) => child != null && child !== false));
  return element;
}

export const formatNumber = (value) => value.toLocaleString('en-US', { maximumFractionDigits: 1 });

/** A page's large title, with an optional button or control on the right. */
export const pageHeader = (title, action) => h('header', { class: 'page-header' }, h('h1', {}, title), action);

/** Header of a page below a tab's first page, with a way back. `back` is an address such as "/food". */
export const subHeader = (title, back, action) => h('header', { class: 'page-header sub-header' },
  h('a', { class: 'icon-btn', href: `#${back}`, 'aria-label': 'Back' }, icon('back')), h('h1', {}, title), action);

/** Reads a typed number ("1,850", "7.5"). Returns null when blank or not a number. */
export function parseNumber(value) {
  const cleaned = String(value).replaceAll(',', '').trim();
  return cleaned !== '' && Number.isFinite(Number(cleaned)) ? Number(cleaned) : null;
}

/**
 * A number input that opens the number keypad and selects its value on focus.
 * `onCommit(number)` runs when a valid new value is entered; anything outside
 * min–max goes back to the last good value with a message. For inputs read by a
 * form's own Save button, leave onCommit out and use parseNumber(input.value).
 */
export function numberInput({ value = null, min = 0, max = Infinity, decimals = false, onCommit, ...props }) {
  const show = (number) => (number == null ? '' : String(number));
  let last = value;
  const input = h('input', {
    type: 'text', inputmode: decimals ? 'decimal' : 'numeric', autocomplete: 'off', enterkeyhint: 'done',
    class: 'input', value: show(value), ...props,
  });
  input.addEventListener('focus', () => input.select());
  input.addEventListener('keydown', (event) => event.key === 'Enter' && onCommit && input.blur());
  if (onCommit) {
    input.addEventListener('change', () => {
      const number = parseNumber(input.value);
      if (number == null || number < min || number > max || (!decimals && !Number.isInteger(number))) {
        input.value = show(last);
        toast(`Enter a ${decimals ? '' : 'whole '}number from ${formatNumber(min)} to ${formatNumber(max)}`);
        return;
      }
      input.value = show(number);
      if (number === last) return;
      last = number;
      onCommit(number);
    });
  }
  return input;
}

/** A row of choices where one is on. `options` is [[value, label], …]. */
export function segmented({ label, options, value, onChange }) {
  const buttons = options.map(([option, text]) =>
    h('button', {
      type: 'button', 'aria-pressed': String(option === value),
      onclick: () => {
        buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(options[i][0] === option)));
        onChange(option);
      },
    }, text));
  return h('div', { class: 'segmented', role: 'group', 'aria-label': label }, buttons);
}

/** The standard "nothing here yet" block. */
export const emptyState = (iconName, title, text, action) =>
  h('div', { class: 'empty' }, h('div', { class: 'empty-icon' }, icon(iconName, 30)), h('h2', {}, title), h('p', {}, text), action);

// ---- Toast ----

let toastTimer;

/** A short message above the tab bar. `action` is an optional { label, run } button (for undo). */
export function toast(message, action) {
  document.querySelector('.toast')?.remove();
  clearTimeout(toastTimer);
  const element = h('div', { class: 'toast', role: 'status' }, h('span', {}, message),
    action && h('button', { type: 'button', onclick: () => { element.remove(); action.run(); } }, action.label));
  // An open sheet covers the page, so the message has to go inside it to be seen.
  ([...document.querySelectorAll('dialog[open]:not(.closing)')].at(-1) ?? document.body).append(element);
  toastTimer = setTimeout(() => element.remove(), action ? 5000 : 2800);
}

/** Runs a save and says so if it fails, instead of failing silently. Resolves true when saved. */
export async function trySave(work) {
  try {
    await work();
    return true;
  } catch (error) {
    console.error(error);
    toast('That was not saved. Try again.');
    return false;
  }
}

// ---- Sheets ----

const openSheets = new Set();

/**
 * A panel that slides up from the bottom. `body` is a node or list of nodes, or a
 * function that gets close() and returns them. `focus` is an input to focus at once
 * (iOS shows the keypad only when this runs directly from a tap).
 * Returns { close(result), closed } where `closed` is a promise of the result.
 */
export function sheet({ title, body, focus }) {
  let finish;
  const closed = new Promise((resolve) => (finish = resolve));
  let isOpen = true;
  const close = (result) => {
    if (!isOpen) return;
    isOpen = false;
    openSheets.delete(close);
    dialog.classList.add('closing');
    setTimeout(() => dialog.remove(), 180);
    finish(result);
  };
  const dialog = h('dialog', { class: 'sheet', 'aria-label': title },
    h('div', { class: 'sheet-head' }, h('h2', {}, title),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close', onclick: () => close() }, icon('close'))),
    h('div', { class: 'sheet-body' }, typeof body === 'function' ? body(close) : body));
  dialog.addEventListener('cancel', (event) => {
    if (event.target !== dialog) return; // a file picker inside also sends "cancel"
    event.preventDefault();
    close();
  });
  dialog.addEventListener('click', (event) => event.target === dialog && close());
  document.body.append(dialog);
  dialog.showModal();
  if (focus) focus.focus();
  else document.activeElement?.blur();
  openSheets.add(close);
  return { close, closed };
}

export const closeSheets = () => [...openSheets].forEach((close) => close());

/**
 * Asks before something that can't be undone. Resolves true or false.
 * With `typeToConfirm`, that word must be typed before the button works.
 */
export function confirmSheet({ title, message, confirmLabel, danger = false, typeToConfirm }) {
  return sheet({
    title,
    body: (close) => {
      const button = h('button', {
        type: 'button', class: `btn btn-block ${danger ? 'btn-danger' : 'btn-primary'}`,
        disabled: Boolean(typeToConfirm), onclick: () => close(true),
      }, confirmLabel);
      const input = typeToConfirm && h('input', {
        class: 'input', type: 'text', autocomplete: 'off', autocapitalize: 'characters', autocorrect: 'off', spellcheck: 'false',
        oninput: () => (button.disabled = input.value.trim().toUpperCase() !== typeToConfirm),
      });
      return [
        h('p', {}, message),
        input && h('label', { class: 'field' }, h('span', {}, `Type ${typeToConfirm} to confirm`), input),
        button,
        h('button', { type: 'button', class: 'btn btn-block', onclick: () => close(false) }, 'Cancel'),
      ];
    },
  }).closed.then(Boolean);
}

/** True while a reload or redraw could lose typing: a sheet is open or a field has focus. */
export const isBusy = () =>
  openSheets.size > 0 || Boolean(document.activeElement?.matches('input:not([type=file]), textarea, select'));

/** Saves a half-entered field if the app is swiped away, and keeps sheets above the keyboard. */
export function startUi() {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && document.activeElement?.matches('input, textarea')) document.activeElement.blur();
  });
  const viewport = window.visualViewport;
  if (!viewport) return;
  const place = () => {
    const covered = viewport.scale > 1.01 ? 0 : Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
    document.documentElement.style.setProperty('--keyboard', `${Math.round(covered)}px`);
  };
  viewport.addEventListener('resize', place);
  viewport.addEventListener('scroll', place);
}
