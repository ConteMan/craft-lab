import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const CRAFT_LAB_ROOT = path.resolve(__dirname, '..', '..');

/**
 * Resolve the active Craft Lab studies directory in priority order:
 * 1. `CRAFT_LAB_STUDIES_DIR` env var
 * 2. Sibling repository `../craft-lab-studies`
 * 3. Local fallback `./studies`
 */
export function resolveStudiesDir() {
  if (process.env.CRAFT_LAB_STUDIES_DIR) {
    return path.resolve(CRAFT_LAB_ROOT, process.env.CRAFT_LAB_STUDIES_DIR);
  }
  const sibling = path.resolve(CRAFT_LAB_ROOT, '..', 'craft-lab-studies');
  if (fs.existsSync(sibling)) {
    return sibling;
  }
  return path.join(CRAFT_LAB_ROOT, 'studies');
}
