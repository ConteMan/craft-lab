import type { StudyKind } from '../types';
import type { MessageKey, Translate } from './i18n';

export interface StatusPreset {
  value: string;
  label: string;
  dot: string;
  badge: string;
  desc: string;
}

type StatusDefinition = Omit<StatusPreset, 'label' | 'desc'> & {
  labelKey: MessageKey;
  descKey: MessageKey;
};

const LEGACY_MAP: Record<string, string> = {
  deconstructing: '拆解中',
  replicating: '复刻中',
  distilled: '已沉淀',
};

const STUDY_STATUS_PRESETS: StatusDefinition[] = [
  {
    value: '拆解中',
    labelKey: 'status.study.deconstructing',
    dot: 'bg-(--cl-warning)',
    badge: 'bg-(--cl-warning)/10 text-(color:--cl-warning-text) border-(--cl-warning)/20',
    descKey: 'status.study.deconstructingDesc',
  },
  {
    value: '复刻中',
    labelKey: 'status.study.replicating',
    dot: 'bg-(--cl-accent)',
    badge: 'bg-(--cl-accent-soft) text-(color:--cl-accent-text) border-(--cl-accent)/20',
    descKey: 'status.study.replicatingDesc',
  },
  {
    value: '已沉淀',
    labelKey: 'status.study.distilled',
    dot: 'bg-(--cl-success)',
    badge: 'bg-(--cl-success)/10 text-(color:--cl-success-text) border-(--cl-success)/20',
    descKey: 'status.study.distilledDesc',
  },
  {
    value: '已归档',
    labelKey: 'status.study.archived',
    dot: 'bg-(--cl-text-faint)',
    badge: 'bg-(--cl-text-muted)/10 text-(color:--cl-text-subtle) border-(--cl-border-strong)',
    descKey: 'status.study.archivedDesc',
  },
];

const UPGRADE_STATUS_PRESETS: StatusDefinition[] = [
  {
    value: '现状诊断',
    labelKey: 'status.upgrade.diagnosing',
    dot: 'bg-(--cl-danger)',
    badge: 'bg-(--cl-danger)/10 text-(color:--cl-danger-text) border-(--cl-danger)/20',
    descKey: 'status.upgrade.diagnosingDesc',
  },
  {
    value: '方案推演',
    labelKey: 'status.upgrade.exploring',
    dot: 'bg-(--cl-warning)',
    badge: 'bg-(--cl-warning)/10 text-(color:--cl-warning-text) border-(--cl-warning)/20',
    descKey: 'status.upgrade.exploringDesc',
  },
  {
    value: '迭代中',
    labelKey: 'status.upgrade.iterating',
    dot: 'bg-(--cl-accent)',
    badge: 'bg-(--cl-accent-soft) text-(color:--cl-accent-text) border-(--cl-accent)/20',
    descKey: 'status.upgrade.iteratingDesc',
  },
  {
    value: '待验收',
    labelKey: 'status.upgrade.review',
    dot: 'bg-(--cl-info)',
    badge: 'bg-(--cl-info)/10 text-(color:--cl-info-text) border-(--cl-info)/20',
    descKey: 'status.upgrade.reviewDesc',
  },
  {
    value: '已合入',
    labelKey: 'status.upgrade.merged',
    dot: 'bg-(--cl-success)',
    badge: 'bg-(--cl-success)/10 text-(color:--cl-success-text) border-(--cl-success)/20',
    descKey: 'status.upgrade.mergedDesc',
  },
];

const ALL_PRESETS = [...STUDY_STATUS_PRESETS, ...UPGRADE_STATUS_PRESETS];

export function normalizeStatus(raw: string): string {
  return Object.prototype.hasOwnProperty.call(LEGACY_MAP, raw) ? LEGACY_MAP[raw] : raw;
}

function localizeStatus({ labelKey, descKey, ...style }: StatusDefinition, t: Translate): StatusPreset {
  return { ...style, label: t(labelKey), desc: t(descKey) };
}

export function getPresetsForKind(t: Translate, kind: StudyKind = 'study'): StatusPreset[] {
  const presets = kind === 'upgrade' ? UPGRADE_STATUS_PRESETS : STUDY_STATUS_PRESETS;
  return presets.map((preset) => localizeStatus(preset, t));
}

export function getStatusMeta(raw: string, t: Translate): StatusPreset {
  const label = normalizeStatus(raw);
  const found = ALL_PRESETS.find((p) => p.value === label);
  if (found) return localizeStatus(found, t);
  return {
    value: label,
    label,
    dot: 'bg-(--cl-accent)',
    badge: 'bg-(--cl-accent-soft) text-(color:--cl-accent-text) border-(--cl-accent)/20',
    desc: t('status.customDesc'),
  };
}
