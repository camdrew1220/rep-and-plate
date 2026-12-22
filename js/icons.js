// Line icons, drawn on a 24 × 24 grid in the current text color.

const PATHS = {
  today: 'M12 3a9 9 0 1 0 9 9M12 7.5a4.5 4.5 0 1 0 4.5 4.5M16 3.9A9 9 0 0 1 20.1 8',
  food: 'M7 3v7a2.5 2.5 0 0 1-5 0V3M4.5 3v18M17 21v-7M17 14c-2.5 0-4-2.4-4-5.500S14.5 3 17 3s4 2.4 4 5.5-1.5 5.5-4 5.500Z',
  workouts: 'M8 12h8M5 7.500v9M8 5.500v13M16 5.500v13M19 7.500v9M2.5 10.500v3M21.5 10.500v3',
  progress: 'M3.5 20.500h17M4 15l5-5 4 3.5 7-8M15.5 5.500H20V10',
  settings: 'M4 7h8M18 7h2M4 17h2M12 17h8M15 4.500a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM9 14.500a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6 6 18',
  check: 'M5 12.500l4.5 4.500L19 7.5',
  back: 'M14.5 5 7.5 12l7 7',
  forward: 'M9.5 5l7 7-7 7',
  trash: 'M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5',
  edit: 'M4 20l1-4.500L16 4.500l3.5 3.500L8.5 19 4 20Z',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM15.5 15.5 20 20',
  more: 'M5.5 12h.01M12 12h.01M18.5 12h.01',
  play: 'M8 5.500v13l10.500-6.500Z',
  up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M6 13l6 6 6-6',
  timer: 'M12 6a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15ZM12 10v4M9.5 2.500h5',
  copy: 'M9 9h11v11H9zM15 9V4H4v11h5',
  water: 'M12 3s6.5 7 6.5 11.500a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3Z',
  sleep: 'M20 14.500A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.500Z',
  weight: 'M4 4h16v16H4zM8 10.500a4.5 4.5 0 0 1 8 0ZM12 10.500l1.5-2',
  calendar: 'M4 6h16v14H4zM4 10.500h16M8 3.500V8M16 3.500V8',
  trophy: 'M7 4h10v5a5 5 0 0 1-10 0ZM7 5.500H3.500C3.5 9 5 10.5 7.5 11M17 5.500h3.500c0 3.5-1.5 5-4 5.500M12 14v4M8 20.500h8',
  flame: 'M12 3c.5 4 5.5 5.5 5.5 11a5.5 5.5 0 0 1-11 0c0-2.5 1.5-4 2.5-5 .3 1.5 1 2.3 2 2.500C11 8.5 10.5 6 12 3Z',
  download: 'M12 4v11M7.5 11l4.5 4.5 4.5-4.500M4.5 20h15',
  upload: 'M12 15.500V4.500M7.5 8.5 12 4l4.5 4.500M4.5 20h15',
};

/** An SVG icon by name. Decorative: put the label on the button around it. */
export function icon(name, size = 24) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', PATHS[name]);
  svg.append(path);
  return svg;
}
