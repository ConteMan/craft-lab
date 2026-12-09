#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { resolveStudiesDir } from './lib/studies-dir.mjs';

const STUDIES_DIR = resolveStudiesDir();

const args = process.argv.slice(2);
const positional = [];
const flags = {};

for (const arg of args) {
  if (arg.startsWith('--')) {
    const [k, ...v] = arg.slice(2).split('=');
    flags[k] = v.length ? v.join('=') : 'true';
  } else {
    positional.push(arg);
  }
}

const slug = positional[0]?.trim().toLowerCase();
const title = positional[1]?.trim() || slug;
const kind = flags.kind === 'upgrade' || flags.upgrade ? 'upgrade' : 'study';
const sourceRepo = flags.repo || undefined;
const liveUrl = flags['live-url'] || undefined;
const references = flags.ref ? flags.ref.split(',').map((s) => s.trim()).filter(Boolean) : undefined;

if (!slug || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
  console.error(
    'Usage: pnpm study:new <slug> ["Title"] [--kind=study|upgrade] [--repo=../ceave] [--live-url=http://127.0.0.1:5173] [--ref=rex]'
  );
  process.exit(1);
}

const studyDir = path.join(STUDIES_DIR, slug);
try {
  await fs.access(studyDir);
  console.error(`Study already exists: studies/${slug}`);
  process.exit(1);
} catch {
  // OK
}

await fs.mkdir(path.join(studyDir, 'shots'), { recursive: true });
await fs.mkdir(path.join(studyDir, 'design'), { recursive: true });
await fs.mkdir(path.join(studyDir, 'specimen'), { recursive: true });

const today = new Date().toISOString().slice(0, 10);

const manifest = {
  slug,
  kind,
  title,
  subtitle: kind === 'upgrade' ? '自有项目视觉诊断与版本迭代' : '桌面端交互与视觉拆解',
  category: kind === 'upgrade' ? '自有项目' : '工具',
  platform: 'macOS',
  status: kind === 'upgrade' ? '现状诊断' : '拆解中',
  version: kind === 'upgrade' ? 'v0.1' : undefined,
  sourceRepo,
  liveUrl,
  references,
  iterations:
    kind === 'upgrade'
      ? [{ version: 'v0.1', date: today, summary: '导入现状，开始视觉与交互诊断' }]
      : undefined,
  tags: kind === 'upgrade' ? ['upgrade', 'audit'] : ['desktop', 'shell'],
  updatedAt: today,
  defaultWidth: 1120,
  defaultTheme: 'light',
  designFile: `${slug}/design`,
  views: liveUrl
    ? [
        { id: 'live', label: '实时预览 (Live)', liveUrl },
        { id: 'v2-draft', label: 'v2 改版草案' },
      ]
    : [{ id: 'main', label: kind === 'upgrade' ? 'v1 现状' : '主界面' }],
  tokens: [
    {
      key: 'sidebarWidth',
      label: '侧边栏宽度',
      min: 180,
      max: 280,
      step: 4,
      defaultValue: 220,
      unit: 'px',
    },
    {
      key: 'borderOpacity',
      label: '分割线透明度',
      min: 0.04,
      max: 0.24,
      step: 0.02,
      defaultValue: 0.08,
      unit: '',
    },
  ],
};

const callouts = [
  {
    id: `${slug}-shell`,
    layer: 'shell',
    layerLabel: '窗口外壳',
    views: [manifest.views[0].id],
    selector: "[data-callout='shell-sidebar']",
    title: '侧边栏骨架',
    note: '记录宽度、表面明度差与描边策略。',
    placement: 'right',
    accent: '#E11D48',
  },
];

const compName =
  slug
    .split('-')
    .map((s) => s[0].toUpperCase() + s.slice(1))
    .join('') + 'Specimen';

const specimenTsx = `import type { SpecimenProps } from '@craft-lab/types';

export default function ${compName}({ theme, tokens }: SpecimenProps) {
  const sidebarWidth = Number(tokens.sidebarWidth ?? 220);
  const borderOpacity = Number(tokens.borderOpacity ?? 0.08);
  const isDark = theme === 'dark';
  const borderColor = isDark
    ? \`rgba(255,255,255,\${borderOpacity})\`
    : \`rgba(15,23,42,\${borderOpacity})\`;

  return (
    <div
      className="flex h-[640px] w-full overflow-hidden text-[13px] select-none"
      style={{
        background: isDark ? '#111214' : '#FAFAFA',
        color: isDark ? '#E5E7EB' : '#18181B',
      }}
    >
      <aside
        data-callout="shell-sidebar"
        className="flex shrink-0 flex-col p-3"
        style={{
          width: sidebarWidth,
          background: isDark ? '#16171A' : '#F4F4F5',
          borderRight: \`1px solid \${borderColor}\`,
        }}
      >
        <div className="mb-3 flex items-center gap-1.5 px-1">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80" />
        </div>
        <div className="px-2 py-1 text-xs font-medium opacity-60">${title}</div>
      </aside>
      <main className="flex flex-1 items-center justify-center p-6 opacity-70">
        在 studies/${slug}/specimen/index.tsx 中编写可交互复刻或改版草案
      </main>
    </div>
  );
}
`;

await fs.writeFile(path.join(studyDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
await fs.writeFile(path.join(studyDir, 'callouts.json'), JSON.stringify(callouts, null, 2) + '\n');
await fs.writeFile(path.join(studyDir, 'annotations.json'), '[]\n');
await fs.writeFile(path.join(studyDir, 'specimen', 'index.tsx'), specimenTsx);

console.log(\`Created \${kind} study at \${studyDir}\`);
