import { useMemo, useState, type ReactNode } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  ClipboardCheck,
  Crosshair,
  Palette,
  Pencil,
  Search,
  X,
} from 'lucide-react';
import { useI18n } from '../lib/i18n';
import type { CalloutItem, StudyDesignSystem } from '../types';
import { CanvasTooltip } from './CanvasTooltip';
import { reviewCopy } from './review-copy';

export type SpecDocTab = 'teardown' | 'callouts' | 'system' | 'verify';

interface SpecDocDrawerProps {
  open: boolean;
  onClose: () => void;
  studyTitle: string;
  reader?: ReactNode;
  tab: SpecDocTab;
  onTabChange: (tab: SpecDocTab) => void;
  verify: ReactNode;
  verifyCount: number;
  callouts: CalloutItem[];
  designSystem?: StudyDesignSystem;
  onFocusCallout: (item: CalloutItem) => void;
  onUpdateCallout: (id: string, patch: { title: string; note: string }) => Promise<boolean>;
}

export function SpecDocDrawer({
  open,
  onClose,
  studyTitle,
  reader, tab, onTabChange: setTab, verify, verifyCount,
  callouts,
  designSystem,
  onFocusCallout,
  onUpdateCallout,
}: SpecDocDrawerProps) {
  const { t, locale } = useI18n();
  const [query, setQuery] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftNote, setDraftNote] = useState('');
  const [saving, setSaving] = useState(false);

  const groupedCallouts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? callouts.filter(
          (c) =>
            c.title.toLowerCase().includes(q) ||
            c.note.toLowerCase().includes(q) ||
            (c.layerLabel || c.layer).toLowerCase().includes(q)
        )
      : callouts;

    const map = new Map<string, { label: string; items: CalloutItem[] }>();
    for (const c of filtered) {
      const key = c.layer;
      if (!map.has(key)) {
        map.set(key, { label: c.layerLabel || c.layer, items: [] });
      }
      map.get(key)!.items.push(c);
    }
    return Array.from(map.values());
  }, [callouts, query]);

  if (!open) return null;

  const copyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1400);
  };

  const copyAllMarkdown = () => {
    const lines: string[] = [t('doc.markdownHeading', { title: studyTitle }), ''];
    for (const group of groupedCallouts) {
      lines.push(`## ${group.label}`, '');
      for (const item of group.items) {
        lines.push(`- ${t('doc.markdownItem', { title: item.title, note: item.note })}`);
      }
      lines.push('');
    }
    copyText('all-md', lines.join('\n'));
  };

  const handleSave = async () => {
    if (!editingId || !draftTitle.trim()) return;
    setSaving(true);
    try {
      const saved = await onUpdateCallout(editingId, {
        title: draftTitle.trim(),
        note: draftNote.trim(),
      });
      if (saved) setEditingId(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <aside
      data-floating-ui="true"
      className="flex min-h-0 flex-1 flex-col bg-(--cl-surface-solid)"
    >
      {/* Header + Tabs */}
      <div className="flex items-center justify-between gap-1 border-b border-(--cl-border) px-2 py-2 sm:px-3">
        <div
          className="flex min-w-0 flex-wrap items-center gap-0.5 rounded-(--cl-radius-control) p-0.5 text-xs font-medium bg-(--cl-hover)"
        >
          {reader && <button type="button" aria-pressed={tab === 'teardown'} onClick={() => setTab('teardown')} className={`rounded-md px-2 py-1 ${tab === 'teardown' ? 'bg-(--cl-surface-solid) shadow-(--cl-shadow-small)' : 'text-(color:--cl-text-subtle)'}`}>{reviewCopy[locale].read}</button>}
          <button
            type="button"
            aria-pressed={tab === 'callouts'}
            onClick={() => setTab('callouts')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 transition ${
              tab === 'callouts'
                ? 'bg-(--cl-surface-solid) text-(color:--cl-text) shadow-(--cl-shadow-small)'
                : 'text-(color:--cl-text-subtle) hover:text-(color:--cl-text)'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>{t('doc.calloutsTab', { count: callouts.length })}</span>
          </button>
          <button
            type="button"
            aria-pressed={tab === 'system'}
            onClick={() => setTab('system')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 transition ${
              tab === 'system'
                ? 'bg-(--cl-surface-solid) text-(color:--cl-text) shadow-(--cl-shadow-small)'
                : 'text-(color:--cl-text-subtle) hover:text-(color:--cl-text)'
            }`}
          >
            <Palette className="h-3.5 w-3.5" />
            <span>{t('doc.systemTab')}</span>
          </button>
          <button type="button" aria-pressed={tab === 'verify'} onClick={() => setTab('verify')}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 ${tab === 'verify' ? 'bg-(--cl-surface-solid) shadow-(--cl-shadow-small)' : 'text-(color:--cl-text-subtle) hover:text-(color:--cl-text)'}`}>
            <ClipboardCheck className="size-3.5" aria-hidden="true" />
            {t('verify.tab')}<span className="font-mono tabular-nums">{verifyCount}</span>
          </button>
        </div>

        <CanvasTooltip label={t('app.close')}><button
          type="button"
          onClick={onClose}
          aria-label={t('app.close')}
          className="rounded-md p-1 text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)"
        >
          <X className="h-4 w-4" />
        </button></CanvasTooltip>
      </div>

      {reader && <div hidden={tab !== 'teardown'} className="research-reader-scroll min-h-0 flex-1 overflow-auto">{reader}</div>}
      {tab === 'verify' && verify}
      {/* Tab 1: All Callouts Document View */}
      {tab === 'callouts' && (
        <>
          <div className="flex items-center gap-2 border-b border-(--cl-border) px-4 py-2.5">
            <div
              className="flex flex-1 items-center gap-1.5 rounded-(--cl-radius-control) border border-(--cl-border-strong) bg-(--cl-bg) px-2.5 py-1 text-(length:--cl-font-body) focus-within:border-(--cl-accent)"
            >
              <Search className="h-3.5 w-3.5 text-(color:--cl-text-subtle)" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('doc.searchPlaceholder')}
                className="w-full bg-transparent text-(length:--cl-font-body) outline-none placeholder:text-(color:--cl-text-subtle)"
              />
            </div>
            <button
              type="button"
              onClick={copyAllMarkdown}
              className="inline-flex shrink-0 items-center gap-1 rounded-(--cl-radius-control) border px-2.5 py-1 text-(length:--cl-font-caption) font-medium transition border-(--cl-border) hover:bg-(--cl-hover)"
              aria-label={t('doc.copyAllTitle')}
            >
              {copiedKey === 'all-md' ? (
                <>
                  <Check className="h-3 w-3 text-(color:--cl-success-text)" />
                  <span>{t('doc.copied')}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>{t('doc.copyMarkdown')}</span>
                </>
              )}
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto px-4 py-3.5">
            {groupedCallouts.length === 0 ? (
              <div className="py-12 text-center text-(length:--cl-font-body) text-(color:--cl-text-subtle)">
                {t('doc.noMatches')}
              </div>
            ) : (
              groupedCallouts.map((group) => (
                <section key={group.label} className="space-y-2">
                  <h3 className="flex items-center gap-2 text-(length:--cl-font-caption) font-semibold uppercase tracking-wider text-(color:--cl-text-subtle)">
                    <span>{group.label}</span>
                    <span className="h-px flex-1 bg-(--cl-border-strong)" />
                  </h3>

                  {group.items.map((item) => {
                    const isEditing = editingId === item.id;
                    const color = item.accent || 'var(--cl-text-muted)';

                    return (
                      <div
                        key={item.id}
                        className="rounded-(--cl-radius-window) border p-3 transition border-(--cl-border) bg-(--cl-bg) hover:border-(--cl-border-strong)"
                      >
                        {isEditing ? (
                          <div className="space-y-2">
                            <input
                              autoFocus
                              type="text"
                              aria-label={t('callout.titleField')}
                              value={draftTitle}
                              onChange={(e) => setDraftTitle(e.target.value)}
                              className="w-full rounded-md border px-2 py-1 text-(length:--cl-font-body) font-semibold outline-none border-(--cl-border-strong) bg-(--cl-surface-solid) focus:border-(--cl-accent)"
                            />
                            <textarea
                              rows={3}
                              aria-label={t('callout.noteField')}
                              value={draftNote}
                              onChange={(e) => setDraftNote(e.target.value)}
                              className="w-full resize-none rounded-md border px-2 py-1 text-(length:--cl-font-body) leading-relaxed outline-none border-(--cl-border-strong) bg-(--cl-surface-solid) focus:border-(--cl-accent)"
                            />
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="rounded px-2 py-0.5 text-(length:--cl-font-caption) text-(color:--cl-text-subtle) hover:bg-(--cl-hover)"
                              >
                                {t('doc.cancel')}
                              </button>
                              <button
                                type="button"
                                disabled={saving || !draftTitle.trim()}
                                onClick={() => void handleSave()}
                                className="rounded bg-(--cl-inverse) px-2.5 py-0.5 text-(length:--cl-font-caption) font-medium text-(color:--cl-inverse-text)"
                              >
                                {t(saving ? 'doc.saving' : 'doc.save')}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="mb-1 flex items-start justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="h-2 w-2 shrink-0 rounded-full"
                                  style={{ backgroundColor: color }}
                                />
                                <span className="select-text text-(length:--cl-font-body) font-semibold leading-snug">
                                  {item.title}
                                </span>
                              </div>
                              <div className="flex shrink-0 items-center gap-0.5">
                                <CanvasTooltip label={t('doc.focusTitle')}><button
                                  type="button"
                                  onClick={() => onFocusCallout(item)}
                                  className="rounded p-1 text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)"
                                  aria-label={t('doc.focusTitle')}
                                >
                                  <Crosshair className="h-3.5 w-3.5" />
                                </button></CanvasTooltip>
                                <CanvasTooltip label={t('doc.copyItemTitle')}><button
                                  type="button"
                                  onClick={() =>
                                    copyText(item.id, `**${item.title}**\n${item.note}`)
                                  }
                                  className="rounded p-1 text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)"
                                  aria-label={t('doc.copyItemTitle')}
                                >
                                  {copiedKey === item.id ? (
                                    <Check className="h-3.5 w-3.5 text-(color:--cl-success-text)" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                </button></CanvasTooltip>
                                <CanvasTooltip label={t('doc.editItemTitle')}><button
                                  type="button"
                                  onClick={() => {
                                    setEditingId(item.id);
                                    setDraftTitle(item.title);
                                    setDraftNote(item.note);
                                  }}
                                  className="rounded p-1 text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)"
                                  aria-label={t('doc.editItemTitle')}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button></CanvasTooltip>
                              </div>
                            </div>
                            <p className="select-text text-(length:--cl-font-body) leading-relaxed text-(color:--cl-text-subtle)">
                              {item.note}
                            </p>
                          </>
                        )}
                      </div>
                    );
                  })}
                </section>
              ))
            )}
          </div>
        </>
      )}

      {/* Tab 2: Standardized Design System Sheet */}
      {tab === 'system' && (
        <div className="flex-1 space-y-6 overflow-y-auto px-4 py-4">
          {!designSystem ? (
            <div className="py-12 text-center text-(length:--cl-font-body) text-(color:--cl-text-subtle)">
              {t('doc.systemEmpty', { file: 'tokens.json' })}
            </div>
          ) : (
            <>
              {designSystem.notes && (
                <p
                  className="rounded-(--cl-radius-window) border p-3 text-(length:--cl-font-body) leading-relaxed border-(--cl-border) bg-(--cl-bg) text-(color:--cl-text-subtle)"
                >
                  {designSystem.notes}
                </p>
              )}

              {/* Fonts */}
              {designSystem.fonts && (
                <section className="space-y-2">
                  <h3 className="text-(length:--cl-font-caption) font-semibold uppercase tracking-wider text-(color:--cl-text-subtle)">
                    {t('doc.fontsHeading')}
                  </h3>
                  <div className="grid grid-cols-1 gap-1.5">
                    {[
                      { id: 'ui', label: t('doc.fontUi'), value: designSystem.fonts.ui },
                      { id: 'mono', label: t('doc.fontMono'), value: designSystem.fonts.mono },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => copyText(`font-${f.id}`, f.value)}
                        className="flex items-center justify-between rounded-(--cl-radius-control) border px-3 py-2 text-left transition border-(--cl-border) bg-(--cl-bg) hover:border-(--cl-border-strong)"
                      >
                        <div>
                          <div className="text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">{f.label}</div>
                          <div className="font-mono text-(length:--cl-font-body) font-medium">{f.value}</div>
                        </div>
                        {copiedKey === `font-${f.id}` ? (
                          <Check className="h-3.5 w-3.5 text-(color:--cl-success-text)" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 text-(color:--cl-text-subtle)" />
                        )}
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Color Tokens */}
              {designSystem.colors && designSystem.colors.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-(length:--cl-font-caption) font-semibold uppercase tracking-wider text-(color:--cl-text-subtle)">
                    {t('doc.colorsHeading')}
                  </h3>
                  <div className="space-y-1.5">
                    {designSystem.colors.map((c) => (
                      <div
                        key={c.name}
                        className="rounded-(--cl-radius-window) border p-2.5 border-(--cl-border) bg-(--cl-bg)"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <div className="flex -space-x-1">
                              <span
                                className="h-5 w-5 rounded-md border border-(--cl-border-strong) shadow-(--cl-shadow-small)"
                                style={{ backgroundColor: c.light }}
                                aria-hidden="true"
                              />
                              {c.dark && (
                                <span
                                  className="h-5 w-5 rounded-md border border-(--cl-border-strong) shadow-(--cl-shadow-small)"
                                  style={{ backgroundColor: c.dark }}
                                  aria-hidden="true"
                                />
                              )}
                            </div>
                            <span className="font-mono text-(length:--cl-font-body) font-semibold">{c.name}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => copyText(`c-l-${c.name}`, c.light)}
                              className="rounded bg-(--cl-hover) px-1.5 py-0.5 font-mono text-(length:--cl-font-caption) hover:bg-(--cl-hover)"
                              aria-label={`${t('doc.copyLightTitle')} ${c.light}`}
                            >
                              {copiedKey === `c-l-${c.name}` ? t('doc.copied') : c.light}
                            </button>
                            {c.dark && (
                              <button
                                type="button"
                                onClick={() => copyText(`c-d-${c.name}`, c.dark!)}
                                className="rounded bg-(--cl-hover) px-1.5 py-0.5 font-mono text-(length:--cl-font-caption) text-(color:--cl-text-subtle) hover:bg-(--cl-hover)"
                                aria-label={`${t('doc.copyDarkTitle')} ${c.dark}`}
                              >
                                {copiedKey === `c-d-${c.name}` ? t('doc.copied') : c.dark}
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="mt-1 text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">{c.usage}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Typography Scale */}
              {designSystem.typography && designSystem.typography.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-(length:--cl-font-caption) font-semibold uppercase tracking-wider text-(color:--cl-text-subtle)">
                    {t('doc.typographyHeading')}
                  </h3>
                  <div className="space-y-2">
                    {designSystem.typography.map((type) => (
                      <div
                        key={type.name}
                        className="rounded-(--cl-radius-window) border p-2.5 border-(--cl-border) bg-(--cl-bg)"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-(length:--cl-font-body) font-semibold">{type.name}</span>
                          <button
                            type="button"
                            onClick={() =>
                              copyText(
                                `ty-${type.name}`,
                                `font-size: ${type.size}; font-weight: ${type.weight}; line-height: ${type.lineHeight};`
                              )
                            }
                            className="rounded bg-(--cl-hover) px-1.5 py-0.5 font-mono text-(length:--cl-font-caption) text-(color:--cl-text-subtle) hover:bg-(--cl-hover)"
                          >
                            {copiedKey === `ty-${type.name}`
                              ? t('doc.typographyCopied')
                              : t('doc.typographyMetrics', { size: type.size, weight: type.weight, lineHeight: type.lineHeight })}
                          </button>
                        </div>
                        <div className="mt-1 truncate font-mono text-(length:--cl-font-body) text-(color:--cl-text-subtle)">
                          {type.sample}
                        </div>
                        <div className="mt-1 text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">{type.usage}</div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Border Radii */}
              {designSystem.radii && designSystem.radii.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-(length:--cl-font-caption) font-semibold uppercase tracking-wider text-(color:--cl-text-subtle)">
                    {t('doc.radiiHeading')}
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {designSystem.radii.map((r) => (
                      <button
                        key={r.name}
                        type="button"
                        onClick={() => copyText(`rad-${r.name}`, r.value)}
                        className="flex items-start gap-2.5 rounded-(--cl-radius-window) border p-2.5 text-left transition border-(--cl-border) bg-(--cl-bg) hover:border-(--cl-border-strong)"
                      >
                        <span
                          className="mt-0.5 h-6 w-6 shrink-0 border-2 border-(--cl-accent)/70 bg-(--cl-accent-soft)"
                          style={{ borderRadius: r.value }}
                        />
                        <div className="min-w-0">
                          <div className="font-mono text-(length:--cl-font-body) font-semibold">
                            {copiedKey === `rad-${r.name}` ? t('doc.copied') : r.value}
                          </div>
                          <div className="truncate font-mono text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">{r.name}</div>
                          <div className="mt-0.5 text-(length:--cl-font-caption) leading-snug text-(color:--cl-text-subtle)">{r.usage}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Spacing & Dimensions */}
              {designSystem.spacing && designSystem.spacing.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-(length:--cl-font-caption) font-semibold uppercase tracking-wider text-(color:--cl-text-subtle)">
                    {t('doc.spacingHeading')}
                  </h3>
                  <div className="space-y-1.5">
                    {designSystem.spacing.map((s) => (
                      <button
                        key={s.name}
                        type="button"
                        onClick={() => copyText(`sp-${s.name}`, s.value)}
                        className="flex w-full items-center justify-between gap-3 rounded-(--cl-radius-control) border px-2.5 py-2 text-left transition border-(--cl-border) bg-(--cl-bg) hover:border-(--cl-border-strong)"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-(length:--cl-font-caption) font-semibold">{s.name}</span>
                            <span className="font-mono text-(length:--cl-font-caption) text-(color:--cl-danger-text)">
                              {copiedKey === `sp-${s.name}` ? t('doc.copied') : s.value}
                            </span>
                          </div>
                          <div className="truncate text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">{s.usage}</div>
                        </div>
                        <div className="flex w-16 shrink-0 justify-end">
                          <span
                            className="h-2 rounded-full bg-(--cl-danger)/70"
                            style={{ width: Math.min(64, Math.max(4, s.px * 1.3)) }}
                          />
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Distilled Principles */}
              {designSystem.principles && designSystem.principles.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-(length:--cl-font-caption) font-semibold uppercase tracking-wider text-(color:--cl-text-subtle)">
                    {t('doc.principlesHeading')}
                  </h3>
                  <ul className="space-y-1.5">
                    {designSystem.principles.map((p, idx) => (
                      <li
                        key={idx}
                        className="rounded-(--cl-radius-control) border px-3 py-2 text-(length:--cl-font-body) leading-relaxed border-(--cl-border) bg-(--cl-bg)"
                      >
                        {p}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>
      )}
    </aside>
  );
}
