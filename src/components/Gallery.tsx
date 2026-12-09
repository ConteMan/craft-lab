import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  GitBranch,
  Layers,
  MessageSquare,
  Sparkles,
  Terminal,
  Wrench,
} from 'lucide-react';
import type { LoadedStudy, StudyKind } from '../types';
import { getStatusMeta, normalizeStatus } from '../lib/status';

interface GalleryProps {
  studies: LoadedStudy[];
  onOpenStudy: (slug: string) => void;
}

export function Gallery({ studies, onOpenStudy }: GalleryProps) {
  const [filterKind, setFilterKind] = useState<'all' | StudyKind>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');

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
    <div className="flex min-h-screen flex-col bg-[#f5f5f7] text-zinc-900">
      <header className="sticky top-0 z-20 border-b border-zinc-900/[0.06] bg-[#f5f5f7]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-white shadow-sm">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-[15px] font-semibold tracking-tight text-zinc-900">
                Craft Lab
              </h1>
              <p className="text-[11.5px] text-zinc-500">
                外部产品拆解 · 自有项目诊断升级 · 多 Agent 协同工作台
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-[12px]">
            <div className="hidden items-center gap-1.5 rounded-lg border border-zinc-900/[0.08] bg-white px-2.5 py-1.5 font-mono text-[11px] text-zinc-500 sm:flex">
              <Terminal className="h-3.5 w-3.5 text-zinc-400" />
              <span>pnpm study:context &lt;slug&gt;</span>
            </div>
            {totalPending > 0 && (
              <div className="flex items-center gap-1.5 rounded-lg border border-rose-500/20 bg-rose-500/8 px-2.5 py-1.5 text-[11.5px] font-medium text-rose-700">
                <MessageSquare className="h-3.5 w-3.5" />
                <span>{totalPending} 条待处理批注</span>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Kind switcher */}
            <div className="flex items-center gap-1 rounded-xl border border-zinc-900/[0.07] bg-white p-1 shadow-2xs">
              {[
                { id: 'all' as const, label: `全部 (${studies.length})` },
                { id: 'study' as const, label: `外部拆解 (${studyCount})` },
                { id: 'upgrade' as const, label: `项目升级 (${upgradeCount})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setFilterKind(tab.id);
                    setFilterStatus('all');
                  }}
                  className={`rounded-lg px-3 py-1 text-[12px] font-medium transition ${
                    filterKind === tab.id
                      ? 'bg-zinc-900 text-white shadow-xs'
                      : 'text-zinc-500 hover:text-zinc-800'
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
                  className={`rounded-lg px-2.5 py-1 text-[11.5px] font-medium transition ${
                    filterStatus === 'all'
                      ? 'bg-zinc-900/10 text-zinc-900'
                      : 'text-zinc-500 hover:bg-zinc-900/5 hover:text-zinc-800'
                  }`}
                >
                  全部状态
                </button>
                {dynamicStatuses.map((st) => {
                  const meta = getStatusMeta(st);
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setFilterStatus(filterStatus === st ? 'all' : st)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition ${
                        filterStatus === st
                          ? meta.badge
                          : 'border-transparent text-zinc-500 hover:bg-zinc-900/5 hover:text-zinc-800'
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

          <span className="text-[11.5px] text-zinc-400">
            Skill: craft-lab · 任意 Agent 均可无缝读取上下文与批注
          </span>
        </div>

        {visible.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-white/60 py-20 text-center">
            <p className="text-[14px] font-medium text-zinc-700">当前筛选下还没有案例</p>
            <p className="mt-1 font-mono text-[12px] text-zinc-400">
              新建拆解：pnpm study:new &lt;slug&gt; ｜ 导入升级：pnpm study:new &lt;slug&gt; --kind=upgrade
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {visible.map((study) => {
              const { manifest, callouts, initialAnnotations } = study;
              const kind = manifest.kind || 'study';
              const status = getStatusMeta(manifest.status);
              const pendingCount = initialAnnotations.filter((a) => a.status === 'pending').length;

              return (
                <button
                  key={manifest.slug}
                  type="button"
                  onClick={() => onOpenStudy(manifest.slug)}
                  className="group flex flex-col justify-between rounded-2xl border border-zinc-900/[0.08] bg-white p-5 text-left shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-zinc-900/[0.16] hover:shadow-md"
                >
                  <div>
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${status.badge}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
                          {status.label}
                        </span>
                        {manifest.version && (
                          <span className="rounded-md bg-zinc-900/[0.06] px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-600">
                            {manifest.version}
                          </span>
                        )}
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10.5px] font-medium ${
                          kind === 'upgrade'
                            ? 'bg-indigo-50 text-indigo-700'
                            : 'bg-zinc-100 text-zinc-500'
                        }`}
                      >
                        {kind === 'upgrade' && <Wrench className="h-2.5 w-2.5" />}
                        {kind === 'upgrade' ? '项目升级' : manifest.category}
                      </span>
                    </div>

                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-[16px] font-semibold tracking-tight text-zinc-900 group-hover:text-indigo-600">
                        {manifest.title}
                      </h2>
                      <ArrowUpRight className="mt-0.5 h-4 w-4 shrink-0 text-zinc-300 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-indigo-500" />
                    </div>
                    <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-zinc-500">
                      {manifest.subtitle}
                    </p>

                    {manifest.sourceRepo && (
                      <div className="mt-2.5 inline-flex items-center gap-1 rounded-md bg-zinc-50 px-2 py-0.5 font-mono text-[10.5px] text-zinc-500">
                        <GitBranch className="h-3 w-3 opacity-60" />
                        <span>{manifest.sourceRepo}</span>
                      </div>
                    )}

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {manifest.tags.slice(0, 4).map((t) => (
                        <span
                          key={t}
                          className="rounded-md border border-zinc-200/80 bg-zinc-50 px-2 py-0.5 text-[10.5px] text-zinc-500"
                        >
                          #{t}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-zinc-100 pt-3 text-[11.5px] text-zinc-400">
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Layers className="h-3.5 w-3.5" />
                        {manifest.views.length} 视图 · {callouts.length} 标注
                      </span>
                      {pendingCount > 0 && (
                        <span className="font-medium text-rose-600">
                          {pendingCount} 待处理
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-[10.5px]">{manifest.updatedAt}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </main>
      <footer className="px-6 pb-4 text-center text-[11px] text-zinc-500">
        {`Craft Lab v${__CRAFT_LAB_VERSION__} · ${__CRAFT_LAB_COMMIT__}`}
      </footer>
    </div>
  );
}
