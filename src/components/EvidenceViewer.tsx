import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { evidenceUrl, teardownHref } from '../lib/research-routes';
import type { EvidenceSnapshot } from '../lib/research-types';
import type { AnnotationAnchor, AnnotationItem } from '../types';
import { getAnnotationAnchor } from '../lib/annotations';
import { useI18n } from '../lib/i18n';
import { CanvasTooltip } from './CanvasTooltip';
import { reviewCopy } from './review-copy';

type EvidenceAnchor = Extract<AnnotationAnchor, { kind: 'evidence' }>;

export function EvidenceViewer({ slug, snapshot, annotations, selected, writable, onAnnotate, draft, onClose, supersededBy }: {
  slug: string; snapshot: EvidenceSnapshot; annotations: AnnotationItem[]; selected?: string | null;
  writable: boolean; onAnnotate: (anchor: EvidenceAnchor) => void; draft?: EvidenceAnchor;
  onClose: () => void; supersededBy?: EvidenceSnapshot;
}) {
  const { locale } = useI18n();
  const copy = reviewCopy[locale];
  const { id, image, readings, viewport } = snapshot;
  const [actual, setActual] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [readingsOpen, setReadingsOpen] = useState(false);
  const [raw, setRaw] = useState<string>();
  const [readingsError, setReadingsError] = useState(false);
  const readingFile = 'file' in readings ? evidenceUrl(slug, id, readings.file) : undefined;
  const original = evidenceUrl(slug, id, image.file);
  useEffect(() => {
    if (!readingsOpen || !readingFile || raw !== undefined) return;
    const control = new AbortController();
    setReadingsError(false);
    void fetch(readingFile, { signal: control.signal }).then((response) => {
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw new Error('Readings unavailable');
      return response.text();
    }).then(setRaw).catch(() => { if (!control.signal.aborted) setReadingsError(true); });
    return () => control.abort();
  }, [readingFile, readingsOpen, raw]);

  const pins = annotations.flatMap((item, index) => {
    const anchor = getAnnotationAnchor(item);
    return anchor.kind === 'evidence' && anchor.snapshotId === id && anchor.xPct !== undefined && anchor.yPct !== undefined ? [{ item, index, x: anchor.xPct, y: anchor.yPct }] : [];
  });
  return <section className="research-evidence research-anchor" id={`snapshot-${id}`} aria-labelledby={`snapshot-title-${id}`} tabIndex={-1}
    onKeyDown={(event) => { if (event.key === 'Escape') { if (placing) setPlacing(false); else onClose(); } }}>
    <header><h3 id={`snapshot-title-${id}`}>{snapshot.title}</h3>
      <CanvasTooltip label={copy.close}><button type="button" className="research-control research-icon" aria-label={copy.close} onClick={onClose}><X size={16} aria-hidden="true" /></button></CanvasTooltip>
    </header>
    <div className="research-review-actions">
      <button type="button" className="research-control" aria-pressed={!actual} onClick={() => setActual(false)}>{copy.fit}</button>
      <button type="button" className="research-control" aria-pressed={actual} onClick={() => setActual(true)}>{copy.actual}</button>
      {writable && <>
        <button type="button" className="research-control" onClick={() => { setPlacing(false); onAnnotate({ kind: 'evidence', snapshotId: id }); }}>{copy.annotateImage}</button>
        <button type="button" className="research-control" disabled={imageError} aria-pressed={placing}
          onClick={() => setPlacing((value) => !value)}>{placing ? copy.pinCancel : copy.pin}</button>
      </>}
    </div>
    {placing && <p className="research-muted" role="status">{copy.pinTip}</p>}
    {snapshot.problems.length > 0 && <p className="research-alert" role="status">{copy.integrity} · {snapshot.problems.join(' · ')}</p>}
    {imageError && <p className="research-alert" role="status">{copy.imageError}</p>}
    <div className="research-image-frame" tabIndex={actual ? 0 : undefined} aria-label={actual ? copy.actual : undefined}>
      <div className="research-image-plane" data-actual={actual}
        style={actual ? undefined : { width: `min(${image.width}px, ${58 * image.width / image.height}dvh, 100%)` }}>
        <img src={original} alt={snapshot.title} width={image.width} height={image.height} onError={() => setImageError(true)} />
        {!imageError && pins.map(({ item, index, x, y }) => <CanvasTooltip key={item.id} label={`${copy.focusPin} ${index + 1}`}>
          <a className="research-pin grid place-items-center" style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
            aria-current={selected === item.id ? 'true' : undefined} aria-label={`${copy.focusPin} ${index + 1}`}
            href={teardownHref(slug, { snapshot: id, annotation: item.id })}>{index + 1}</a>
        </CanvasTooltip>)}
        {draft?.xPct !== undefined && draft.yPct !== undefined && <span aria-hidden="true" className="research-pin grid place-items-center"
          style={{ left: `${draft.xPct * 100}%`, top: `${draft.yPct * 100}%` }}>+</span>}
        {placing && !imageError && <button type="button" className="research-pin-hit" aria-label={copy.pinTip} onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          const xPct = event.detail ? (event.clientX - rect.left) / rect.width : 0.5;
          const yPct = event.detail ? (event.clientY - rect.top) / rect.height : 0.5;
          setPlacing(false);
          onAnnotate({ kind: 'evidence', snapshotId: id, xPct, yPct });
        }} />}
      </div>
    </div>
    <dl>
      <dt>{copy.capture}</dt><dd><time dateTime={snapshot.capturedAt}>{new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(new Date(snapshot.capturedAt))} UTC</time></dd>
      <dt>{copy.state}</dt><dd>{snapshot.state === 'paused' ? copy.paused : snapshot.state}</dd>
      <dt>{copy.source}</dt><dd>{snapshot.source}</dd>
      <dt>{copy.browser}</dt><dd>{snapshot.browser}</dd>
      <dt>{copy.viewport}</dt><dd>{viewport.width} × {viewport.height} CSS px · DPR {viewport.dpr}</dd>
      <dt>{copy.fileSize}</dt><dd>{image.width} × {image.height}</dd>
    </dl>
    {supersededBy && <a className="research-source" href={teardownHref(slug, { snapshot: supersededBy.id })}>{copy.superseded} · {supersededBy.title}</a>}
    <div className="research-links">
      <a href={original} target="_blank" rel="noreferrer">{copy.image}</a>
      {readingFile ? <>
        <button type="button" className="research-control" aria-expanded={readingsOpen} onClick={() => setReadingsOpen((value) => !value)}>{copy.readings}</button>
        <a href={readingFile} target="_blank" rel="noreferrer">JSON</a>
      </> : <span>{copy.readings} · {'unavailable' in readings && readings.unavailable}</span>}
    </div>
    {readingsOpen && (readingsError ? <p role="status" className="research-alert">{copy.readingsError}</p> : <pre className="research-readings" tabIndex={0}>{raw ?? '…'}</pre>)}
  </section>;
}
