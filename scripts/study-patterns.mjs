import { buildResearchIndex, researchId } from './lib/research.mjs';
import { resolveStudiesDir } from './lib/studies-dir.mjs';

const args = process.argv.slice(2);
const ids = args.filter((arg) => !arg.startsWith('-'));
if (ids.length > 1 || (ids[0] && !researchId.test(ids[0])) || args.some((arg) => arg.startsWith('-') && arg !== '--json')) {
  console.error('Usage: craft-lab patterns [id] [--json]');
  process.exit(1);
}

const { schemaVersion, patterns, diagnostics } = await buildResearchIndex(resolveStudiesDir(), { verify: true });
const pattern = ids[0] && patterns.find((entry) => entry.id === ids[0]);
if (ids[0] && !pattern) {
  console.error(`Unknown pattern: ${ids[0]}`);
  process.exit(1);
}

const summaries = patterns.map(({ id, title, productCount, href, members }) => ({ id, title, productCount, href,
  unverified: members.flatMap(({ slug, comparisons }) => Object.entries(comparisons).filter(([, item]) => item.status === 'unverified')
    .map(([dimension, item]) => ({ slug, dimension, reason: item.summary }))),
}));
const label = (value) => typeof value === 'string' ? value : value.en ?? value['zh-CN'];
if (args.includes('--json')) {
  console.log(JSON.stringify({ schemaVersion, ...(pattern ? { pattern } : { patterns: summaries }), diagnostics }, null, 2));
} else if (!pattern) {
  if (!summaries.length) console.log('No patterns found.');
  for (const entry of summaries) console.log(`${entry.id} · ${label(entry.title)} · ${entry.productCount} products · ${entry.unverified.length} unverified observations`);
} else {
  console.log(`${label(pattern.title)} (${pattern.productCount} products)\n${label(pattern.question)}\n${label(pattern.conditions)}`);
  for (const dimension of pattern.dimensions) {
    console.log(`\n${label(dimension.label)}`);
    for (const member of pattern.members) {
      const observation = member.comparisons[dimension.id];
      console.log(`- ${member.slug} · ${observation?.status ?? 'unverified'} · ${observation?.summary ?? 'No observation recorded'}`);
      if (observation?.section) console.log(`  ${observation.section.path}#${observation.section.id} ${observation.section.href}`);
      for (const snapshot of observation?.snapshots ?? []) console.log(`  ${snapshot.path} ${snapshot.href}`);
      if (observation?.canvas) console.log(`  ${observation.canvas.href}`);
    }
  }
  for (const finding of pattern.findings) {
    console.log(`\n${label(finding.text)}`);
    for (const source of finding.sources) for (const { slug, observation } of source.references) console.log(`- ${slug} · ${observation.section.path}#${observation.section.id}`);
  }
}
if (!args.includes('--json')) for (const diagnostic of diagnostics) console.error(`${diagnostic.path}: ${diagnostic.message}`);
