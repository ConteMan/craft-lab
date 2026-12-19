import { Crosshair, X } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { localized } from '../lib/research-routes';
import { observationStatus, patternGroupId, patternImageId, patternNoteId, type PatternCanvas } from '../lib/patternCanvas';
import { CanvasTooltip } from './CanvasTooltip';

export type PatternFocus = (kind: 'group' | 'note' | 'image', id: string) => void;
export function PatternInsights({ canvas, onFocus, onClose }: { canvas: PatternCanvas; onFocus: PatternFocus; onClose: () => void }) {
  const { locale, t } = useI18n();
  const { pattern, members } = canvas;
  const en = locale === 'en';
  return <>
    <header className="research-panel-heading"><strong>{en ? 'Pattern insights' : '模式洞察与对照'}</strong>
      <CanvasTooltip label={t('app.close')}><button type="button" className="research-panel-close" onClick={onClose} aria-label={t('app.close')}><X size={16} /></button></CanvasTooltip>
    </header>
    <div className="research-insights research-reader-scroll">
      <h1>{localized(pattern.title, locale)}</h1>
      <p className="research-lead">{localized(pattern.question, locale)}</p>
      <h2>{en ? 'Comparison conditions' : '比较条件'}</h2>
      <p>{localized(pattern.conditions, locale)}</p>
      {pattern.productCount < 2 && <p className="research-muted">{en ? 'Awaiting a second independent product' : '待补第二个独立产品'}</p>}
      <div className="research-product-list">{members.map((member) => <div key={member.slug}>
        <button type="button" onClick={() => onFocus('group', patternGroupId(member))}><Crosshair size={14} />{member.title}</button>
        <a href={member.href}>{en ? 'Teardown' : '拆解'}</a>
      </div>)}</div>
      {pattern.dimensions.map((dimension) => <section className="research-insight-dimension" key={dimension.id}>
        <h2>{localized(dimension.label, locale)}</h2>
        {members.map((member) => {
          const observation = member.comparisons[dimension.id];
          return <div className="research-insight-row" key={member.slug}>
            <button type="button" className="research-insight-target" onClick={() => onFocus('note', patternNoteId(member, dimension.id))}><Crosshair size={14}/><strong>{member.title}</strong><small>{observationStatus(observation?.status, locale)}</small></button>
            <p lang={member.locale}>{observation?.summary || (en ? 'No observation recorded.' : '暂无观察记录。')}</p>
            <div className="research-links">{observation?.section && <a href={observation.section.href}>{en ? 'Source section' : '出处章节'}</a>}
              {observation?.canvas && <a href={observation.canvas.href}>{en ? 'Case canvas' : '案例画布'}</a>}
              {observation?.snapshots.map((snapshot) => <button key={snapshot.id} type="button" className="research-source" onClick={() => onFocus('image', patternImageId(member, snapshot.id))}>{snapshot.title}</button>)}</div>
          </div>;
        })}
      </section>)}
      <section className="research-insight-dimension"><h2>{en ? 'Findings' : '综合判断'}</h2>
        {pattern.findings.map((finding, index) => <div key={index} className="research-insight-row"><p>{localized(finding.text, locale)}</p><div className="research-links">{finding.sources.map(({ productId, dimension, references }) => {
          const member = members.find((item) => item.productId === productId);
          const source = references.find(({ slug }) => slug === member?.slug) ?? references[0];
          return source?.observation.section && <a key={`${productId}/${dimension}`} href={source.observation.section.href}>{member?.title ?? productId} · {localized(pattern.dimensions.find((item) => item.id === dimension)?.label ?? dimension, locale)}</a>;
        })}</div></div>)}
      </section>
    </div>
  </>;
}
