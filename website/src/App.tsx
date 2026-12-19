import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { ArrowDownRight, ArrowRight, Check, Copy, Github, Languages, Monitor, Moon, Sun } from 'lucide-react';
import { BrandLogo } from '../../src/components/BrandLogo';
import { CanvasPopover, menuItemClass } from '../../src/components/CanvasPopover';
import { CanvasTooltip } from '../../src/components/CanvasTooltip';
import { useShellTheme } from '../../src/lib/theme';
import canvasDocument from '../../examples/starter-showcase/canvas.json';
import annotations from '../../examples/starter-showcase/annotations.json';
import { ChangelogPage } from './ChangelogPage';
import { useSiteLocale, type Locale } from './i18n';

const githubUrl = 'https://github.com/ConteMan/craft-lab';
const container = 'max-w-6xl mx-auto px-4 sm:px-6';
const localeOptions: { value: Locale; label: string }[] = [
  { value: 'zh-CN', label: '简体中文' },
  { value: 'en', label: 'English' },
];
const localCommands = [
  'git clone https://github.com/ConteMan/craft-lab.git',
  'cd craft-lab',
  'pnpm install --frozen-lockfile',
  'pnpm lab:demo',
  'pnpm dev',
];
const agentCommands = [
  'pnpm lab:context <slug> --json',
  'pnpm lab:inbox --json',
  'pnpm lab:audit',
];
const protocolFiles = [
  { name: 'canvas.json', json: true, content: JSON.stringify(canvasDocument, null, 2) },
  { name: 'annotations.json', json: true, content: JSON.stringify(annotations, null, 2) },
  { name: 'pnpm lab:inbox', json: false, content: `Pending annotations (3):\n\n- [starter-showcase] (adopt) #starter-dom-timer @ view=today\n  target: Focus timer\n  note: ${annotations[0].note}\n- [starter-showcase] (question) #starter-image-peak @ image=Analytics · Wireframe (page=reference-pins, 50%, 67%)\n  note: ${annotations[1].note}\n- [starter-showcase] (pattern) #starter-canvas-gap @ canvas (page=reference-pins, x=789, y=290)\n  note: ${annotations[2].note}` },
];

function LocaleToggle() {
  const { locale, setLocale, text } = useSiteLocale();
  const label = `${text.nav.language} · ${localeOptions.find((option) => option.value === locale)?.label}`;
  return (
    <CanvasPopover align="right" panelClassName="w-36" tooltip={{ label }} trigger={
      <button type="button" className="icon-control" aria-label={label}>
        <Languages size={16} strokeWidth={1.75} aria-hidden="true" />
      </button>
    }>
      {(close) => localeOptions.map((option) => (
        <button key={option.value} type="button" data-menu-item aria-pressed={locale === option.value} className={menuItemClass}
          onClick={() => { setLocale(option.value); close(); }}>
          <span lang={option.value}>{option.label}</span>
          {locale === option.value && <Check size={14} aria-hidden="true" />}
        </button>
      ))}
    </CanvasPopover>
  );
}

function ThemeToggle() {
  const { text } = useSiteLocale();
  const { mode, cycleTheme } = useShellTheme();
  const Icon = { system: Monitor, light: Sun, dark: Moon }[mode];
  const label = text.theme[mode];
  return <CanvasTooltip label={label}>
    <button type="button" className="icon-control" aria-label={label} onClick={cycleTheme}>
      <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
    </button>
  </CanvasTooltip>;
}

function Header({ isChangelog }: { isChangelog: boolean }) {
  const { text, demoUrl } = useSiteLocale();
  return (
    <header className="site-header sticky top-0 z-30">
      <div className={`${container} header-inner h-14`}>
        <a href={isChangelog ? '/' : '#top'} className="brand" aria-label={text.nav.home}>
          <BrandLogo size={22} className="shrink-0" />
          <span>Craft Lab</span><span className="version">v{__CRAFT_LAB_VERSION__}</span>
        </a>
        <nav className="header-nav flex" aria-label={text.nav.main}>
          <a className="hidden md:inline" href="/#workflow">{text.nav.workflow}</a>
          <a className="hidden md:inline" href="/#capabilities">{text.nav.capabilities}</a>
          <a className="hidden md:inline" href="/#quickstart">{text.nav.quickstart}</a>
          <a href="/changelog" aria-current={isChangelog ? 'page' : undefined}>{text.nav.changelog}</a>
        </nav>
        <div className="header-actions">
          <a className="header-demo hidden sm:inline" href={demoUrl}>{text.nav.demo}</a>
          <ThemeToggle />
          <LocaleToggle />
          <CanvasTooltip label={text.nav.github}>
            <a className="icon-control" href={githubUrl} aria-label={text.nav.github}>
              <Github size={17} strokeWidth={1.75} aria-hidden="true" />
            </a>
          </CanvasTooltip>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  const { text, demoUrl } = useSiteLocale();
  return (
    <section className={`${container} hero`}>
      <div className="hero-intro">
        <p className="meta-pill"><span className="status-dot" />{text.hero.meta}</p>
        <h1>{text.hero.heading}</h1>
        <p className="hero-subtitle">{text.hero.subtitle}</p>
        <div className="hero-actions">
          <a href={demoUrl} className="button button-primary">{text.hero.cta}<ArrowRight size={16} aria-hidden="true" /></a>
          <a href="#quickstart" className="button button-secondary">{text.nav.quickstart}</a>
        </div>
      </div>
      <div className="hero-backdrop">
        <div className="browser-frame screenshot-frame">
          <div className="browser-bar" aria-hidden="true">
            <div className="browser-dots"><i /><i /><i /></div>
            <span>craftlab.conteman.com/demo/</span>
            <span />
          </div>
          <div className="screenshot-crop">
            <img className="hero-shot" src="/media/hero-canvas.webp" alt={text.hero.imageAlt} width={1920} height={1143} fetchPriority="high" />
          </div>
        </div>
      </div>
    </section>
  );
}

function Workflow() {
  const { text } = useSiteLocale();
  return (
    <section id="workflow" className={`${container} section-block`}>
      <div className="workflow-intro">
        <div className="section-intro">
          <p className="eyebrow">{text.nav.workflow}</p>
          <h2>{text.workflow.heading}</h2>
          <p>{text.workflow.body}</p>
        </div>
        <div className="screenshot-frame gallery-frame">
          <img src="/media/gallery-overview.webp" alt={text.workflow.imageAlt} width={1920} height={1200} loading="lazy" />
        </div>
      </div>
      <ol className="workflow-strip">
        {text.workflow.steps.map((step, index) => (
          <li key={step.phase}>
            <div className="phase"><span>{step.phase}</span>{index < 2 && <ArrowRight size={16} aria-hidden="true" className="phase-arrow" />}</div>
            <h3>{step.title}</h3>
            <p>{step.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function HighlightedJson({ content }: { content: string }) {
  const tokens = content.split(/("(?:\\.|[^"\\])*"(?:\s*:)?|\b(?:true|false|null)\b|\b-?\d+(?:\.\d+)?\b)/g);
  return tokens.map((token, index) => {
    const tone = token.startsWith('"') ? (token.endsWith(':') ? 'code-key' : 'code-string') : /^(?:true|false|null|-?\d+(?:\.\d+)?)$/.test(token) ? 'code-value' : undefined;
    return <span key={index} className={tone}>{token}</span>;
  });
}

function ProtocolPreview() {
  const { text } = useSiteLocale();
  const [active, setActive] = useState(0);
  const id = useId();
  const tabs = useRef<HTMLDivElement>(null);
  const file = protocolFiles[active];

  function onTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = protocolFiles.length - 1;
    const next = event.key === 'ArrowRight' ? (index + 1) % protocolFiles.length
      : event.key === 'ArrowLeft' ? (index + last) % protocolFiles.length
      : event.key === 'Home' ? 0 : event.key === 'End' ? last : undefined;
    if (next === undefined) return;
    event.preventDefault();
    setActive(next);
    tabs.current?.querySelectorAll('button')[next]?.focus();
  }

  return (
    <div className="protocol-card">
      <div className="file-path"><span>studies</span><span>/</span><span>starter-showcase</span><span>/</span></div>
      <div className="file-tabs" role="tablist" ref={tabs} aria-label={text.capabilities.protocol.label}>
        {protocolFiles.map((item, index) => (
          <button type="button" role="tab" key={item.name} id={`${id}-tab-${index}`} aria-controls={`${id}-panel`}
            aria-selected={index === active} tabIndex={index === active ? 0 : -1}
            onKeyDown={(event) => onTabKey(event, index)} onClick={() => setActive(index)}>{item.name}</button>
        ))}
      </div>
      <pre key={active} id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${active}`} tabIndex={0} className="file-code"><code>
        {file.json ? <HighlightedJson content={file.content} /> : <><span className="code-key">$ pnpm lab:inbox</span>{'\n\n'}{file.content}</>}
      </code></pre>
    </div>
  );
}

function Capabilities() {
  const { text } = useSiteLocale();
  const { canvas, protocol, highlights } = text.capabilities;
  return (
    <section id="capabilities" className={`${container} section-block`}>
      <div className="section-intro capability-intro">
        <p className="eyebrow">{text.nav.capabilities}</p>
        <h2>{text.capabilities.heading}</h2>
      </div>
      <div className="feature-row feature-visual-first">
        <div className="screenshot-frame feature-shot">
          <img src="/media/pins-reference.webp" alt={canvas.imageAlt} width={1920} height={1200} loading="lazy" />
        </div>
        <div className="feature-copy">
          <h3>{canvas.heading}</h3>
          <p>{canvas.body}</p>
          <ul className="feature-details">
            {canvas.details.map((detail) => <li key={detail}><Check size={16} aria-hidden="true" />{detail}</li>)}
          </ul>
        </div>
      </div>
      <div className="feature-row feature-text-first">
        <div className="feature-copy"><h3>{protocol.heading}</h3><p>{protocol.body}</p></div>
        <ProtocolPreview />
      </div>
      <div className="highlights">
        {highlights.map((item) => <article key={item.title}><h3>{item.title}</h3><p>{item.body}</p></article>)}
      </div>
    </section>
  );
}

function CommandCard({ heading, body, commands }: { heading: string; body: string; commands: string[] }) {
  const { text } = useSiteLocale();
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const codeRef = useRef<HTMLPreElement>(null);

  async function copyCommands() {
    try {
      await navigator.clipboard.writeText(commands.join('\n'));
      setCopyStatus('copied');
    } catch {
      if (codeRef.current) {
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(codeRef.current);
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      setCopyStatus('failed');
    }
  }

  const copied = copyStatus === 'copied';
  return <article className="command-card">
    <h3>{heading}</h3>
    <p>{body}</p>
    <div className="command-code">
      <div className="command-bar">
        <span>Terminal</span>
        <button type="button" className="copy-button" onClick={copyCommands}>
          {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
          {copied ? text.quickstart.copied : text.quickstart.copy}
        </button>
      </div>
      <pre ref={codeRef}><code>{commands.join('\n')}</code></pre>
    </div>
    <span role="status" className={copyStatus === 'failed' ? 'copy-error' : 'sr-only'}>{copied ? text.quickstart.copied : copyStatus === 'failed' ? text.quickstart.copyFailed : ''}</span>
  </article>;
}

function QuickStart() {
  const { text, demoUrl } = useSiteLocale();
  return <section id="quickstart" className={`${container} section-block quickstart`}>
    <div className="quickstart-intro section-intro">
      <div><p className="eyebrow">{text.nav.quickstart}</p><h2>{text.quickstart.heading}</h2></div>
      <span className="requirements">{text.quickstart.requirements}</span>
    </div>
    <div className="quickstart-grid">
      <CommandCard heading={text.quickstart.local} body={text.quickstart.localBody} commands={localCommands} />
      <CommandCard heading={text.quickstart.agents} body={text.quickstart.agentsBody} commands={agentCommands} />
    </div>
    <p className="portable-cli">{text.quickstart.portableBefore} <code>craft-lab</code> {text.quickstart.portableBetween} <code>node bin/craft-lab.mjs</code>{text.quickstart.portableAfter}</p>
    <div className="quickstart-callout">
      <span>{text.quickstart.callout}</span>
      <a href={demoUrl}>{text.quickstart.openDemo}<ArrowRight size={16} aria-hidden="true" /></a>
    </div>
  </section>;
}

function Footer({ isChangelog }: { isChangelog: boolean }) {
  const { text, demoUrl } = useSiteLocale();
  return <footer className="site-footer">
    <div className={`${container} footer-inner`}>
      <a href={isChangelog ? '/' : '#top'} className="footer-brand"><BrandLogo size={20} /><span>Craft Lab</span></a>
      <nav className="footer-links" aria-label="Craft Lab">
        <a href={`${githubUrl}/blob/main/LICENSE`}>{text.license}</a>
        <a href={githubUrl}>GitHub</a>
        <a href={demoUrl}>{text.nav.demo}</a>
        <a href="/changelog" aria-current={isChangelog ? 'page' : undefined}>{text.nav.changelog}</a>
      </nav>
      <a href="https://craftlab.conteman.com" className="footer-domain">craftlab.conteman.com <ArrowDownRight size={13} aria-hidden="true" /></a>
    </div>
  </footer>;
}

export default function App({ isChangelog }: { isChangelog: boolean }) {
  return <div id="top" className="site">
    <Header isChangelog={isChangelog} />
    {isChangelog ? <ChangelogPage githubUrl={githubUrl} /> : <main><Hero /><Workflow /><Capabilities /><QuickStart /></main>}
    <Footer isChangelog={isChangelog} />
  </div>;
}
