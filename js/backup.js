// Backup files: building, reading and the reminder rule. No browser APIs here.

import { FORMAT_VERSION, cleanSnapshot, migrateSnapshot } from './schema.js';
import { dayKey } from './dates.js';

const APP = 'rep-and-plate';
const REMIND_AFTER_MS = 14 * 86400000;

export function buildBackup(snapshot, now = Date.now()) {
  return JSON.stringify({ app: APP, formatVersion: FORMAT_VERSION, exportedAt: now, data: snapshot }, null, 1);
}

export function backupFileName(now = new Date()) {
  return `rep-and-plate-${dayKey(now)}.json`;
}

/**
 * Reads a backup file's text. Returns { snapshot, exportedAt }, or throws an Error
 * whose message can be shown as it is. Nothing is saved here.
 */
export function readBackup(fileText) {
  let file;
  try {
    file = JSON.parse(fileText);
  } catch {
    throw new Error('This file is not a Rep & Plate backup.');
  }
  if (file?.app !== APP || !Number.isInteger(file.formatVersion) || file.formatVersion < 1 ||
      file.data === null || typeof file.data !== 'object' || !Number.isFinite(file.exportedAt)) {
    throw new Error('This file is not a Rep & Plate backup.');
  }
  if (file.formatVersion > FORMAT_VERSION) {
    throw new Error('This backup is from a newer version of the app. Update the app, then try again.');
  }
  let snapshot;
  try {
    snapshot = cleanSnapshot(migrateSnapshot(file.data, file.formatVersion));
  } catch (error) {
    throw new Error(`This backup is damaged, so nothing was changed. ${error.message}.`);
  }
  // The restored data is, by definition, backed up as of when the file was made.
  snapshot.settings = snapshot.settings.filter((record) => record.key !== 'lastBackupAt');
  snapshot.settings.push({ key: 'lastBackupAt', value: file.exportedAt });
  return { snapshot, exportedAt: file.exportedAt };
}

/** True when the last backup (or, with none yet, the first use) is over 2 weeks ago. */
export function backupIsDue({ lastBackupAt, installedAt }, now = Date.now()) {
  const since = lastBackupAt ?? installedAt;
  return since != null && now - since > REMIND_AFTER_MS;
}
