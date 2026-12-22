// The rest timer. It lives outside the pages, so it keeps counting and still sounds on
// another tab. The workout page saves its end time, so a reload can pick it up again.

import { toast } from './ui.js';

let rest = null; // { endsAt, seconds }
let timeout;
let audio = null;
const events = new EventTarget();

export const currentRest = () => rest;

/** Calls `listener(rest or null)` when the timer starts, changes, ends or is skipped. */
export function onRestChange(listener, { signal } = {}) {
  events.addEventListener('change', () => listener(rest), { signal });
}

function set(next) {
  rest = next;
  clearTimeout(timeout);
  if (rest) timeout = setTimeout(check, Math.max(0, rest.endsAt - Date.now()));
  events.dispatchEvent(new Event('change'));
}

export const startRest = (seconds, endsAt = Date.now() + seconds * 1000) => set({ seconds, endsAt });

export const stopRest = () => rest && set(null);

export function addRest(seconds) {
  if (rest) set({ seconds: Math.max(1, rest.seconds + seconds), endsAt: Math.max(Date.now(), rest.endsAt + seconds * 1000) });
}

function check() {
  if (!rest) return;
  if (Date.now() < rest.endsAt) return set(rest);
  set(null);
  toast('Rest is over. Next set!');
  navigator.vibrate?.([200, 100, 200]); // iPhones have no vibration for web apps, so the sound matters
  playSound();
}

// iPhones stop timers while the app is in the background.
document.addEventListener('visibilitychange', () => !document.hidden && check());

/** iPhones allow sound only after a tap, so call this from the tap that starts the timer. */
export function allowSound() {
  try {
    if (!audio) {
      if (navigator.audioSession) navigator.audioSession.type = 'transient'; // over music, without stopping it
      audio = new AudioContext();
    }
    if (audio.state !== 'running') audio.resume().catch(() => {});
  } catch (error) {
    console.warn('Sound is not available', error);
  }
}

async function playSound() {
  if (!audio) return;
  try {
    if (audio.state !== 'running') await audio.resume();
    [660, 660, 990].forEach((frequency, i) => {
      const start = audio.currentTime + 0.05 + i * 0.22;
      const tone = audio.createOscillator();
      const volume = audio.createGain();
      tone.frequency.value = frequency;
      volume.gain.setValueAtTime(0.0001, start);
      volume.gain.exponentialRampToValueAtTime(0.5, start + 0.02);
      volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.2);
      tone.connect(volume).connect(audio.destination);
      tone.start(start);
      tone.stop(start + 0.21);
    });
  } catch (error) {
    console.warn('The rest sound could not play', error);
  }
}
