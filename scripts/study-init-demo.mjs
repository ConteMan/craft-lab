import path from 'node:path';
import { importStarter, starterSlug } from './lib/import-starter.mjs';
import { resolveStudiesDir } from './lib/studies-dir.mjs';

const args = process.argv.slice(2);
if (args.includes('--help') || args.some((arg) => arg !== '--force')) {
  console.log('Usage: pnpm study:init-demo [--force]');
  process.exit(args.includes('--help') ? 0 : 1);
}

try {
  const studiesDir = resolveStudiesDir();
  const created = importStarter(studiesDir, { force: args.includes('--force') });
  const destination = path.join(studiesDir, starterSlug);
  console.log(created ? `Starter Showcase ready at ${destination}` : `Starter Showcase already exists at ${destination}`);
} catch (error) {
  console.error(`Could not import Starter Showcase: ${error.message}`);
  process.exitCode = 1;
}
