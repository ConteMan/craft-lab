import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  GitBranch,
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
  Terminal,
  Wrench,
  X,
} from 'lucide-react';
import type { LoadedStudy, StudyKind } from '../types';
import { useI18n } from '../lib/i18n';
import { getStatusMeta, normalizeStatus } from '../lib/status';
import { useShellTheme } from '../lib/theme';
import { BrandLogo } from './BrandLogo';
import { LocaleToggle } from './LocaleToggle';
import { StudyModal, type StudyNotice } from './StudyModal';

type GalleryLayout = 'grid' | 'list';
type GallerySort = 'recent' | 'pending' | 'name';
const LAYOUT_KEY = 'craft-lab-gallery-layout';
const NOTICE_KEY = 'craft-lab-gallery-notice';
const focusClass = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--cl-accent)';
const controlClass = `rounded-(--cl-radius-control) border border-(--cl-border-strong) bg-(--cl-surface-solid) text-(length:--cl-font-body) text-(color:--cl-text) ${focusClass}`;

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
  onOpenStudy: (slug: string) => void;
}

export function Gallery({ studies, onOpenStudy }: GalleryProps) {
  const { t, locale } = useI18n();
  const [filterKind, setFilterKind] = useState<'all' | StudyKind>('all');
  const [filterStatus, setFilterStatus] = useState<string | null>(null);
  const [filterPending, setFilterPending] = useState(false);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<GallerySort>('recent');
  const [layout, setLayout] = useState(readLayout);
  const [modal, setModal] = useState<'create' | LoadedStudy | null>(null);
  const [notice, setNotice] = useState(readNotice);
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
    const handleKey = (event: KeyboardEvent) => {
      if (modal || event.defaultPrevented || event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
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
  }, [modal, query]);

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

  const studyCount = studies.filter((s) => (s.manifest.kind || 'study') === 'study').length;
  const upgradeCount = studies.filter((s) => s.manifest.kind === 'upgrade').length;
  const list = layout === 'list';
  const hasFilters = Boolean(query.trim()) || filterKind !== 'all' || filterStatus !== null || filterPending;

  return (
    <div className="flex min-h-screen flex-col bg-(--cl-bg) text-(color:--cl-text)">
      <header className="sticky top-0 z-20 border-b border-(--cl-border) bg-(--cl-bg)/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-6 py-4">
          <div className="min-w-0">
            <h1 className="flex items-center gap-[10px] text-(length:--cl-font-title) font-semibold tracking-tight text-(color:--cl-text)">
              <BrandLogo size={26} className="shrink-0" />
              {t('gallery.title')}
            </h1>
            <p className="text-(length:--cl-font-body) text-(color:--cl-text-subtle)">
              {t('gallery.subtitle')}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2 text-(length:--cl-font-body) sm:gap-3">
            <div className="hidden items-center gap-1.5 rounded-(--cl-radius-control) border border-(--cl-border) bg-(--cl-surface-solid) px-2.5 py-1.5 font-mono text-(length:--cl-font-caption) text-(color:--cl-text-subtle) md:flex">
              <Terminal className="h-3.5 w-3.5 text-(color:--cl-text-subtle)" />
              <span>{t('gallery.cliHint')}</span>
            </div>
            <button
              type="button"
              onClick={cycleTheme}
              aria-label={themeLabel}
              title={themeLabel}
              className="inline-flex size-8 items-center justify-center rounded-(--cl-radius-control) border border-(--cl-border) bg-(--cl-surface) text-(color:--cl-text-subtle) transition-colors hover:bg-(--cl-hover) hover:text-(color:--cl-text) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--cl-accent)"
            >
              <ThemeIcon size={15} strokeWidth={1.75} aria-hidden="true" />
            </button>
            <LocaleToggle className="h-8" />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {notice && (
          <p role="status" className="mb-4 flex items-center gap-2 text-(length:--cl-font-body) font-medium text-(color:--cl-success-text)">
            <Check size={15} aria-hidden="true" />
            {t(notice)}
          </p>
        )}
        <div className="mb-5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-1 rounded-(--cl-radius-window) border border-(--cl-border) bg-(--cl-surface-solid) p-1 shadow-(--cl-shadow-small)">
              {[
                { id: 'all' as const, label: t('gallery.allCount', { count: studies.length }) },
                { id: 'study' as const, label: t('gallery.studyCount', { count: studyCount }) },
                { id: 'upgrade' as const, label: t('gallery.upgradeCount', { count: upgradeCount }) },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={filterKind === tab.id}
                  onClick={() => {
                    setFilterKind(tab.id);
                    setFilterStatus(null);
                  }}
                  className={`min-h-7 rounded-(--cl-radius-control) px-2 py-1 text-(length:--cl-font-body) font-medium transition-colors sm:px-3 ${focusClass} ${
                    filterKind === tab.id
                      ? 'bg-(--cl-inverse) text-(color:--cl-inverse-text) shadow-(--cl-shadow-small)'
                      : 'text-(color:--cl-text-subtle) hover:text-(color:--cl-text)'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-1 flex-wrap items-center gap-2 sm:flex-initial sm:justify-end">
              <div className="relative min-w-36 flex-1 sm:w-52 sm:flex-initial">
                <Search size={15} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-(color:--cl-text-subtle)" />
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
                  <button type="button" onClick={() => { setQuery(''); searchRef.current?.focus(); }} aria-label={t('gallery.clearSearch')} className={`absolute inset-y-0 right-0 grid w-8 place-items-center rounded-(--cl-radius-control) text-(color:--cl-text-subtle) hover:text-(color:--cl-text) ${focusClass}`}>
                    <X size={14} aria-hidden="true" />
                  </button>
                )}
              </div>
              <button type="button" onClick={() => setModal('create')} className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-(--cl-radius-control) bg-(--cl-inverse) px-3 text-(length:--cl-font-body) font-medium text-(color:--cl-inverse-text) transition-opacity hover:opacity-90 ${focusClass}`}>
                <Plus size={15} aria-hidden="true" />
                {t('studyModal.create')}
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
                            ? meta.badge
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
              <select aria-label={t('gallery.sort')} value={sort} onChange={(event) => setSort(event.target.value as GallerySort)} className={`${controlClass} h-8 px-2`}>
                <option value="recent">{t('gallery.sortRecent')}</option>
                <option value="pending">{t('gallery.sortPending')}</option>
                <option value="name">{t('gallery.sortName')}</option>
              </select>
              <div className={`${controlClass} flex h-8 items-center gap-0.5 p-0.5`}>
                {([
                  { value: 'grid', label: 'gallery.grid', Icon: LayoutGrid },
                  { value: 'list', label: 'gallery.list', Icon: List },
                ] as const).map(({ value, label, Icon }) => (
                  <button key={value} type="button" onClick={() => changeLayout(value)} title={t(label)} aria-label={t(label)} aria-pressed={layout === value} className={`grid h-full w-7 place-items-center rounded-(--cl-radius-control) transition-colors ${focusClass} ${layout === value ? 'bg-(--cl-hover) text-(color:--cl-text)' : 'text-(color:--cl-text-subtle) hover:text-(color:--cl-text)'}`}>
                    <Icon size={15} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {visible.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-(--cl-radius-panel) border border-dashed border-(--cl-border-strong) bg-(--cl-surface-solid) py-20 text-center">
            <p className="text-(length:--cl-font-title) font-medium text-(color:--cl-text)">{t(hasFilters ? 'gallery.emptyTitle' : 'gallery.noProjects')}</p>
            <button type="button" onClick={hasFilters ? resetFilters : () => setModal('create')} className={`${controlClass} mt-3 px-3 py-1.5 hover:bg-(--cl-hover)`}>
              {t(hasFilters ? 'gallery.clearFilters' : 'studyModal.create')}
            </button>
          </div>
        ) : (
          <div className={list ? 'grid gap-1.5' : 'grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3'}>
            {visible.map(({ study, pending }) => {
              const { manifest, callouts } = study;
              const kind = manifest.kind || 'study';
              const status = getStatusMeta(manifest.status, t);

              return (
                <article
                  key={manifest.slug}
                  className={`relative min-w-0 border border-(--cl-border) bg-(--cl-surface-solid) transition-colors hover:border-(--cl-border-strong) ${list ? 'grid gap-1.5 rounded-(--cl-radius-window) py-2 pr-12 pl-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-4' : 'flex flex-col justify-between rounded-(--cl-radius-panel) p-5 shadow-(--cl-shadow-small)'}`}
                >
                  <button type="button" onClick={(event) => { event.stopPropagation(); setModal(study); }} aria-label={t('studyModal.edit')} title={t('studyModal.edit')} className={`absolute top-2 right-2 z-10 grid size-8 place-items-center rounded-(--cl-radius-control) text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text) ${focusClass}`}>
                    <Pencil size={15} aria-hidden="true" />
                  </button>
                  <div className={list ? 'flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1' : 'min-w-0'}>
                    <div className={`flex flex-wrap items-center gap-2 ${list ? 'order-2' : 'mb-3 justify-between pr-7'}`}>
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                        {status.label && (
                          <span className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-2 py-0.5 text-(length:--cl-font-caption) font-medium ${status.badge}`}>
                            <span className={`size-1.5 shrink-0 rounded-full ${status.dot}`} />
                            <span className="truncate">{status.label}</span>
                          </span>
                        )}
                        {manifest.version && (
                          <span className="max-w-full truncate rounded-(--cl-radius-control) bg-(--cl-hover) px-1.5 py-0.5 font-mono text-(length:--cl-font-caption) font-medium text-(color:--cl-text-subtle)">
                            {manifest.version}
                          </span>
                        )}
                      </div>
                      {(kind === 'upgrade' || manifest.category) && <span
                        className={`inline-flex max-w-full items-center gap-1 rounded-(--cl-radius-control) px-2 py-0.5 text-(length:--cl-font-caption) font-medium ${
                          kind === 'upgrade'
                            ? 'bg-(--cl-accent-soft) text-(color:--cl-accent-text)'
                            : 'bg-(--cl-hover) text-(color:--cl-text-subtle)'
                        }`}
                      >
                        {kind === 'upgrade' && <Wrench className="h-2.5 w-2.5" />}
                        <span className="truncate">{kind === 'upgrade' ? t('gallery.upgradeBadge') : manifest.category}</span>
                      </span>}
                    </div>

                    <h2 className={`min-w-0 font-semibold tracking-tight text-(color:--cl-text) ${list ? 'text-(length:--cl-font-title)' : 'text-(length:--cl-font-display)'}`}>
                      <button type="button" onClick={() => onOpenStudy(manifest.slug)} className="flex max-w-full items-start gap-2 text-left transition-colors after:absolute after:inset-0 after:rounded-[inherit] after:content-[''] hover:text-(color:--cl-accent-text) focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-(--cl-accent)">
                        <span className={list ? 'truncate' : 'wrap-anywhere'}>
                          {manifest.title}
                        </span>
                        <ArrowUpRight size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-(color:--cl-text-subtle)" />
                      </button>
                    </h2>
                    {manifest.subtitle && (
                      <p className={`text-(length:--cl-font-body) text-(color:--cl-text-subtle) ${list ? 'order-3 w-full truncate' : 'mt-1 line-clamp-2 wrap-anywhere leading-relaxed'}`}>
                        {manifest.subtitle}
                      </p>
                    )}

                    {!list && manifest.sourceRepo && (
                      <div className="mt-2.5 inline-flex max-w-full items-center gap-1 rounded-(--cl-radius-control) bg-(--cl-bg) px-2 py-0.5 font-mono text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">
                        <GitBranch size={12} aria-hidden="true" className="shrink-0" />
                        <span className="truncate">{manifest.sourceRepo}</span>
                      </div>
                    )}

                    {!list && Boolean(manifest.tags?.length) && <div className="mt-3 flex flex-wrap gap-1.5">
                      {manifest.tags.slice(0, 4).map((tag) => (
                        <span
                          key={tag}
                          className="max-w-full truncate rounded-(--cl-radius-control) border border-(--cl-border) bg-(--cl-bg) px-2 py-0.5 text-(length:--cl-font-caption) text-(color:--cl-text-subtle)"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>}
                  </div>

                  <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-(length:--cl-font-body) text-(color:--cl-text-subtle) ${list ? 'md:justify-end' : 'mt-5 justify-between border-t border-(--cl-border) pt-3'}`}>
                    <span className="inline-flex items-center gap-1">
                      <Layers size={14} aria-hidden="true" />
                      {t('gallery.cardMeta', { views: manifest.views.length, callouts: callouts.length })}
                    </span>
                    {pending > 0 && (
                      <span className="font-medium text-(color:--cl-danger-text)">
                        {t('gallery.cardPending', { count: pending })}
                      </span>
                    )}
                    <span className="font-mono text-(length:--cl-font-caption)">{manifest.updatedAt}</span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
      <footer className="px-6 pb-4 text-center text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">
        {t('gallery.footer', { version: __CRAFT_LAB_VERSION__, commit: __CRAFT_LAB_COMMIT__ })}
      </footer>
      {modal === 'create' && <StudyModal mode="create" onClose={() => setModal(null)} onComplete={completeMutation} />}
      {modal && modal !== 'create' && <StudyModal mode="edit" manifest={modal.manifest} onClose={() => setModal(null)} onComplete={completeMutation} />}
    </div>
  );
}
