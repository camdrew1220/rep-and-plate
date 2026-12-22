// All data access. Nothing else in the app touches IndexedDB.

import { FORMAT_VERSION, SETTING_DEFAULTS, STORES, STORE_NAMES, cleanRecord, migrateSnapshot, stampRecord } from './schema.js';
import { DEFAULT_TARGETS, targetsOn } from './targets.js';
import { dayKey } from './dates.js';
import { seedRecords } from './workout-seed.js';

const DB_NAME = 'rep-and-plate';
let connection = null;

// ---- Opening ----

function createStore(database, name) {
  const store = database.createObjectStore(name, { keyPath: STORES[name].key });
  if (STORES[name].byDate) store.createIndex('date', 'date');
}

/** Upgrades inside one transaction: if anything fails, the old data stays as it was. */
function upgrade(database, transaction, oldVersion) {
  const existing = [...database.objectStoreNames];
  const snapshot = {};
  let waiting = existing.length;
  const rebuild = () => {
    try {
      const migrated = oldVersion === 0 ? {} : migrateSnapshot(snapshot, oldVersion);
      for (const name of existing) database.deleteObjectStore(name);
      for (const name of STORE_NAMES) {
        createStore(database, name);
        for (const record of migrated[name] ?? []) transaction.objectStore(name).put(record);
      }
    } catch (error) {
      console.error(error);
      transaction.abort();
    }
  };
  if (!waiting) rebuild();
  for (const name of existing) {
    transaction.objectStore(name).getAll().onsuccess = (event) => {
      snapshot[name] = event.target.result;
      if (--waiting === 0) rebuild();
    };
  }
}

function open() {
  connection ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, FORMAT_VERSION);
    request.onupgradeneeded = (event) => upgrade(request.result, request.transaction, event.oldVersion);
    request.onerror = () => {
      connection = null;
      reject(request.error);
    };
    request.onsuccess = () => {
      const database = request.result;
      database.onclose = () => (connection = null);
      database.onversionchange = () => {
        database.close();
        connection = null;
      };
      resolve(database);
    };
  });
  return connection;
}

/** Runs `work(transaction)` and resolves with its request's result once saved. */
async function run(stores, mode, work, retry = true) {
  const database = await open();
  let transaction;
  try {
    transaction = database.transaction(stores, mode);
  } catch (error) {
    // iOS can drop the connection while the app is in the background.
    if (!retry || error.name === 'NotFoundError') throw error;
    connection = null;
    return run(stores, mode, work, false);
  }
  return new Promise((resolve, reject) => {
    let request;
    transaction.oncomplete = () => resolve(request?.result);
    transaction.onabort = () => reject(transaction.error ?? new Error('The change was not saved'));
    try {
      request = work(transaction);
    } catch (error) {
      transaction.abort();
      reject(error);
    }
  });
}

// ---- Change events ----

const changes = new EventTarget();

/** Calls `listener(storeNames)` after each save. Pass the view's signal to stop with it. */
export function onChange(listener, { signal } = {}) {
  changes.addEventListener('change', (event) => listener(event.detail), { signal });
}
const announce = (stores) => changes.dispatchEvent(new CustomEvent('change', { detail: stores }));

// ---- Records ----

const makeId = () =>
  crypto.randomUUID?.() ?? [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');

export const get = (store, key) => run([store], 'readonly', (tx) => tx.objectStore(store).get(key));

export const getAll = (store) => run([store], 'readonly', (tx) => tx.objectStore(store).getAll());

/** Records of a dated store from day `from` to day `to` (both included), oldest day first. */
export function getRange(store, from, to = from) {
  return run([store], 'readonly', (tx) => {
    const source = tx.objectStore(store);
    return (STORES[store].byDate ? source.index('date') : source).getAll(IDBKeyRange.bound(from, to));
  });
}

/** Adds or replaces records in one step (all or none). Returns them as saved. */
export async function putAll(store, records) {
  const now = Date.now();
  const saved = records.map((record) => cleanRecord(store, stampRecord(store, record, now, makeId)));
  await run([store], 'readwrite', (tx) => {
    for (const record of saved) tx.objectStore(store).put(record);
  });
  announce([store]);
  return saved;
}

/** Adds or replaces one record. Fills in id, createdAt and updatedAt. Returns it as saved. */
export const put = async (store, record) => (await putAll(store, [record]))[0];

export async function remove(store, key) {
  await run([store], 'readwrite', (tx) => tx.objectStore(store).delete(key));
  announce([store]);
}

// ---- Settings and targets ----

/** All settings, with defaults for any not set yet. */
export async function getSettings() {
  const settings = { ...SETTING_DEFAULTS };
  for (const { key, value } of await getAll('settings')) settings[key] = value;
  return settings;
}

export const setSetting = (key, value) => put('settings', { key, value });

/** Targets that apply on a day (default today). For many days, use getAll('targets') + targetsOn. */
export const getTargets = async (day = dayKey()) => targetsOn(await getAll('targets'), day);

/** Changes some targets from today on. Earlier days keep the targets they had. */
export async function setTargets(patch) {
  const today = dayKey();
  const current = targetsOn(await getAll('targets'), today);
  return put('targets', { ...current, ...patch, date: today });
}

// ---- Everything at once ----

/** Adds built-in exercises and templates this phone has not had yet, in one step with the note that it has them. */
async function addBuiltIns(seenVersion) {
  const [exercises, templates] = await Promise.all([getAll('exercises'), getAll('templates')]);
  const seed = seedRecords(seenVersion, { exercises, templates });
  if (!seed) return;
  const now = Date.now();
  const stores = Object.keys(seed);
  await run(stores, 'readwrite', (tx) => {
    for (const store of stores) {
      for (const record of seed[store]) tx.objectStore(store).put(cleanRecord(store, stampRecord(store, record, now, makeId)));
    }
  });
}

/** Call once at launch, before any screen reads data. */
export async function initialise() {
  const { installedAt, seedVersion } = await getSettings();
  await addBuiltIns(seedVersion);
  if (installedAt != null) return;
  const targets = await getAll('targets');
  if (!targets.length) await put('targets', { ...DEFAULT_TARGETS, date: dayKey() });
  await setSetting('installedAt', Date.now());
}

export async function readEverything() {
  const snapshot = {};
  await run(STORE_NAMES, 'readonly', (tx) => {
    for (const name of STORE_NAMES) {
      tx.objectStore(name).getAll().onsuccess = (event) => (snapshot[name] = event.target.result);
    }
  });
  return snapshot;
}

/** Replaces all data in one step (all or none). The snapshot must already be checked. */
export async function replaceEverything(snapshot) {
  await run(STORE_NAMES, 'readwrite', (tx) => {
    for (const name of STORE_NAMES) {
      const store = tx.objectStore(name);
      store.clear();
      for (const record of snapshot[name] ?? []) store.put(record);
    }
  });
  await initialise();
  announce(STORE_NAMES);
}

export const deleteEverything = () => replaceEverything({});
