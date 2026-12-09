import { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Crosshair,
  Palette,
  Pencil,
  Search,
  X,
} from 'lucide-react';
import type { CalloutItem, StudyDesignSystem } from '../types';

interface SpecDocDrawerProps {
  open: boolean;
  onClose: () => void;
  studyTitle: string;
  callouts: CalloutItem[];
  designSystem?: StudyDesignSystem;
  isDarkCanvas: boolean;
  onFocusCallout: (item: CalloutItem) => void;
  onUpdateCallout: (id: string, patch: { title: string; note: string }) => Promise<void>;
}

export function SpecDocDrawer({
  open,
  onClose,
  studyTitle,
  callouts,
  designSystem,
  isDarkCanvas,
  onFocusCallout,
  onUpdateCallout,
}: SpecDocDrawerProps) {
  const [tab, setTab] = useState<'callouts' | 'system'>('callouts');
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
    const lines: string[] = [`# ${studyTitle} — 拆解标注`, ''];
    for (const group of groupedCallouts) {
      lines.push(`## ${group.label}`, '');
      for (const item of group.items) {
        lines.push(`- **${item.title}**：${item.note}`);
      }
      lines.push('');
    }
    copyText('all-md', lines.join('\n'));
  };

  const handleSave = async () => {
    if (!editingId || !draftTitle.trim()) return;
    setSaving(true);
    try {
      await onUpdateCallout(editingId, {
        title: draftTitle.trim(),
        note: draftNote.trim(),
      });
      setEditingId(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <aside
      data-floating-ui="true"
      className={`fixed bottom-24 left-5 top-16 z-35 flex w-[400px] max-w-[calc(100vw-40px)] flex-col rounded-2xl border shadow-2xl backdrop-blur-xl ${
        isDarkCanvas
          ? 'border-white/12 bg-zinc-900/95 text-zinc-100'
          : 'border-zinc-900/10 bg-white/96 text-zinc-900'
      }`}
    >
      {/* Header + Tabs */}
      <div className="flex items-center justify-between border-b border-current/10 px-4 py-3">
        <div
          className={`flex items-center gap-1 rounded-lg p-0.5 text-[11.5px] font-medium ${
            isDarkCanvas ? 'bg-white/[0.06]' : 'bg-zinc-100'
          }`}
        >
          <button
            type="button"
            onClick={() => setTab('callouts')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 transition ${
              tab === 'callouts'
                ? isDarkCanvas
                  ? 'bg-white text-zinc-950 shadow-xs'
                  : 'bg-white text-zinc-900 shadow-xs'
                : 'opacity-60 hover:opacity-100'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>标注文档 ({callouts.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('system')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 transition ${
              tab === 'system'
                ? isDarkCanvas
                  ? 'bg-white text-zinc-950 shadow-xs'
                  : 'bg-white text-zinc-900 shadow-xs'
                : 'opacity-60 hover:opacity-100'
            }`}
          >
            <Palette className="h-3.5 w-3.5" />
            <span>设计系统</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 opacity-60 hover:bg-current/10 hover:opacity-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Tab 1: All Callouts Document View */}
      {tab === 'callouts' && (
        <>
          <div className="flex items-center gap-2 border-b border-current/[0.08] px-4 py-2.5">
            <div
              className={`flex flex-1 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[12px] ${
                isDarkCanvas
                  ? 'border-white/10 bg-white/[0.04]'
                  : 'border-zinc-200 bg-zinc-50'
              }`}
            >
              <Search className="h-3.5 w-3.5 opacity-45" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="筛选标注标题或内容…"
                className="w-full bg-transparent text-[11.5px] outline-none"
              />
            </div>
            <button
              type="button"
              onClick={copyAllMarkdown}
              className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                isDarkCanvas
                  ? 'border-white/12 hover:bg-white/10'
                  : 'border-zinc-200 hover:bg-zinc-100'
              }`}
              title="将所有标注复制为 Markdown"
            >
              {copiedKey === 'all-md' ? (
                <>
                  <Check className="h-3 w-3 text-emerald-500" />
                  <span>已复制</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>复制 MD</span>
                </>
              )}
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto px-4 py-3.5">
            {groupedCallouts.length === 0 ? (
              <div className="py-12 text-center text-[12px] opacity-50">
                没有匹配的标注内容
              </div>
            ) : (
              groupedCallouts.map((group) => (
                <section key={group.label} className="space-y-2">
                  <h3 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider opacity-50">
                    <span>{group.label}</span>
                    <span className="h-px flex-1 bg-current opacity-20" />
                  </h3>

                  {group.items.map((item) => {
                    const isEditing = editingId === item.id;
                    const color = item.accent || '#E11D48';

                    return (
                      <div
                        key={item.id}
                        className={`rounded-xl border p-3 transition ${
                          isDarkCanvas
                            ? 'border-white/[0.08] bg-white/[0.03] hover:border-white/18'
                            : 'border-zinc-200/80 bg-zinc-50/70 hover:border-zinc-300'
                        }`}
                      >
                        {isEditing ? (
                          <div className="space-y-2">
                            <input
                              autoFocus
                              type="text"
                              value={draftTitle}
                              onChange={(e) => setDraftTitle(e.target.value)}
                              className={`w-full rounded-md border px-2 py-1 text-[12px] font-semibold outline-none ${
                                isDarkCanvas
                                  ? 'border-white/15 bg-zinc-900 text-white'
                                  : 'border-zinc-300 bg-white text-zinc-900'
                              }`}
                            />
                            <textarea
                              rows={3}
                              value={draftNote}
                              onChange={(e) => setDraftNote(e.target.value)}
                              className={`w-full resize-none rounded-md border px-2 py-1 text-[11.5px] leading-relaxed outline-none ${
                                isDarkCanvas
                                  ? 'border-white/15 bg-zinc-900 text-zinc-200'
                                  : 'border-zinc-300 bg-white text-zinc-700'
                              }`}
                            />
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="rounded px-2 py-0.5 text-[11px] opacity-65 hover:bg-current/10"
                              >
                                取消
                              </button>
                              <button
                                type="button"
                                disabled={saving || !draftTitle.trim()}
                                onClick={() => void handleSave()}
                                className="rounded bg-zinc-900 px-2.5 py-0.5 text-[11px] font-medium text-white dark:bg-white dark:text-zinc-950"
                              >
                                {saving ? '保存…' : '保存'}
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
                                <span className="select-text text-[12.5px] font-semibold leading-snug">
                                  {item.title}
                                </span>
                              </div>
                              <div className="flex shrink-0 items-center gap-0.5">
                                <button
                                  type="button"
                                  onClick={() => onFocusCallout(item)}
                                  className="rounded p-1 opacity-55 hover:bg-current/10 hover:opacity-100"
                                  title="在画布中定位并高亮"
                                >
                                  <Crosshair className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    copyText(item.id, `**${item.title}**\n${item.note}`)
                                  }
                                  className="rounded p-1 opacity-55 hover:bg-current/10 hover:opacity-100"
                                  title="复制该条标注"
                                >
                                  {copiedKey === item.id ? (
                                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingId(item.id);
                                    setDraftTitle(item.title);
                                    setDraftNote(item.note);
                                  }}
                                  className="rounded p-1 opacity-55 hover:bg-current/10 hover:opacity-100"
                                  title="修改标题和内容"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                            <p className="select-text text-[12px] leading-relaxed opacity-75">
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
            <div className="py-12 text-center text-[12px] opacity-55">
              在 <code className="rounded bg-current/10 px-1 py-0.5">tokens.json</code> 中补充颜色、字体、圆角与间距定义即可自动渲染标准化设计系统。
            </div>
          ) : (
            <>
              {designSystem.notes && (
                <p
                  className={`rounded-xl border p-3 text-[11.5px] leading-relaxed ${
                    isDarkCanvas
                      ? 'border-white/[0.08] bg-white/[0.03] text-zinc-300'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-600'
                  }`}
                >
                  {designSystem.notes}
                </p>
              )}

              {/* Fonts */}
              {designSystem.fonts && (
                <section className="space-y-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider opacity-50">
                    字体家族 · Fonts
                  </h3>
                  <div className="grid grid-cols-1 gap-1.5">
                    {[
                      { label: 'UI Sans', value: designSystem.fonts.ui },
                      { label: 'Monospace', value: designSystem.fonts.mono },
                    ].map((f) => (
                      <button
                        key={f.label}
                        type="button"
                        onClick={() => copyText(`font-${f.label}`, f.value)}
                        className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left transition ${
                          isDarkCanvas
                            ? 'border-white/[0.08] bg-white/[0.03] hover:border-white/20'
                            : 'border-zinc-200/80 bg-zinc-50/80 hover:border-zinc-300'
                        }`}
                      >
                        <div>
                          <div className="text-[10.5px] opacity-50">{f.label}</div>
                          <div className="font-mono text-[11.5px] font-medium">{f.value}</div>
                        </div>
                        {copiedKey === `font-${f.label}` ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 opacity-40" />
                        )}
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Color Tokens */}
              {designSystem.colors && designSystem.colors.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider opacity-50">
                    颜色与表面层级 · Colors
                  </h3>
                  <div className="space-y-1.5">
                    {designSystem.colors.map((c) => (
                      <div
                        key={c.name}
                        className={`rounded-xl border p-2.5 ${
                          isDarkCanvas
                            ? 'border-white/[0.08] bg-white/[0.03]'
                            : 'border-zinc-200/80 bg-zinc-50/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <div className="flex -space-x-1">
                              <span
                                className="h-5 w-5 rounded-md border border-black/15 shadow-2xs"
                                style={{ backgroundColor: c.light }}
                                title={`Light: ${c.light}`}
                              />
                              {c.dark && (
                                <span
                                  className="h-5 w-5 rounded-md border border-white/20 shadow-2xs"
                                  style={{ backgroundColor: c.dark }}
                                  title={`Dark: ${c.dark}`}
                                />
                              )}
                            </div>
                            <span className="font-mono text-[12px] font-semibold">{c.name}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => copyText(`c-l-${c.name}`, c.light)}
                              className="rounded bg-current/[0.06] px-1.5 py-0.5 font-mono text-[10px] hover:bg-current/12"
                              title="点击复制浅色值"
                            >
                              {copiedKey === `c-l-${c.name}` ? '已复制' : c.light}
                            </button>
                            {c.dark && (
                              <button
                                type="button"
                                onClick={() => copyText(`c-d-${c.name}`, c.dark!)}
                                className="rounded bg-current/[0.06] px-1.5 py-0.5 font-mono text-[10px] opacity-75 hover:bg-current/12"
                                title="点击复制深色值"
                              >
                                {copiedKey === `c-d-${c.name}` ? '已复制' : c.dark}
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="mt-1 text-[11px] opacity-60">{c.usage}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Typography Scale */}
              {designSystem.typography && designSystem.typography.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider opacity-50">
                    字号与字重标尺 · Typography
                  </h3>
                  <div className="space-y-2">
                    {designSystem.typography.map((t) => (
                      <div
                        key={t.name}
                        className={`rounded-xl border p-2.5 ${
                          isDarkCanvas
                            ? 'border-white/[0.08] bg-white/[0.03]'
                            : 'border-zinc-200/80 bg-zinc-50/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11.5px] font-semibold">{t.name}</span>
                          <button
                            type="button"
                            onClick={() =>
                              copyText(
                                `ty-${t.name}`,
                                `font-size: ${t.size}; font-weight: ${t.weight}; line-height: ${t.lineHeight};`
                              )
                            }
                            className="rounded bg-current/[0.06] px-1.5 py-0.5 font-mono text-[10px] opacity-75 hover:bg-current/12"
                          >
                            {copiedKey === `ty-${t.name}`
                              ? '已复制 CSS'
                              : `${t.size} · ${t.weight} · LH ${t.lineHeight}`}
                          </button>
                        </div>
                        <div className="mt-1 truncate font-mono text-[12px] opacity-90">
                          {t.sample}
                        </div>
                        <div className="mt-1 text-[10.5px] opacity-55">{t.usage}</div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Border Radii */}
              {designSystem.radii && designSystem.radii.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider opacity-50">
                    圆角阶梯 · Border Radius
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {designSystem.radii.map((r) => (
                      <button
                        key={r.name}
                        type="button"
                        onClick={() => copyText(`rad-${r.name}`, r.value)}
                        className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-left transition ${
                          isDarkCanvas
                            ? 'border-white/[0.08] bg-white/[0.03] hover:border-white/20'
                            : 'border-zinc-200/80 bg-zinc-50/70 hover:border-zinc-300'
                        }`}
                      >
                        <span
                          className="mt-0.5 h-6 w-6 shrink-0 border-2 border-indigo-500/70 bg-indigo-500/10"
                          style={{ borderRadius: r.value }}
                        />
                        <div className="min-w-0">
                          <div className="font-mono text-[11.5px] font-semibold">
                            {copiedKey === `rad-${r.name}` ? '已复制' : r.value}
                          </div>
                          <div className="truncate font-mono text-[10px] opacity-55">{r.name}</div>
                          <div className="mt-0.5 text-[10px] leading-snug opacity-60">{r.usage}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Spacing & Dimensions */}
              {designSystem.spacing && designSystem.spacing.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider opacity-50">
                    间距与尺寸 · Spacing
                  </h3>
                  <div className="space-y-1.5">
                    {designSystem.spacing.map((s) => (
                      <button
                        key={s.name}
                        type="button"
                        onClick={() => copyText(`sp-${s.name}`, s.value)}
                        className={`flex w-full items-center justify-between gap-3 rounded-lg border px-2.5 py-2 text-left transition ${
                          isDarkCanvas
                            ? 'border-white/[0.08] bg-white/[0.03] hover:border-white/20'
                            : 'border-zinc-200/80 bg-zinc-50/70 hover:border-zinc-300'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] font-semibold">{s.name}</span>
                            <span className="font-mono text-[10.5px] text-rose-500">
                              {copiedKey === `sp-${s.name}` ? '已复制' : s.value}
                            </span>
                          </div>
                          <div className="truncate text-[10.5px] opacity-55">{s.usage}</div>
                        </div>
                        <div className="flex w-16 shrink-0 justify-end">
                          <span
                            className="h-2 rounded-full bg-rose-500/70"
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
                  <h3 className="text-[11px] font-semibold uppercase tracking-wider opacity-50">
                    提炼规则 · Principles
                  </h3>
                  <ul className="space-y-1.5">
                    {designSystem.principles.map((p, idx) => (
                      <li
                        key={idx}
                        className={`rounded-lg border px-3 py-2 text-[11.5px] leading-relaxed ${
                          isDarkCanvas
                            ? 'border-white/[0.08] bg-white/[0.03]'
                            : 'border-zinc-200/80 bg-zinc-50/70'
                        }`}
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
