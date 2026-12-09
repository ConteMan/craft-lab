import type { StudyKind } from '../types';

export interface StatusPreset {
  value: string;
  label: string;
  dot: string;
  badge: string;
  desc: string;
}

const LEGACY_MAP: Record<string, string> = {
  deconstructing: '拆解中',
  replicating: '复刻中',
  distilled: '已沉淀',
};

export const STUDY_STATUS_PRESETS: StatusPreset[] = [
  {
    value: '拆解中',
    label: '拆解中',
    dot: 'bg-amber-500',
    badge: 'bg-amber-500/10 text-amber-700 border-amber-500/20',
    desc: '取证截图、分析结构骨架与空间标注',
  },
  {
    value: '复刻中',
    label: '复刻中',
    dot: 'bg-indigo-500',
    badge: 'bg-indigo-500/10 text-indigo-700 border-indigo-500/20',
    desc: '编写可交互复刻 / .pen 还原并对照批注微调',
  },
  {
    value: '已沉淀',
    label: '已沉淀',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20',
    desc: '完成设计系统 Token 抽离且批注清零，可复用',
  },
  {
    value: '已归档',
    label: '已归档',
    dot: 'bg-zinc-400',
    badge: 'bg-zinc-500/10 text-zinc-600 border-zinc-500/20',
    desc: '阶段性暂停或仅保留历史参考',
  },
];

export const UPGRADE_STATUS_PRESETS: StatusPreset[] = [
  {
    value: '现状诊断',
    label: '现状诊断',
    dot: 'bg-rose-500',
    badge: 'bg-rose-500/10 text-rose-700 border-rose-500/20',
    desc: '导入现有界面，通过空间标注与批注定位视觉/交互问题',
  },
  {
    value: '方案推演',
    label: '方案推演',
    dot: 'bg-amber-500',
    badge: 'bg-amber-500/10 text-amber-700 border-amber-500/20',
    desc: '结合参考标杆输出多版改版草案与调参验证',
  },
  {
    value: '迭代中',
    label: '迭代中',
    dot: 'bg-indigo-500',
    badge: 'bg-indigo-500/10 text-indigo-700 border-indigo-500/20',
    desc: '按批注清单逐项改造并对照原版验收细节',
  },
  {
    value: '待验收',
    label: '待验收',
    dot: 'bg-sky-500',
    badge: 'bg-sky-500/10 text-sky-700 border-sky-500/20',
    desc: '改版完成，等待最终走查并同步回真实仓库',
  },
  {
    value: '已合入',
    label: '已合入',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20',
    desc: '设计升级已合入目标业务仓库',
  },
];

const ALL_PRESETS = [...STUDY_STATUS_PRESETS, ...UPGRADE_STATUS_PRESETS];

export function normalizeStatus(raw: string): string {
  return LEGACY_MAP[raw] || raw;
}

export function getPresetsForKind(kind: StudyKind = 'study'): StatusPreset[] {
  return kind === 'upgrade' ? UPGRADE_STATUS_PRESETS : STUDY_STATUS_PRESETS;
}

export function getStatusMeta(raw: string): StatusPreset {
  const label = normalizeStatus(raw);
  const found = ALL_PRESETS.find((p) => p.value === label);
  if (found) return found;
  return {
    value: label,
    label,
    dot: 'bg-violet-500',
    badge: 'bg-violet-500/10 text-violet-700 border-violet-500/20',
    desc: '自定义状态',
  };
}
