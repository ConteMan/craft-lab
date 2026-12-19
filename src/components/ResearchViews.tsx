import type { ReactNode } from 'react';
import { ArrowLeft, ArrowUpRight, Globe2 } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { evidenceUrl, localized } from '../lib/research-routes';
import type { PatternMember, ResearchDiagnostic, ResearchPattern } from '../lib/research-types';
import { CanvasTooltip } from './CanvasTooltip';
import './research.css';

export function ResearchHeader({ backHref, backLabel, children, onLanguage }: { backHref: string; backLabel: string; children?: ReactNode; onLanguage?: () => void }) {
  const { locale, toggleLocale } = useI18n();
  const language = locale === 'en' ? '切换到中文' : 'Switch to English';
  return <header className="research-bar">
    <div className="research-bar-inner">
      <a className="research-back" href={backHref}><ArrowLeft size={15} aria-hidden="true" />{backLabel}</a>
      <div className="research-bar-actions">{children}
        <CanvasTooltip label={language}><button type="button" aria-label={language} onClick={() => { toggleLocale(); onLanguage?.(); }} className="research-control research-icon">
          <Globe2 size={16} aria-hidden="true" />
        </button></CanvasTooltip>
      </div>
    </div>
  </header>;
}

export function ResearchDiagnostics({ diagnostics }: { diagnostics: ResearchDiagnostic[] }) {
  const { locale } = useI18n();
  if (!diagnostics.length) return null;
  return <details className="research-diagnostics">
    <summary>{locale === 'en' ? 'Source diagnostics' : '来源文件诊断'} ({diagnostics.length})</summary>
    <ul>{diagnostics.map(({ path, message }, index) => <li key={`${path}:${index}`}><code>{path}</code> · {message}</li>)}</ul>
  </details>;
}

const patternCopy = {
  en: { gallery: 'Gallery', patterns: 'Patterns', empty: 'No patterns in this research library.', missing: 'Pattern unavailable', synth: 'Findings',
    source: 'Read the observation', canvas: 'Locate on canvas', observed: 'Observed', unverified: 'Unverified', notApplicable: 'Not applicable',
    noReading: 'No observation recorded for this dimension.', waiting: 'Awaiting a second independent product', products: 'products' },
  'zh-CN': { gallery: '画廊', patterns: '模式库', empty: '当前研究库还没有模式。', missing: '找不到此模式', synth: '综合判断',
    source: '阅读观察', canvas: '定位到画布', observed: '已观察', unverified: '待核查', notApplicable: '不适用',
    noReading: '此维度暂无观察记录。', waiting: '待补第二个独立产品', products: '个产品' },
};

export function PatternsView({ id, patterns, diagnostics }: { id?: string; patterns: ResearchPattern[]; diagnostics: ResearchDiagnostic[] }) {
  const { locale } = useI18n();
  const copy = patternCopy[locale];
  const mode = id && patterns.find((entry) => entry.id === id);
  const preferred = new Map<string, PatternMember>();
  if (mode) {
    for (const member of mode.members) {
      if (!preferred.has(member.productId) || member.locale === locale) preferred.set(member.productId, member);
    }
  }
  const products = [...preferred.values()];
  return <div className="research-shell">
    <ResearchHeader backHref={id ? '#/patterns' : '#/'} backLabel={id ? copy.patterns : copy.gallery} />
    <main className="research-page research-patterns">
      {!mode ? <>
        <h1>{id ? copy.missing : copy.patterns}</h1>
        {!id && (!patterns.length ? <p>{copy.empty}</p> : <ul className="research-pattern-list">
          {patterns.map((pattern) => <li key={pattern.id}>
            <a href={pattern.href}><h2>{localized(pattern.title, locale)}</h2><ArrowUpRight size={18} aria-hidden="true" /></a>
            <p>{localized(pattern.question, locale)}</p>
            <span className="research-muted">{pattern.productCount < 2 ? copy.waiting : `${pattern.productCount} ${copy.products}`}</span>
          </li>)}
        </ul>)}
      </> : <>
        <div className="research-pattern-intro">
          <h1>{localized(mode.title, locale)}</h1>
          <p className="research-lead">{localized(mode.question, locale)}</p>
          <p className="research-muted">{localized(mode.conditions, locale)}</p>
          {mode.productCount < 2 && <p className="research-muted">{copy.waiting}</p>}
        </div>
        <div className="research-comparison" style={{ gridTemplateColumns: `minmax(9rem, .7fr) repeat(${Math.max(1, products.length)}, minmax(0, 1fr))` }}>
          <div className="research-product-spacer" aria-hidden="true" />
          {products.map((member) => <div className="research-product-head" key={member.slug}>
            <a href={member.href} lang={member.locale}>{member.title}</a>{member.version && <small>{member.version}</small>}
          </div>)}
          {mode.dimensions.map((dimension) => <section className="research-dimension" key={dimension.id} aria-labelledby={`dimension-${dimension.id}`}>
            <h2 id={`dimension-${dimension.id}`}>{localized(dimension.label, locale)}</h2>
            {products.map((member) => {
              const observation = member.comparisons[dimension.id];
              return <div className="research-cell" key={member.slug}>
                <h3 className="research-cell-product" lang={member.locale}>{member.title}</h3>
                <p lang={member.locale}>{observation?.summary ?? copy.noReading}</p>
                {observation?.status !== 'observed' && <small>{copy[observation?.status ?? 'unverified']}</small>}
                {observation?.snapshots.map((snapshot, index) => <a className={index === 0 && snapshot.preview ? 'research-cell-figure' : 'research-source'} href={snapshot.href} key={snapshot.id}>
                  {index === 0 && snapshot.preview && <img loading="lazy" src={evidenceUrl(member.slug, snapshot.id, snapshot.preview)} alt={snapshot.title} />}
                  <span>{snapshot.title} <small>{snapshot.viewport.width} × {snapshot.viewport.height}</small></span>
                </a>)}
                <div className="research-links">
                  {observation?.section && <a href={observation.section.href}>{copy.source}</a>}
                  {observation?.canvas && <a href={observation.canvas.href}>{copy.canvas}</a>}
                </div>
              </div>;
            })}
          </section>)}
        </div>
        {mode.findings.length > 0 && <section className="research-findings">
          <h2>{copy.synth}</h2>
          {mode.findings.map((finding, index) => <div key={index}>
            <p>{localized(finding.text, locale)}</p>
            <ul>{finding.sources.map(({ productId, dimension, references }) => {
              const source = references.find(({ slug }) => slug === preferred.get(productId)?.slug) ?? references[0];
              const member = mode.members.find(({ slug }) => slug === source?.slug);
              return source?.observation.section && <li key={`${productId}/${dimension}`}>
                <a href={source.observation.section.href}>{member?.title ?? productId} · {localized(mode.dimensions.find((item) => item.id === dimension)?.label ?? dimension, locale)}</a>
              </li>;
            })}</ul>
          </div>)}
        </section>}
      </>}
      <ResearchDiagnostics diagnostics={diagnostics} />
    </main>
  </div>;
}
