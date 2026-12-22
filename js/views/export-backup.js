// Saves a backup file. Used by Settings and by the reminder on Today.

import * as db from '../db.js';
import { backupFileName, buildBackup } from '../backup.js';
import { refresh } from '../router.js';
import { h, toast, trySave } from '../ui.js';

/** Hands the file to the share sheet on a phone, or downloads it. False when cancelled. */
async function saveFile(name, text) {
  const file = new File([text], name, { type: 'application/json' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if (error.name === 'AbortError') return false;
      console.warn('Sharing failed, downloading instead', error);
    }
  }
  const url = URL.createObjectURL(file);
  const link = h('a', { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}

/** Call it straight from a tap, because phones open the share sheet only then. */
export const exportBackup = () => trySave(async () => {
  const now = Date.now();
  if (!(await saveFile(backupFileName(new Date(now)), buildBackup(await db.readEverything(), now)))) return;
  await db.setSetting('lastBackupAt', now);
  await refresh();
  toast('Backup exported');
});
