import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  GitBranch,
  Layers,
  MessageSquare,
  Monitor,
  Moon,
  Sun,
  Terminal,
  Wrench,
} from 'lucide-react';
import type { LoadedStudy, StudyKind } from '../types';
import { useI18n } from '../lib/i18n';
import { getStatusMeta, normalizeStatus } from '../lib/status';
import { useShellTheme } from '../lib/theme';
import { BrandLogo } from './BrandLogo';
import { LocaleToggle } from './LocaleToggle';

interface GalleryProps {
  studies: LoadedStudy[];
  onOpenStudy: (slug: string) => void;
}

export function Gallery({ studies, onOpenStudy }: GalleryProps) {
  const { t } = useI18n();
  const [filterKind, setFilterKind] = useState<'all' | StudyKind>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const { mode, resolved, cycleTheme } = useShellTheme();
  const ThemeIcon = mode === 'system' ? Monitor : mode === 'light' ? Sun : Moon;
  const themeName = t(resolved === 'dark' ? 'stage.themeDark' : 'stage.themeLight');
  const themeLabel = t(mode === 'system' ? 'gallery.themeSystem' : 'gallery.themeExplicit', { theme: themeName });

  const totalPending = studies.reduce(
    (sum, s) => sum + s.initialAnnotations.filter((a) => a.status === 'pending').length,
    0
  );

  // Dynamically collect all statuses actually present in studies
  const dynamicStatuses = useMemo(() => {
    const set = new Set<string>();
    for (const s of studies) {
      if (filterKind !== 'all' && (s.manifest.kind || 'study') !== filterKind) continue;
      set.add(normalizeStatus(s.manifest.status));
    }
    return Array.from(set);
  }, [studies, filterKind]);

  const visible = studies.filter((s) => {
    const kind = s.manifest.kind || 'study';
    const matchKind = filterKind === 'all' || kind === filterKind;
    const matchStatus =
      filterStatus === 'all' || normalizeStatus(s.manifest.status) === filterStatus;
    return matchKind && matchStatus;
  });

  const studyCount = studies.filter((s) => (s.manifest.kind || 'study') === 'study').length;
  const upgradeCount = studies.filter((s) => s.manifest.kind === 'upgrade').length;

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
            {totalPending > 0 && (
              <div className="flex items-center gap-1.5 rounded-(--cl-radius-control) border border-(--cl-danger)/20 bg-(--cl-danger)/8 px-2.5 py-1.5 text-(length:--cl-font-body) font-medium text-(color:--cl-danger-text)">
                <MessageSquare className="h-3.5 w-3.5" />
                <span className="sm:hidden" aria-hidden="true">{totalPending}</span>
                <span className="sr-only sm:not-sr-only">{t('gallery.pendingCount', { count: totalPending })}</span>
              </div>
            )}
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

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Kind switcher */}
            <div className="flex items-center gap-1 rounded-(--cl-radius-window) border border-(--cl-border) bg-(--cl-surface-solid) p-1 shadow-(--cl-shadow-small)">
              {[
                { id: 'all' as const, label: t('gallery.allCount', { count: studies.length }) },
                { id: 'study' as const, label: t('gallery.studyCount', { count: studyCount }) },
                { id: 'upgrade' as const, label: t('gallery.upgradeCount', { count: upgradeCount }) },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setFilterKind(tab.id);
                    setFilterStatus('all');
                  }}
                  className={`rounded-(--cl-radius-control) px-3 py-1 text-(length:--cl-font-body) font-medium transition ${
                    filterKind === tab.id
                      ? 'bg-(--cl-inverse) text-(color:--cl-inverse-text) shadow-(--cl-shadow-small)'
                      : 'text-(color:--cl-text-subtle) hover:text-(color:--cl-text)'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Dynamic status pills */}
            {dynamicStatuses.length > 0 && (
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => setFilterStatus('all')}
                  className={`rounded-(--cl-radius-control) px-2.5 py-1 text-(length:--cl-font-body) font-medium transition ${
                    filterStatus === 'all'
                      ? 'bg-(--cl-hover) text-(color:--cl-text)'
                      : 'text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)'
                  }`}
                >
                  {t('gallery.allStatuses')}
                </button>
                {dynamicStatuses.map((st) => {
                  const meta = getStatusMeta(st, t);
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setFilterStatus(filterStatus === st ? 'all' : st)}
                      className={`inline-flex items-center gap-1.5 rounded-(--cl-radius-control) border px-2.5 py-1 text-(length:--cl-font-body) font-medium transition ${
                        filterStatus === st
                          ? meta.badge
                          : 'border-transparent text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)'
                      }`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                      <span>{meta.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <span className="text-(length:--cl-font-body) text-(color:--cl-text-subtle)">
            {t('gallery.agentHint')}
          </span>
        </div>

        {visible.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-(--cl-radius-panel) border border-dashed border-(--cl-border-strong) bg-(--cl-surface-solid) py-20 text-center">
            <p className="text-(length:--cl-font-title) font-medium text-(color:--cl-text)">{t('gallery.emptyTitle')}</p>
            <p className="mt-1 font-mono text-(length:--cl-font-body) text-(color:--cl-text-subtle)">
              {t('gallery.emptyHint')}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {visible.map((study) => {
              const { manifest, callouts, initialAnnotations } = study;
              const kind = manifest.kind || 'study';
              const status = getStatusMeta(manifest.status, t);
              const pendingCount = initialAnnotations.filter((a) => a.status === 'pending').length;

              return (
                <button
                  key={manifest.slug}
                  type="button"
                  onClick={() => onOpenStudy(manifest.slug)}
                  className="group flex flex-col justify-between rounded-(--cl-radius-panel) border border-(--cl-border) bg-(--cl-surface-solid) p-5 text-left shadow-(--cl-shadow-small) transition-all duration-150 hover:-translate-y-0.5 hover:border-(--cl-border-strong) hover:shadow-(--cl-shadow-float)"
                >
                  <div>
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-(length:--cl-font-caption) font-medium ${status.badge}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
                          {status.label}
                        </span>
                        {manifest.version && (
                          <span className="rounded-md bg-(--cl-hover) px-1.5 py-0.5 font-mono text-(length:--cl-font-caption) font-medium text-(color:--cl-text-subtle)">
                            {manifest.version}
                          </span>
                        )}
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-(length:--cl-font-caption) font-medium ${
                          kind === 'upgrade'
                            ? 'bg-(--cl-accent-soft) text-(color:--cl-accent-text)'
                            : 'bg-(--cl-hover) text-(color:--cl-text-subtle)'
                        }`}
                      >
                        {kind === 'upgrade' && <Wrench className="h-2.5 w-2.5" />}
                        {kind === 'upgrade' ? t('gallery.upgradeBadge') : manifest.category}
                      </span>
                    </div>

                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-(length:--cl-font-display) font-semibold tracking-tight text-(color:--cl-text) group-hover:text-(color:--cl-accent-text)">
                        {manifest.title}
                      </h2>
                      <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-(color:--cl-text-subtle) transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-(color:--cl-accent-text)" />
                    </div>
                    <p className="mt-1 line-clamp-2 text-(length:--cl-font-body) leading-relaxed text-(color:--cl-text-subtle)">
                      {manifest.subtitle}
                    </p>

                    {manifest.sourceRepo && (
                      <div className="mt-2.5 inline-flex items-center gap-1 rounded-md bg-(--cl-bg) px-2 py-0.5 font-mono text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">
                        <GitBranch className="h-3 w-3 text-(color:--cl-text-subtle)" />
                        <span>{manifest.sourceRepo}</span>
                      </div>
                    )}

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {manifest.tags.slice(0, 4).map((t) => (
                        <span
                          key={t}
                          className="rounded-md border border-(--cl-border) bg-(--cl-bg) px-2 py-0.5 text-(length:--cl-font-caption) text-(color:--cl-text-subtle)"
                        >
                          #{t}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-(--cl-border) pt-3 text-(length:--cl-font-body) text-(color:--cl-text-subtle)">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Layers className="h-3.5 w-3.5" />
                        {t('gallery.cardMeta', { views: manifest.views.length, callouts: callouts.length })}
                      </span>
                      {pendingCount > 0 && (
                        <span className="font-medium text-(color:--cl-danger-text)">
                          {t('gallery.cardPending', { count: pendingCount })}
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-(length:--cl-font-caption)">{manifest.updatedAt}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </main>
      <footer className="px-6 pb-4 text-center text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">
        {t('gallery.footer', { version: __CRAFT_LAB_VERSION__, commit: __CRAFT_LAB_COMMIT__ })}
      </footer>
    </div>
  );
}
