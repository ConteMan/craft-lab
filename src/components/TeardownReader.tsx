import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { AnnotationAnchor, AnnotationItem, AnnotationTag, LoadedStudy } from '../types';
import type { ResearchDocument } from '../lib/research-types';
import { annotationLocation, getAnnotationAnchor } from '../lib/annotations';
import { annotationTagKeys, useI18n } from '../lib/i18n';
import { evidenceUrl, teardownHref } from '../lib/research-routes';
import { defaultStudyStorage } from '../lib/storageAdapter';
import { EvidenceViewer } from './EvidenceViewer';
import { ResearchHeader } from './ResearchViews';
import { SelectField } from './SelectField';
import { TeardownMarkdown } from './TeardownMarkdown';
import { reviewCopy } from './review-copy';

type ReviewAnchor = Extract<AnnotationAnchor, { kind: 'document' | 'evidence' }>;
type ReviewDraft = { anchor: ReviewAnchor; note: string; tag: AnnotationTag };
const writable = import.meta.env.DEV;
const narrowLayout = '(max-width: 820px)';

function quoteRange(section: HTMLElement, quote: string) {
  const prose = section.querySelector('.research-prose');
  if (!prose) return;
  let match: Range | undefined;
  for (const block of prose.querySelectorAll('p, li, blockquote')) {
    const text = block.textContent ?? '';
    const start = text.indexOf(quote);
    if (start < 0) continue;
    if (match || text.indexOf(quote, start + 1) !== -1) return;
    const range = document.createRange();
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    let offset = 0;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const end = offset + (node.textContent?.length ?? 0);
      if (offset <= start && end > start) range.setStart(node, start - offset);
      if (end >= start + quote.length) {
        range.setEnd(node, start + quote.length - offset);
        match = range;
        break;
      }
      offset = end;
    }
  }
  return match;
}

export function TeardownReader({ study, params, comparison, alternate, canvasLinks, returnPosition, onLeaveForCanvas }: {
  study: LoadedStudy; params: URLSearchParams; comparison?: string; alternate?: string;
  canvasLinks: { section: string; href: string }[];
  returnPosition?: { scroll: number; linkIndex: number };
  onLeaveForCanvas: (position: { scroll: number; linkIndex: number }) => void;
}) {
  const { locale, t } = useI18n();
  const copy = reviewCopy[locale];
  const { slug, title } = study.manifest;
  const [doc, setDoc] = useState<ResearchDocument | null>();
  const [annotations, setAnnotations] = useState(study.initialAnnotations);
  const [draft, setDraft] = useState<ReviewDraft>();
  const [selection, setSelection] = useState<{ sectionId: string; quote: string }>();
  const [narrow, setNarrow] = useState(() => matchMedia(narrowLayout).matches);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<'updated' | 'error'>();
  const [resolution, setResolution] = useState('');
  const [quoteMissing, setQuoteMissing] = useState(false);
  const article = useRef<HTMLElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const opener = useRef<HTMLElement>(null);
  const evidenceOpener = useRef<HTMLAnchorElement>(null);
  const closingEvidence = useRef<string>(null);
  const revision = useRef(0);
  const writing = useRef(false);
  const requestedId = params.get('annotation');
  const selected = annotations.find((item) => item.id === requestedId);
  const selectedAnchor = selected && getAnnotationAnchor(selected);
  const snapshotId = params.get('snapshot') ?? (selectedAnchor?.kind === 'evidence' ? selectedAnchor.snapshotId : undefined);
  const sectionId = params.get('section') ?? (selectedAnchor?.kind === 'document' ? selectedAnchor.sectionId : undefined);
  const snapshot = doc?.snapshots.find((item) => item.id === snapshotId);
  const section = doc?.sections.find((item) => item.id === sectionId);
  const snapshotSection = snapshot && (section ?? doc?.sections.find((item) => item.markdown.includes(`./evidence/${snapshot.id}/snapshot.json`)));
  const missingTarget = Boolean((sectionId && !section) || (snapshotId && !snapshot));
  const quote = selectedAnchor?.kind === 'document' ? selectedAnchor.quote : undefined;

  useEffect(() => {
    const media = matchMedia(narrowLayout);
    const change = () => setNarrow(media.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);

  useEffect(() => {
    const control = new AbortController();
    const endpoint = writable ? `/api/studies/${slug}/teardown` : `${import.meta.env.BASE_URL}study-documents/${slug}.json`;
    void fetch(endpoint, { signal: control.signal }).then((response) => {
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw new Error('Document unavailable');
      return response.json() as Promise<ResearchDocument>;
    }).then(setDoc).catch(() => { if (!control.signal.aborted) setDoc(null); });
    return () => control.abort();
  }, [slug]);

  const refresh = useCallback(async () => {
    if (writing.current) return;
    const ticket = ++revision.current;
    const items = await defaultStudyStorage.loadAnnotations(slug, study.initialAnnotations);
    if (ticket === revision.current) setAnnotations(items);
  }, [slug, study.initialAnnotations]);

  useEffect(() => {
    if (!writable) return;
    void refresh();
    window.addEventListener('focus', refresh);
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, 3000);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh); revision.current++; };
  }, [refresh]);

  useEffect(() => {
    if (!writable) return;
    const update = () => {
      const current = window.getSelection();
      const range = current?.rangeCount ? current.getRangeAt(0) : undefined;
      const start = range?.startContainer.parentElement?.closest('p, li, blockquote');
      const end = range?.endContainer.parentElement?.closest('p, li, blockquote');
      const source = start?.closest<HTMLElement>('[data-section]');
      const quoteText = current?.toString().trim();
      setSelection(source && article.current?.contains(source) && start === end && start?.closest('.research-prose') && quoteText && quoteText.length <= 240
        ? { sectionId: source.dataset.section!, quote: quoteText } : undefined);
    };
    document.addEventListener('selectionchange', update);
    return () => document.removeEventListener('selectionchange', update);
  }, []);

  useEffect(() => { setResolution(''); }, [requestedId]);

  useLayoutEffect(() => {
    if (doc === undefined) return;
    if (closingEvidence.current) {
      const link = evidenceOpener.current;
      const fallback = article.current?.querySelector<HTMLElement>(`[data-snapshot-link="${closingEvidence.current}"]`);
      (link?.isConnected ? link : fallback)?.focus();
      closingEvidence.current = null;
      return;
    }
    if (returnPosition) {
      window.scrollTo(0, returnPosition.scroll);
      article.current?.querySelectorAll('a')[returnPosition.linkIndex]?.focus({ preventScroll: true });
      return;
    }
    const target = snapshot ? `snapshot-${snapshot.id}` : section ? `section-${section.id}` : requestedId ? 'document-review' : null;
    const element = target && document.getElementById(target);
    if (element) {
      element.scrollIntoView({ block: 'start' });
      element.focus({ preventScroll: true });
    }
  }, [doc, snapshot, section, requestedId, returnPosition]);

  useEffect(() => {
    const element = section && document.getElementById(`section-${section.id}`);
    const range = quote && element ? quoteRange(element, quote) : undefined;
    setQuoteMissing(Boolean(quote && section && !range));
    if (!range || !CSS.highlights || typeof Highlight === 'undefined') return;
    CSS.highlights.set('research-quote', new Highlight(range));
    return () => { CSS.highlights.delete('research-quote'); };
  }, [quote, section]);

  useLayoutEffect(() => { if (draft) editor.current?.focus(); }, [draft?.anchor]);

  const locate = (item: AnnotationItem) => `#/study/${slug}/doc?${annotationLocation(getAnnotationAnchor(item), item.id)}`;
  const label = (anchor: ReturnType<typeof getAnnotationAnchor>, fallback?: string) => {
    if (anchor.kind === 'document') return anchor.sectionId ? doc?.sections.find(({ id }) => id === anchor.sectionId)?.title ?? fallback ?? anchor.sectionId : copy.whole;
    if (anchor.kind === 'evidence') return doc?.snapshots.find(({ id }) => id === anchor.snapshotId)?.title ?? fallback ?? anchor.snapshotId;
    return fallback || copy.review;
  };
  const begin = (anchor: ReviewAnchor) => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setDraft({ anchor, note: '', tag: 'tweak' });
    setNotice(undefined);
  };
  const cancel = () => { setDraft(undefined); opener.current?.focus(); };

  async function write(action: () => ReturnType<typeof defaultStudyStorage.createAnnotation>) {
    if (!writable || writing.current) return;
    writing.current = true;
    revision.current++;
    setBusy(true);
    const result = await action();
    writing.current = false;
    setBusy(false);
    setNotice(result ? 'updated' : 'error');
    if (!result) { await refresh(); return; }
    setAnnotations(result.annotations);
    setResolution('');
    if (draft) {
      setDraft(undefined);
      window.location.hash = locate(result.annotation);
    }
  }

  const reviewItems = annotations.filter((item) => {
    const anchor = getAnnotationAnchor(item);
    return anchor.kind === 'document' || anchor.kind === 'evidence' || (anchor.kind === 'unknown' && item.id === requestedId);
  });
  const review = <aside className="research-review research-anchor" id="document-review" tabIndex={-1} aria-label={copy.review}>
    <h2>{copy.review}</h2>
    {notice && <p role="status" className={notice === 'error' ? 'research-alert' : 'research-muted'}>{copy[notice]}</p>}
    {requestedId && !selected && <p role="status">{copy.missingAnnotation}</p>}
    {draft && <form onSubmit={(event) => {
      event.preventDefault();
      if (!draft.note.trim()) return;
      void write(() => defaultStudyStorage.createAnnotation(slug, { ...draft, view: '', selector: '', xPct: 0, yPct: 0, targetLabel: label(draft.anchor) }));
    }}>
      <strong>{copy.draft} · {label(draft.anchor)}</strong>
      {draft.anchor.kind === 'document' && draft.anchor.quote && <blockquote>{draft.anchor.quote}</blockquote>}
      <label>{copy.note}<textarea ref={editor} required value={draft.note} onChange={(event) => setDraft({ ...draft, note: event.target.value })} /></label>
      <SelectField value={draft.tag} ariaLabel={copy.tag} options={Object.entries(annotationTagKeys).map(([value, key]) => ({ value: value as AnnotationTag, label: t(key) }))}
        onChange={(tag) => setDraft({ ...draft, tag })} disabled={busy} />
      <div className="research-review-actions">
        <button className="research-control research-primary" disabled={busy || !draft.note.trim()}>{copy.save}</button>
        <button type="button" className="research-control" disabled={busy} onClick={cancel}>{copy.cancel}</button>
      </div>
    </form>}
    {!reviewItems.length ? <p className="research-muted">{copy.empty}</p> : <ul>{reviewItems.map((item) => {
      const anchor = getAnnotationAnchor(item);
      const active = item.id === selected?.id;
      return <li key={item.id} className={active ? 'research-review-selected' : undefined}>
        <a href={locate(item)} aria-current={active ? 'true' : undefined}>{label(anchor, item.targetLabel)}</a>
        <small>{copy[item.status]} · {t(annotationTagKeys[item.tag] ?? annotationTagKeys.tweak)}</small>
        {anchor.kind === 'document' && anchor.quote && <blockquote>{anchor.quote}</blockquote>}
        {active && quoteMissing && <small role="status">{copy.missingQuote}</small>}
        <p className="research-review-note">{item.note}</p>
        {item.resolution && <p className="research-review-note"><strong>{copy.resolution}</strong> · {item.resolution}</p>}
        {writable && active && (item.status === 'resolved' ? <button type="button" className="research-control" disabled={busy}
          onClick={() => void write(() => defaultStudyStorage.updateAnnotation(slug, item.id, { status: 'pending', expectedUpdatedAt: item.updatedAt ?? item.createdAt }))}>{copy.reopen}</button>
          : <><label>{copy.resolution}<textarea value={resolution} onChange={(event) => setResolution(event.target.value)} placeholder={copy.reply} /></label>
            <button type="button" className="research-control" disabled={busy || !resolution.trim()} onClick={() => void write(() => defaultStudyStorage.updateAnnotation(slug, item.id, {
              status: 'resolved', resolution: resolution.trim(), expectedUpdatedAt: item.updatedAt ?? item.createdAt,
            }))}>{copy.resolve}</button></>)}
      </li>;
    })}</ul>}
  </aside>;

  const inlineTarget = draft?.anchor ?? selectedAnchor;
  const inlineSection = inlineTarget?.kind === 'document' ? doc?.sections.find(({ id }) => id === inlineTarget.sectionId)?.id : undefined;
  const inlineSnapshot = inlineTarget?.kind === 'evidence' && snapshot?.id === inlineTarget.snapshotId;
  const inlineReview = narrow && (inlineSection || inlineSnapshot);
  const evidence = snapshot && <>
    <EvidenceViewer key={snapshot.id} slug={slug} snapshot={snapshot} annotations={annotations} selected={requestedId}
      writable={writable} draft={draft?.anchor.kind === 'evidence' && draft.anchor.snapshotId === snapshot.id ? draft.anchor : undefined}
      supersededBy={doc?.snapshots.find((entry) => entry.supersedes === snapshot.id)} onAnnotate={begin} onClose={() => {
        if (draft?.anchor.kind === 'evidence') setDraft(undefined);
        closingEvidence.current = snapshot.id;
        window.location.hash = teardownHref(slug, { section: snapshotSection?.id });
      }} />
    {narrow && inlineSnapshot && review}
  </>;

  return <div className="research-shell">
    <ResearchHeader backHref={comparison ?? '#/'} backLabel={comparison ? (locale === 'en' ? 'Back to comparison' : '返回对照') : copy.gallery}
      onLanguage={alternate ? () => { window.location.hash = teardownHref(alternate, { section: sectionId ?? undefined, snapshot: snapshotId ?? undefined }); } : undefined}>
      <a href={`#/study/${slug}`}>{copy.canvas}</a>
      <a href="#/patterns">{copy.patterns}</a>
    </ResearchHeader>
    <main className="research-page research-reader">
      <article className="research-article" ref={article} onClickCapture={(event) => {
        const link = (event.target as Element).closest('a');
        if (link?.dataset.snapshotLink) evidenceOpener.current = link;
        if (link?.getAttribute('href')?.startsWith(`#/study/${slug}?`)) onLeaveForCanvas({
          scroll: window.scrollY, linkIndex: Array.from(event.currentTarget.querySelectorAll('a')).indexOf(link),
        });
      }}>
        <header lang={study.manifest.locale}>
          <h1>{title}</h1>
          <div className="research-links">
            {writable ? <button type="button" className="research-control" onClick={() => begin({ kind: 'document' })}>{copy.annotate}</button> : <small>{copy.readonly}</small>}
            {!inlineReview && <a href="#document-review" onClick={(event) => {
              event.preventDefault();
              const panel = document.getElementById('document-review');
              panel?.scrollIntoView({ block: 'start' });
              panel?.focus({ preventScroll: true });
            }}>{copy.review}</a>}
          </div>
        </header>
        {doc && missingTarget && <p role="status" className="research-alert">{copy.missingTarget}</p>}
        {narrow && !inlineReview && review}
        {doc === undefined ? <p role="status">{copy.loading}</p> : !doc ? <p role="status">{copy.missingDoc}</p> : <>
          <nav className="research-toc" aria-label={copy.outline}>
            <ol>{doc.sections.map((entry) => <li key={entry.id}><a href={teardownHref(slug, { section: entry.id })}>{entry.title}</a></li>)}</ol>
          </nav>
          <TeardownMarkdown slug={slug} markdown={doc.intro} lang={study.manifest.locale} />
          {doc.sections.map((entry) => {
            const Heading = entry.level === 2 ? 'h2' : 'h3';
            const canvas = canvasLinks.find((link) => link.section === entry.id);
            return <section className="research-section research-anchor" id={`section-${entry.id}`} data-section={entry.id} key={entry.id} tabIndex={-1}>
              <div className="research-section-header">
                <Heading lang={study.manifest.locale}>{entry.title}</Heading>
                {writable && <button type="button" className="research-control" onMouseDown={(event) => { if (selection?.sectionId === entry.id) event.preventDefault(); }}
                  onClick={() => begin({ kind: 'document', sectionId: entry.id, quote: selection?.sectionId === entry.id ? selection.quote : undefined })}>
                  {selection?.sectionId === entry.id ? copy.addQuote : copy.annotate}
                </button>}
              </div>
              <TeardownMarkdown slug={slug} section={entry.id} markdown={entry.markdown} lang={study.manifest.locale} />
              {canvas && <div className="research-links mt-2"><a href={canvas.href}>{locale === 'en' ? 'Locate on canvas' : '定位到画布'}</a></div>}
              {snapshotSection?.id === entry.id && evidence}
              {narrow && inlineSection === entry.id && review}
            </section>;
          })}
          {doc.snapshots.length > 0 && <section className="research-archive">
            <h2>{copy.evidence}</h2>
            <div className="research-evidence-list">{doc.snapshots.map((item) => <a key={item.id} className="research-source" data-snapshot-link={item.id}
              href={teardownHref(slug, { snapshot: item.id })}>
              {item.preview && <img src={evidenceUrl(slug, item.id, item.preview)} alt="" loading="lazy" />}
              <span>{item.title} <small>{item.viewport.width} × {item.viewport.height}</small></span>
            </a>)}</div>
            {!snapshotSection && evidence}
          </section>}
        </>}
      </article>
      {!narrow && review}
    </main>
  </div>;
}
