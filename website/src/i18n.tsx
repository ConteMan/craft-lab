import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type Locale = 'en' | 'zh-CN';

const en = {
  title: 'Craft Lab — Design context for the Agent era',
  description: 'A local-first design research and context workbench for people and AI agents.',
  nav: { home: 'Craft Lab home', main: 'Main navigation', workflow: 'Workflow', capabilities: 'Capabilities', quickstart: 'Quick Start', demo: 'Live Demo', language: 'Language', github: 'GitHub', changelog: 'Changelog' },
  changelog: {
    title: 'Changelog — Craft Lab',
    description: 'Release notes for the Craft Lab workbench, command line, and website.',
    release: 'GitHub Release',
    categories: { added: 'Added', changed: 'Changed', fixed: 'Fixed' },
  },
  theme: { system: 'Theme · System', light: 'Theme · Light', dark: 'Theme · Dark' },
  hero: {
    meta: 'Local-First · MIT · File-as-Protocol',
    heading: 'Design context for the Agent era.',
    subtitle: 'Teardown real interfaces, compare references on one infinite canvas, and leave structured pins that both humans and AI agents read directly.',
    cta: 'Try Live Demo',
    imageAlt: 'Craft Lab canvas showing two responsive artboards, a group, a note, callouts and a minimap',
  },
  workflow: {
    heading: 'Complement, don’t compete.',
    body: 'Craft Lab works alongside Figma, pen.dev and Origami Studio. As agents get faster at generating code and prototypes, the design work before prototyping and after shipping keeps compounding in value.',
    imageAlt: 'Craft Lab gallery with the Starter Showcase study',
    steps: [
      { phase: '01 · Before Prototype', title: 'Craft Lab', body: 'Study live interfaces, overlay references, and capture polymorphic pins, design decisions and tokens.' },
      { phase: '02 · Build & Prototype', title: 'Your Agents & Tools', body: 'Hand canvas.json, annotations.json and pnpm lab:context to Claude Code, Codex, Figma MCP, Pencil MCP or Origami.' },
      { phase: '03 · After Ship', title: 'Craft Lab', body: 'Re-import shipped projects to diagnose visual craft and extract reusable patterns for the next build.' },
    ],
  },
  capabilities: {
    heading: 'Research that travels with your work.',
    canvas: {
      heading: 'One infinite canvas, zero mode friction.',
      body: 'Place live artboards and reference images across multiple pages. Compare the same interface at different widths and retain readable canvas controls from 20% to 240% zoom.',
      details: ['Native reference overlays with visual difference blending', 'Automatic WebP optimization and SHA-256 deduplication'],
      imageAlt: 'Reference and Pins page comparing an analytics wireframe with a live artboard',
    },
    protocol: {
      heading: 'Polymorphic annotations. A file-first Agent protocol.',
      body: 'Pin decisions to live DOM elements, exact image positions (xPct, yPct), or free canvas coordinates. Everything persists in plain JSON and can be queried through the CLI.',
      label: 'Starter Showcase file preview',
    },
    highlights: [
      { title: 'Dual-Repo & Asset Governance', body: 'Keep public tooling and private studies separate. Audit with pnpm lab:audit and route images through R2 or a CDN using VITE_ASSET_BASE_URL.' },
      { title: 'Portable Canvas Snapshots', body: 'Use Save As and Open to export or recover a canvas .json document. Ship a static /demo/ export from a bundled study.' },
      { title: 'Shared Design System', body: 'Open the live tokens.json drawer, copy CSS tokens and carry design principles into any project without lock-in.' },
    ],
  },
  quickstart: {
    heading: '3-minute Quick Start.',
    requirements: 'Node.js 22+ and pnpm',
    local: 'Run from source',
    agents: 'Connect your AI Agents',
    localBody: 'Import the Starter Showcase and open the workbench at localhost:4330.',
    agentsBody: 'Run these from the repository root to read a study, list pending pins, and audit assets.',
    portableBefore: 'Use the portable CLI as', portableBetween: 'after installation or', portableAfter: ' from the source checkout. Pass --dir to choose a studies directory.',
    copy: 'Copy', copied: 'Copied', copyFailed: 'Select the commands to copy',
    callout: 'Want to explore first without installing?',
    openDemo: 'Open Live Demo',
  },
  license: 'MIT License',
};

const zh: typeof en = {
  title: 'Craft Lab — Agent 时代的设计研究与上下文工作台',
  description: '本地优先的设计研究与上下文工作台，让人与 AI Agent 共用设计事实源。',
  nav: { home: 'Craft Lab 首页', main: '主导航', workflow: '工作流', capabilities: '核心能力', quickstart: '快速开始', demo: '在线演示', language: '语言', github: 'GitHub', changelog: '更新日志' },
  changelog: {
    title: '更新日志 — Craft Lab',
    description: '查看 Craft Lab 工作台、命令行和官网的各版本更新。',
    release: 'GitHub 发布页',
    categories: { added: '新增', changed: '变更', fixed: '修复' },
  },
  theme: { system: '主题 · 跟随系统', light: '主题 · 浅色', dark: '主题 · 深色' },
  hero: {
    meta: '本地优先 · MIT · 文件即协议',
    heading: 'Agent 时代的设计研究与上下文工作台',
    subtitle: '在一张无限画布上拆解真实界面、对照参考图并留下多态批注，让人与 AI Agent 共用同一套纯文本设计事实源。',
    cta: '在线试玩',
    imageAlt: 'Craft Lab 画布展示响应式画板、分组、便签、标注和小地图',
  },
  workflow: {
    heading: '与设计工具互补。',
    body: 'Craft Lab 与 Figma、pen.dev 和 Origami Studio 协同工作。随着 Agent 生成代码与原型的速度不断提升，原型前的设计研究和交付后的视觉诊断愈发重要。',
    imageAlt: 'Craft Lab 项目画廊与内置示例案例',
    steps: [
      { phase: '01 · 原型之前', title: 'Craft Lab', body: '拆解真实界面、叠加参考图，沉淀多态批注、设计决策与设计 Token。' },
      { phase: '02 · 构建与原型', title: '你的 Agent 与设计工具', body: '通过 canvas.json、annotations.json 和 pnpm lab:context，将上下文交给 Claude Code、Codex、Figma MCP、Pencil MCP 或 Origami。' },
      { phase: '03 · 交付之后', title: 'Craft Lab', body: '重新导入上线项目，诊断视觉品质并提炼可复用的模式，为下一次迭代积累设计经验。' },
    ],
  },
  capabilities: {
    heading: '让设计研究贯穿整个工作流。',
    canvas: {
      heading: '一张无限画布，自由切换工作方式。',
      body: '在多页画布上混排活界面与参考图，对比不同屏宽下的布局。20%–240% 缩放范围内，画布控件始终清晰可读。',
      details: ['原生参考图叠加与差值混合', '自动 WebP 压缩与 SHA-256 内容去重'],
      imageAlt: '参考图与批注页面，并排对比分析页面线框图和活界面',
    },
    protocol: {
      heading: '多态批注与文件优先的 Agent 协议。',
      body: '在真实 DOM 元素、参考图精确位置 (xPct, yPct) 或画布自由坐标上留下批注。所有信息以纯 JSON 存储，Agent 可通过 CLI 直接查询。',
      label: 'Starter Showcase 文件预览',
    },
    highlights: [
      { title: '双仓架构与素材治理', body: '独立管理公开工作台及私有研究库。通过 pnpm lab:audit 审计素材，并可使用 VITE_ASSET_BASE_URL 对接 R2 或 CDN。' },
      { title: '可移植的画布快照', body: '通过「另存」与「打开」导出、恢复画布 .json 文档，也可将内置案例打包为静态 /demo/。' },
      { title: '共享设计系统', body: '打开 tokens.json 设计系统抽屉，复制 CSS Token，将设计原则带到任意项目。' },
    ],
  },
  quickstart: {
    heading: '3 分钟快速开始。',
    requirements: 'Node.js 22+ 与 pnpm',
    local: '从源码运行',
    agents: '连接你的 AI Agent',
    localBody: '导入内置示例后，在 localhost:4330 打开工作台。',
    agentsBody: '在仓库根目录运行这些命令，读取案例、查询待处理批注和审计素材。',
    portableBefore: '安装后使用', portableBetween: '，也可在源码目录运行', portableAfter: '。加 --dir 可指定研究目录。',
    copy: '复制', copied: '已复制', copyFailed: '请选中命令手动复制',
    callout: '想先体验，再决定是否安装？',
    openDemo: '打开在线演示',
  },
  license: 'MIT 许可证',
};

const storageKey = 'craft-lab-site-locale';
const dictionaries = { en, 'zh-CN': zh };
const SiteLocaleContext = createContext<{ locale: Locale; setLocale: (value: Locale) => void; text: typeof en; demoUrl: string } | null>(null);

function initialLocale(): Locale {
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored === 'en' || stored === 'zh-CN') return stored;
  } catch {}
  return navigator.language.toLowerCase().startsWith('zh') ? 'zh-CN' : 'en';
}

export function SiteLocaleProvider({ children, isChangelog }: { children: ReactNode; isChangelog: boolean }) {
  const [locale, setLocaleState] = useState(initialLocale);
  const text = dictionaries[locale];
  const metadata = isChangelog ? text.changelog : text;
  const demoUrl = locale === 'zh-CN' ? '/demo/#/study/starter-showcase-zh' : '/demo/#/study/starter-showcase';

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = metadata.title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', metadata.description);
  }, [locale, metadata]);

  function setLocale(value: Locale) {
    setLocaleState(value);
    try {
      localStorage.setItem(storageKey, value);
    } catch {}
  }

  return <SiteLocaleContext.Provider value={{ locale, setLocale, text, demoUrl }}>{children}</SiteLocaleContext.Provider>;
}

export function useSiteLocale() {
  const context = useContext(SiteLocaleContext);
  if (!context) throw new Error('SiteLocaleProvider is required');
  return context;
}
