import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Check,
  Copy,
  Layers,
  LayoutGrid,
  List,
  MessageSquare,
  Monitor,
  Moon,
  Pencil,
  Plus,
  Search,
  Sun,
  X,
} from 'lucide-react';
import type { LoadedStudy, StudyKind } from '../types';
import type { UpdateInfo } from '../../scripts/lib/update-check.mjs';
import { useI18n } from '../lib/i18n';
import type { ResearchDiagnostic, ResearchPattern } from '../lib/research-types';
import { localized, teardownHref } from '../lib/research-routes';
import { getStatusMeta, normalizeStatus } from '../lib/status';
import { useShellTheme } from '../lib/theme';
import { BrandLogo } from './BrandLogo';
import { CanvasPopover } from './CanvasPopover';
import { CanvasTooltip } from './CanvasTooltip';
import { LocaleToggle } from './LocaleToggle';
import { QuickGuideButton, QuickGuideModal, handleQuickGuideShortcut } from './QuickGuideModal';
import { SiteHomeLink } from './SiteHomeLink';
import { SelectField } from './SelectField';
import { StudyModal, type StudyNotice } from './StudyModal';
import { reviewCopy } from './review-copy';

type GalleryLayout = 'grid' | 'list';
type GallerySort = 'recent' | 'pending' | 'name';
const LAYOUT_KEY = 'craft-lab-gallery-layout';
const NOTICE_KEY = 'craft-lab-gallery-notice';
const focusClass = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--cl-accent)';
const controlClass = `rounded-(--cl-radius-control) border border-(--cl-border-strong) bg-(--cl-surface-solid) text-(length:--cl-font-body) text-(color:--cl-text) ${focusClass}`;
const utilityClass = `grid size-8 shrink-0 place-items-center rounded-(--cl-radius-control) text-(color:--cl-text-subtle) transition-colors hover:bg-(--cl-hover) hover:text-(color:--cl-text) active:bg-(--cl-pressed) ${focusClass}`;
const primaryClass = `inline-flex min-h-9 items-center justify-center gap-1.5 rounded-(--cl-radius-control) bg-(--cl-inverse) px-3 text-(length:--cl-font-body) font-medium text-(color:--cl-inverse-text) transition-opacity hover:opacity-90 disabled:opacity-55 ${focusClass}`;
const secondaryClass = `inline-flex min-h-9 items-center justify-center gap-1.5 px-3 font-medium hover:bg-(--cl-hover) disabled:opacity-55 ${controlClass}`;
const sortOptions = { recent: 'gallery.sortRecent', pending: 'gallery.sortPending', name: 'gallery.sortName' } as const;
const sortOrder: GallerySort[] = ['recent', 'pending', 'name'];

function readLayout(): GalleryLayout {
  try {
    return localStorage.getItem(LAYOUT_KEY) === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}

function readNotice(): StudyNotice | null {
  try {
    const notice = sessionStorage.getItem(NOTICE_KEY);
    if (notice === 'gallery.created' || notice === 'gallery.saved' || notice === 'gallery.deleted') return notice;
  } catch {}
  return null;
}

interface GalleryProps {
  studies: LoadedStudy[];
  documents: string[];
  patterns: ResearchPattern[];
  diagnostics: ResearchDiagnostic[];
  initialKind?: 'all' | 'pattern';
  onOpenStudy: (slug: string) => void;
}

export function Gallery({ studies, documents, patterns, diagnostics, initialKind = 'all', onOpenStudy }: GalleryProps) {
  const { t, locale } = useI18n();
  const [filterKind, setFilterKind] = useState<'all' | StudyKind | 'pattern'>(initialKind);
  const [filterStatus, setFilterStatus] = useState<string | null>(null);
  const [filterPending, setFilterPending] = useState(false);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<GallerySort>('recent');
  const [layout, setLayout] = useState(readLayout);
  const [modal, setModal] = useState<'create' | LoadedStudy | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [importState, setImportState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [notice, setNotice] = useState(readNotice);
  const [update, setUpdate] = useState<UpdateInfo | null>(null);
  const [copyStatus, setCopyStatus] = useState<'copied' | 'failed' | null>(null);
  const updateRequest = useRef<Promise<UpdateInfo | null> | null>(null);
  const upgradeCodeRef = useRef<HTMLElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const { mode, resolved, cycleTheme } = useShellTheme();
  const ThemeIcon = mode === 'system' ? Monitor : mode === 'light' ? Sun : Moon;
  const themeName = t(resolved === 'dark' ? 'stage.themeDark' : 'stage.themeLight');
  const themeLabel = t(mode === 'system' ? 'gallery.themeSystem' : 'gallery.themeExplicit', { theme: themeName });

  const projects = useMemo(() => studies.map((study) => ({
    study,
    pending: study.initialAnnotations.filter((annotation) => annotation.status === 'pending').length,
  })), [studies]);
  const totalPending = projects.reduce((sum, project) => sum + project.pending, 0);

  useEffect(() => {
    let active = true;
    updateRequest.current ??= fetch('/api/meta/update').then((response) => {
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return null;
      return response.json() as Promise<UpdateInfo>;
    }).catch(() => null);
    void updateRequest.current.then((result) => {
      if (active && result?.updateAvailable && result.latestVersion && result.upgradeCommand) setUpdate(result);
    });
    return () => { active = false; };
  }, []);

  async function copyUpgradeCommand() {
    if (!update) return;
    try {
      await navigator.clipboard.writeText(update.upgradeCommand);
      setCopyStatus('copied');
    } catch {
      if (upgradeCodeRef.current) {
        const range = document.createRange();
        range.selectNodeContents(upgradeCodeRef.current);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      setCopyStatus('failed');
    }
  }

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (modal || guideOpen || event.defaultPrevented || event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
      if (handleQuickGuideShortcut(event, () => setGuideOpen(true))) return;
      const editing = event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]');
      if (event.key === '/' && !editing) {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key === 'Escape' && query && (!editing || event.target === searchRef.current)) {
        event.preventDefault();
        setQuery('');
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [modal, guideOpen, query]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => {
      try {
        sessionStorage.removeItem(NOTICE_KEY);
      } catch {}
      setNotice(null);
    }, 5000);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const completeMutation = (nextNotice: StudyNotice) => {
    try {
      sessionStorage.setItem(NOTICE_KEY, nextNotice);
    } catch {}
    setNotice(nextNotice);
    setModal(null);
    window.location.reload();
  };

  const changeLayout = (nextLayout: GalleryLayout) => {
    setLayout(nextLayout);
    try {
      localStorage.setItem(LAYOUT_KEY, nextLayout);
    } catch {}
  };

  async function loadStarter() {
    setImportState('loading');
    try {
      const response = await fetch('/api/studies/import-starter', { method: 'POST' });
      if (!response.ok) throw new Error('Starter import failed');
      const { slug } = await response.json();
      if (slug !== 'starter-showcase') throw new Error('Unexpected starter response');
      window.history.pushState(null, '', `#/study/${slug}`);
      window.location.reload();
    } catch {
      setImportState('error');
    }
  }

  const resetFilters = () => {
    setQuery('');
    setFilterKind('all');
    setFilterStatus(null);
    setFilterPending(false);
  };

  // Dynamically collect all statuses actually present in studies
  const dynamicStatuses = useMemo(() => {
    const set = new Set<string>();
    for (const s of studies) {
      if (filterKind !== 'all' && (s.manifest.kind || 'study') !== filterKind) continue;
      if (s.manifest.status) set.add(normalizeStatus(s.manifest.status));
    }
    return Array.from(set);
  }, [studies, filterKind]);

  const visible = useMemo(() => {
    const terms = query.toLocaleLowerCase(locale).trim().split(/\s+/).filter(Boolean);
    const collator = new Intl.Collator(locale, { sensitivity: 'base', numeric: true });
    const filtered = projects.filter(({ study: { manifest }, pending }) => {
      if (filterKind !== 'all' && (manifest.kind || 'study') !== filterKind) return false;
      if (filterStatus !== null && normalizeStatus(manifest.status) !== filterStatus) return false;
      if (filterPending && pending === 0) return false;
      if (terms.length === 0) return true;
      const fields = [manifest.title, manifest.slug, manifest.subtitle, manifest.category, manifest.sourceRepo, ...(manifest.tags ?? [])];
      const searchable = fields.filter(Boolean).join(' ').toLocaleLowerCase(locale);
      return terms.every((term) => searchable.includes(term));
    });
    return filtered.sort((left, right) => {
      const byName = collator.compare(left.study.manifest.title, right.study.manifest.title);
      if (sort === 'name') return byName;
      const byDate = (right.study.manifest.updatedAt ?? '').localeCompare(left.study.manifest.updatedAt ?? '');
      return (sort === 'pending' ? right.pending - left.pending : 0) || byDate || byName;
    });
  }, [projects, filterKind, filterStatus, filterPending, query, sort, locale]);

  const visiblePatterns = (filterKind === 'all' || filterKind === 'pattern') && !filterStatus && !filterPending ? patterns.filter((pattern) => {
    const searchable = [localized(pattern.title, locale), localized(pattern.question, locale), pattern.id, ...pattern.members.map((member) => member.title)].join(' ').toLocaleLowerCase(locale);
    return query.toLocaleLowerCase(locale).trim().split(/\s+/).every((word) => searchable.includes(word));
  }).sort((left, right) => localized(left.title, locale).localeCompare(localized(right.title, locale), locale)) : [];
  const studyCount = studies.filter((s) => (s.manifest.kind || 'study') === 'study').length;
  const upgradeCount = studies.filter((s) => s.manifest.kind === 'upgrade').length;
  const list = layout === 'list';
  const hasFilters = Boolean(query.trim()) || filterKind !== 'all' || filterStatus !== null || filterPending;
  const firstRun = studies.length === 0 && patterns.length === 0 && !hasFilters;
  const canLoadDemo = !studies.some(({ manifest }) => manifest.slug === 'starter-showcase');
  const loadingStarter = importState === 'loading';
  const version = `v${__CRAFT_LAB_VERSION__}`;
  const versionClass = `inline-flex items-center gap-1 rounded-(--cl-radius-control) px-1 py-1 font-mono text-[10px] leading-none text-(color:--cl-text-muted) ${focusClass}`;

  return (
    <div className="flex min-h-screen flex-col bg-(--cl-bg) text-(color:--cl-text)">
      <header className="sticky top-0 z-20 border-b border-(--cl-border) bg-(--cl-bg)/85 backdrop-blur-md">
        <div className="mx-auto flex h-[51px] max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 whitespace-nowrap">
            <BrandLogo size={22} className="shrink-0" />
            <span className="text-(length:--cl-font-title) font-semibold tracking-tight">{t('gallery.title')}</span>
            {update ? <CanvasPopover panelClassName="w-64" onOpenChange={() => setCopyStatus(null)}
              tooltip={{ label: t('gallery.updateAvailable') }} trigger={
                <button type="button" aria-label={`${version} · ${t('gallery.updateAvailable')}`} className={`${versionClass} hover:bg-(--cl-hover)`}>
                  {version}<span aria-hidden="true" className="size-1.5 rounded-full bg-(--cl-accent)" />
                </button>
              }>
              <div className="space-y-2 p-2 text-(length:--cl-font-body)">
                <div className="font-medium">{version} → v{update.latestVersion}</div>
                <div className="text-(color:--cl-text-subtle)">{t('gallery.installChannel', { channel: update.channel })}</div>
                <code ref={upgradeCodeRef} className="block whitespace-normal break-all rounded-(--cl-radius-control) bg-(--cl-hover) p-2 font-mono text-xs">{update.upgradeCommand}</code>
                <button type="button" data-menu-item onClick={copyUpgradeCommand} className={`${secondaryClass} w-full`}>
                  {copyStatus === 'copied' ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                  {t(copyStatus === 'copied' ? 'gallery.updateCopied' : 'gallery.copyUpdate')}
                </button>
                <span role="status" className={copyStatus === 'failed' ? 'block text-(color:--cl-text-subtle)' : 'sr-only'}>
                  {copyStatus === 'failed' ? t('guide.copyFailed') : copyStatus === 'copied' ? t('gallery.updateCopied') : ''}
                </span>
              </div>
            </CanvasPopover> : <CanvasTooltip label={`${version} · ${__CRAFT_LAB_COMMIT__}`}>
              <span tabIndex={0} className={versionClass}>
                {version}
              </span>
            </CanvasTooltip>}
            <span aria-hidden="true" className="hidden h-3.5 w-px bg-(--cl-border) md:inline-block" />
            <span className="hidden truncate text-(length:--cl-font-body) text-(color:--cl-text-subtle) md:inline">
              {t('gallery.subtitle')}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <SiteHomeLink />
            <QuickGuideButton className={utilityClass} onClick={() => setGuideOpen(true)} />
            <CanvasTooltip label={themeLabel}>
              <button type="button" onClick={cycleTheme} aria-label={themeLabel} className={utilityClass}>
                <ThemeIcon size={15} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </CanvasTooltip>
            <LocaleToggle className="h-8" />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 sm:py-6">
        {notice && (
          <p role="status" className="mb-4 flex items-center gap-2 text-(length:--cl-font-body) font-medium text-(color:--cl-success-text)">
            <Check size={15} aria-hidden="true" />
            {t(notice)}
          </p>
        )}
        {importState === 'error' && <p role="alert" className="mb-4 text-(length:--cl-font-body) text-(color:--cl-danger-text)">{t('gallery.importFailed')}</p>}
        {!firstRun && <div className="mb-5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-0.5 rounded-(--cl-radius-window) border border-(--cl-border) bg-(--cl-surface-solid) p-0.5">
              {[
                { id: 'all' as const, label: t('gallery.allCount', { count: studies.length + patterns.length }) },
                { id: 'study' as const, label: t('gallery.studyCount', { count: studyCount }) },
                { id: 'upgrade' as const, label: t('gallery.upgradeCount', { count: upgradeCount }) },
                { id: 'pattern' as const, label: `${locale === 'en' ? 'Patterns' : '模式对照'} (${patterns.length})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={filterKind === tab.id}
                  onClick={() => {
                    setFilterKind(tab.id);
                    setFilterStatus(null);
                    if (tab.id === 'pattern') setFilterPending(false);
                  }}
                  className={`min-h-7 rounded-(--cl-radius-control) px-2 py-1 text-(length:--cl-font-body) font-medium transition-colors sm:px-3 ${focusClass} ${
                    filterKind === tab.id
                      ? 'bg-(--cl-pressed) text-(color:--cl-text)'
                      : 'text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-1 flex-wrap items-center gap-2 sm:flex-initial sm:justify-end">
              <div className="relative min-w-36 flex-1 sm:w-52 sm:flex-initial">
                <CanvasTooltip label={t('gallery.search')} shortcut="/">
                  <button type="button" tabIndex={-1} aria-label={t('gallery.search')} onClick={() => searchRef.current?.focus()}
                    className="absolute inset-y-0 left-0 grid w-8 place-items-center rounded-(--cl-radius-control) text-(color:--cl-text-subtle) hover:text-(color:--cl-text)">
                    <Search size={15} aria-hidden="true" />
                  </button>
                </CanvasTooltip>
                <input
                  ref={searchRef}
                  type="search"
                  aria-label={t('gallery.search')}
                  aria-keyshortcuts="/"
                  placeholder={t('gallery.search')}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  className={`${controlClass} h-9 w-full pr-8 pl-8 placeholder:text-(color:--cl-text-subtle) [&::-webkit-search-cancel-button]:hidden`}
                />
                {query && (
                  <CanvasTooltip label={t('gallery.clearSearch')}>
                    <button type="button" onClick={() => { setQuery(''); searchRef.current?.focus(); }} aria-label={t('gallery.clearSearch')} className={`absolute inset-y-0 right-0 grid w-8 place-items-center rounded-(--cl-radius-control) text-(color:--cl-text-subtle) hover:text-(color:--cl-text) ${focusClass}`}>
                      <X size={14} aria-hidden="true" />
                    </button>
                  </CanvasTooltip>
                )}
              </div>
              {canLoadDemo && <button type="button" className={secondaryClass} disabled={loadingStarter} onClick={() => void loadStarter()}>
                {t(loadingStarter ? 'gallery.importingStarter' : 'gallery.loadDemo')}
              </button>}
              <button type="button" onClick={() => setModal('create')} className={primaryClass}>
                <Plus size={15} aria-hidden="true" />
                {t('gallery.newStudy')}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {dynamicStatuses.length > 0 && (
                <div className="flex min-w-0 flex-wrap items-center gap-1">
                  <button
                    type="button"
                    aria-pressed={filterStatus === null}
                    onClick={() => setFilterStatus(null)}
                    className={`rounded-(--cl-radius-control) px-2.5 py-1 text-(length:--cl-font-body) font-medium transition-colors ${focusClass} ${
                      filterStatus === null
                        ? 'bg-(--cl-hover) text-(color:--cl-text)'
                        : 'text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)'
                    }`}
                  >
                    {t('gallery.allStatuses')}
                  </button>
                  {dynamicStatuses.map((status) => {
                    const meta = getStatusMeta(status, t);
                    return (
                      <button
                        key={status}
                        type="button"
                        aria-pressed={filterStatus === status}
                        onClick={() => setFilterStatus(filterStatus === status ? null : status)}
                        className={`inline-flex max-w-full items-center gap-1.5 rounded-(--cl-radius-control) border px-2.5 py-1 text-(length:--cl-font-body) font-medium transition-colors ${focusClass} ${
                          filterStatus === status
                            ? 'border-(--cl-border-strong) bg-(--cl-hover) text-(color:--cl-text)'
                            : 'border-transparent text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)'
                        }`}
                      >
                        <span className={`size-1.5 shrink-0 rounded-full ${meta.dot}`} />
                        <span className="truncate">{meta.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              {totalPending > 0 && (
                <button type="button" onClick={() => setFilterPending(!filterPending)} aria-pressed={filterPending} className={`inline-flex min-h-8 items-center gap-1.5 rounded-(--cl-radius-control) border border-(--cl-danger)/25 px-2.5 text-(length:--cl-font-body) font-medium text-(color:--cl-danger-text) transition-colors hover:bg-(--cl-danger)/16 ${focusClass} ${filterPending ? 'bg-(--cl-danger)/16' : 'bg-(--cl-danger)/8'}`}>
                  <MessageSquare size={14} aria-hidden="true" />
                  {t('gallery.pendingFilter', { count: totalPending })}
                </button>
              )}
            </div>

            <div className="ml-auto flex items-center gap-2">
              <SelectField
                value={sort}
                onChange={setSort}
                options={sortOrder.map((choice) => ({ value: choice, label: t(sortOptions[choice]) }))}
                ariaLabel={t('gallery.sort')}
                align="right"
                tooltip={{ label: t('gallery.sort') }}
                triggerClassName={`${controlClass} inline-flex h-8 items-center gap-1.5 px-2 hover:bg-(--cl-hover)`}
                panelClassName="w-44"
              />
              <div className={`${controlClass} flex h-8 items-center gap-0.5 p-0.5`}>
                {([
                  { value: 'grid', label: 'gallery.grid', Icon: LayoutGrid },
                  { value: 'list', label: 'gallery.list', Icon: List },
                ] as const).map(({ value, label, Icon }) => (
                  <CanvasTooltip key={value} label={t(label)}>
                    <button type="button" onClick={() => changeLayout(value)} aria-label={t(label)} aria-pressed={layout === value} className={`grid h-full w-7 place-items-center rounded-(--cl-radius-control) transition-colors ${focusClass} ${layout === value ? 'bg-(--cl-hover) text-(color:--cl-text)' : 'text-(color:--cl-text-subtle) hover:text-(color:--cl-text)'}`}>
                      <Icon size={15} aria-hidden="true" />
                    </button>
                  </CanvasTooltip>
                ))}
              </div>
            </div>
          </div>
        </div>}

        {firstRun && (
          <section aria-labelledby="gallery-first-run" className="overflow-hidden rounded-(--cl-radius-panel) border border-(--cl-border) bg-(--cl-surface-solid) shadow-(--cl-shadow-small)">
            <div className="px-5 py-8 sm:px-9 sm:py-11">
              <h2 id="gallery-first-run" className="text-xl font-semibold tracking-tight sm:text-2xl">{t('gallery.onboardingTitle')}</h2>
              <p className="mt-2 text-(length:--cl-font-body) leading-relaxed text-(color:--cl-text-subtle)">{t('gallery.onboardingIntro')}</p>
              <div className="mt-5 flex flex-wrap gap-2">
                <button type="button" data-import-starter="true" className={primaryClass} disabled={loadingStarter} onClick={() => void loadStarter()}>
                  {t(loadingStarter ? 'gallery.importingStarter' : 'gallery.loadStarter')}
                </button>
                <button type="button" className={secondaryClass} onClick={() => setModal('create')}>{t('gallery.createBlank')}</button>
              </div>
            </div>
            <ol className="grid divide-y divide-(--cl-border) border-t border-(--cl-border) bg-(--cl-bg)/60 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {(['gallery.onboardingStart', 'gallery.onboardingCompare', 'gallery.onboardingConnect'] as const).map((step, index) => (
                <li key={step} className="flex items-start gap-2.5 px-5 py-3.5 text-(length:--cl-font-body) sm:px-6 sm:py-4">
                  <span aria-hidden="true" className="font-mono text-(color:--cl-text-subtle)">{index + 1}.</span>
                  <div>
                    <p>{t(step)}</p>
                    {step === 'gallery.onboardingConnect' && <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">
                      <code>pnpm lab:context</code>
                      <code>pnpm lab:inbox</code>
                    </div>}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}
        {!firstRun && (visible.length + visiblePatterns.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-(--cl-radius-panel) border border-dashed border-(--cl-border-strong) bg-(--cl-surface-solid) py-20 text-center">
            <p className="text-(length:--cl-font-title) font-medium text-(color:--cl-text)">{t('gallery.emptyTitle')}</p>
            <button type="button" onClick={resetFilters} className={`${secondaryClass} mt-3`}>
              {t('gallery.clearFilters')}
            </button>
          </div>
        ) : (
          <div className={list ? 'grid gap-1.5' : 'grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3'}>
            {visiblePatterns.map((pattern) => <article key={pattern.id}
              className={`group/card relative min-w-0 border border-(--cl-border) bg-(--cl-surface-solid) transition-colors hover:border-(--cl-border-strong) ${list ? 'grid gap-1.5 rounded-(--cl-radius-window) py-2 px-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-4' : 'flex flex-col justify-between rounded-(--cl-radius-panel) p-5'}`}>
              <div className="min-w-0"><p className="mb-2 text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">{locale === 'en' ? 'Pattern comparison' : '模式对照'}</p>
                <h2 className={`font-semibold tracking-tight ${list ? 'text-(length:--cl-font-title)' : 'text-(length:--cl-font-display)'}`}>
                  <a href={pattern.href} className="inline-flex items-center gap-1.5 after:absolute after:inset-0 after:rounded-[inherit] after:content-[''] hover:underline underline-offset-4"><span>{localized(pattern.title, locale)}</span><ArrowRight size={14} className="opacity-0 group-hover/card:opacity-100 group-focus-within/card:opacity-100" /></a>
                </h2><p className="mt-1 line-clamp-2 text-(length:--cl-font-body) text-(color:--cl-text-subtle)">{localized(pattern.question, locale)}</p>
              </div><div className={`text-(length:--cl-font-caption) text-(color:--cl-text-subtle) ${list ? '' : 'mt-5 border-t border-(--cl-border) pt-3'}`}>
                {locale === 'en' ? `${pattern.productCount} products · ${pattern.dimensions.length} dimensions` : `${pattern.productCount} 个产品 · ${pattern.dimensions.length} 个维度`}
              </div>
            </article>)}
            {visible.map(({ study, pending }) => {
              const { manifest, callouts } = study;
              const kind = manifest.kind || 'study';
              const status = getStatusMeta(manifest.status, t);

              return (
                <article
                  key={manifest.slug}
                  className={`group/card relative min-w-0 border border-(--cl-border) bg-(--cl-surface-solid) transition-colors hover:border-(--cl-border-strong) ${list ? 'grid gap-1.5 rounded-(--cl-radius-window) py-2 pr-12 pl-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-4' : 'flex flex-col justify-between rounded-(--cl-radius-panel) p-5'}`}
                >
                  {list && <CanvasTooltip label={t('studyModal.edit')}>
                    <button type="button" onClick={() => setModal(study)} aria-label={t('studyModal.edit')}
                      className={`absolute top-1/2 right-2 z-10 -translate-y-1/2 opacity-0 transition-opacity group-hover/card:opacity-100 group-focus-within/card:opacity-100 pointer-coarse:opacity-100 ${utilityClass}`}>
                      <Pencil size={15} aria-hidden="true" />
                    </button>
                  </CanvasTooltip>}
                  <div className={list ? 'flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1' : 'min-w-0'}>
                    <div className={`flex items-center gap-2 ${list ? 'order-2 flex-wrap' : 'mb-3 justify-between'}`}>
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                        {status.label && (
                          <span className="inline-flex max-w-full items-center gap-1.5 text-(length:--cl-font-caption) font-medium text-(color:--cl-text-subtle)">
                            <span className={`size-1.5 shrink-0 rounded-full ${status.dot}`} />
                            <span className="truncate">{status.label}</span>
                          </span>
                        )}
                        {manifest.version && (
                          <span className="max-w-full truncate font-mono text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">
                            {manifest.version}
                          </span>
                        )}
                      </div>
                      <div className="relative flex h-6 shrink-0 items-center justify-end">
                        <span className={`max-w-full truncate text-(length:--cl-font-caption) text-(color:--cl-text-muted) ${list ? '' : 'transition-opacity group-hover/card:opacity-0 group-focus-within/card:opacity-0 pointer-coarse:hidden'}`}>
                          {kind === 'upgrade' ? t('gallery.upgradeBadge') : t('studyModal.study')}
                        </span>
                        {!list && <CanvasTooltip label={t('studyModal.edit')}>
                          <button type="button" onClick={() => setModal(study)} aria-label={t('studyModal.edit')}
                            className={`absolute right-0 z-10 grid size-6 place-items-center rounded-(--cl-radius-control) text-(color:--cl-text-subtle) opacity-0 transition-all hover:bg-(--cl-hover) hover:text-(color:--cl-text) group-hover/card:opacity-100 group-focus-within/card:opacity-100 pointer-coarse:static pointer-coarse:opacity-100 ${focusClass}`}>
                            <Pencil size={14} aria-hidden="true" />
                          </button>
                        </CanvasTooltip>}
                      </div>
                    </div>

                    <h2 className={`min-w-0 font-semibold tracking-tight text-(color:--cl-text) ${list ? 'text-(length:--cl-font-title)' : 'text-(length:--cl-font-display)'}`}>
                      <button type="button" onClick={() => onOpenStudy(manifest.slug)} className="inline-flex max-w-full items-center gap-1.5 text-left after:absolute after:inset-0 after:rounded-[inherit] after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-(--cl-accent)">
                        <span className={`decoration-1 underline-offset-4 decoration-(--cl-border-strong) group-hover/card:underline group-focus-within/card:underline ${list ? 'truncate' : 'wrap-anywhere'}`}>
                          {manifest.title}
                        </span>
                        <ArrowRight size={14} aria-hidden="true" className="shrink-0 -translate-x-1 text-(color:--cl-text-subtle) opacity-0 transition-all group-hover/card:translate-x-0 group-hover/card:opacity-100 group-focus-within/card:translate-x-0 group-focus-within/card:opacity-100" />
                      </button>
                    </h2>
                    {manifest.subtitle && (
                      <p className={`text-(length:--cl-font-body) text-(color:--cl-text-subtle) ${list ? 'order-3 w-full truncate' : 'mt-1 line-clamp-2 wrap-anywhere leading-relaxed'}`}>
                        {manifest.subtitle}
                      </p>
                    )}

                    {!list && Boolean(manifest.tags?.length) && <div className="mt-3 flex flex-wrap gap-x-2 gap-y-1">
                      {manifest.tags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="max-w-full truncate text-(length:--cl-font-caption) text-(color:--cl-text-muted) not-first:before:mr-2 not-first:before:text-(color:--cl-border-strong) not-first:before:content-['/']"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>}
                  </div>

                  <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-(length:--cl-font-caption) text-(color:--cl-text-subtle) ${list ? 'md:justify-end' : 'mt-5 border-t border-(--cl-border) pt-3'}`}>
                    {documents.includes(manifest.slug) && <a className={`relative z-10 underline underline-offset-3 ${focusClass}`}
                      href={teardownHref(manifest.slug)}>{reviewCopy[locale].read}</a>}
                    <CanvasTooltip label={t('gallery.metricViews', { count: manifest.views.length })}>
                      <span className="relative z-10 inline-flex items-center gap-1 tabular-nums">
                        <Layers size={13} aria-hidden="true" />
                        {manifest.views.length}
                      </span>
                    </CanvasTooltip>
                    <CanvasTooltip label={t('gallery.metricCallouts', { count: callouts.length })}>
                      <span className="relative z-10 inline-flex items-center gap-1 tabular-nums">
                        <Bookmark size={13} aria-hidden="true" />
                        {callouts.length}
                      </span>
                    </CanvasTooltip>
                    {pending > 0 && (
                      <CanvasTooltip label={t('gallery.metricPending', { count: pending })}>
                        <span className="relative z-10 inline-flex items-center gap-1 font-medium text-(color:--cl-danger-text) tabular-nums">
                          <MessageSquare size={13} aria-hidden="true" />
                          {pending}
                        </span>
                      </CanvasTooltip>
                    )}
                    {manifest.updatedAt && <time className="ml-auto tabular-nums" dateTime={manifest.updatedAt}>{manifest.updatedAt}</time>}
                  </div>
                </article>
              );
            })}
          </div>
        ))}
        {diagnostics.length > 0 && <details className="mt-5 border-t border-(--cl-border) pt-3 text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">
          <summary className="cursor-pointer">{locale === 'en' ? 'Source diagnostics' : '来源文件诊断'} ({diagnostics.length})</summary>
          <ul className="mt-2 space-y-1">{diagnostics.map(({ path, message }, index) => <li key={`${path}:${index}`}><code>{path}</code> · {message}</li>)}</ul>
        </details>}
      </main>
      {guideOpen && <QuickGuideModal onClose={() => setGuideOpen(false)} />}
      {modal === 'create' && <StudyModal mode="create" onClose={() => setModal(null)} onComplete={completeMutation} />}
      {modal && modal !== 'create' && <StudyModal mode="edit" manifest={modal.manifest} onClose={() => setModal(null)} onComplete={completeMutation} />}
    </div>
  );
}
