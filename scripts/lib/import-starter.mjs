import { cpSync, lstatSync, mkdirSync, mkdtempSync, realpathSync, renameSync, rmSync } from 'node:fs';
import path from 'node:path';
import { CRAFT_LAB_ROOT } from './studies-dir.mjs';

export const starterSlug = 'starter-showcase';
const source = path.join(CRAFT_LAB_ROOT, 'examples', starterSlug);

export function importStarter(studiesDir, { force = false } = {}) {
  const destination = path.join(studiesDir, starterSlug);
  const exists = lstatSync(destination, { throwIfNoEntry: false });
  if (exists && !force) return false;
  if (exists?.isDirectory() && realpathSync(destination) === realpathSync(source)) {
    throw new Error('Choose a studies directory outside the bundled examples.');
  }

  mkdirSync(studiesDir, { recursive: true });
  const staging = mkdtempSync(path.join(studiesDir, '.craft-lab-starter-'));
  const incoming = path.join(staging, 'incoming');
  const backup = path.join(staging, 'previous');
  let preserveBackup = false;
  try {
    cpSync(source, incoming, { recursive: true, filter: (file) => file !== path.join(source, 'pattern-memberships.json') });
    const current = lstatSync(destination, { throwIfNoEntry: false });
    if (current && !force) return false;
    if (current) renameSync(destination, backup);
    try {
      renameSync(incoming, destination);
    } catch (error) {
      if (current) {
        preserveBackup = true;
        renameSync(backup, destination);
        preserveBackup = false;
      } else if (!force && lstatSync(destination, { throwIfNoEntry: false })) {
        return false;
      }
      throw error;
    }
    return true;
  } finally {
    if (!preserveBackup) rmSync(staging, { recursive: true, force: true });
  }
}
