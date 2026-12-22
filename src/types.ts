import type { ComponentType } from 'react';

export type StudyKind = 'study' | 'upgrade';

export type StudyStatus = string;

export type StageMode = 'interact' | 'spec' | 'annotate' | 'bench';

export type AnnotationTag = 'tweak' | 'adopt' | 'question' | 'pattern';

export type VerifyStatus = 'aligned' | 'diff' | 'followup';
export type VerifyCompareMode = 'side-by-side' | 'overlay' | 'slider';
export type VerifySource = { kind: 'shot'; file: string; label?: string } | { kind: 'url'; url: string; label?: string };

export interface VerifyCheckItem {
  id: string;
  title: string;
  status: VerifyStatus;
  note?: string;
  annotationId?: string;
  updatedAt?: string;
}

export interface VerifyEntry {
  id: string;
  title: string;
  viewId: string;
  artboardId?: string;
  actual?: VerifySource;
  defaultMode?: VerifyCompareMode;
  checks: VerifyCheckItem[];
  summary?: string;
  updatedAt?: string;
}

export interface VerifyDocument {
  schemaVersion: 1;
  updatedAt?: string;
  entries: VerifyEntry[];
}

export interface IterationEntry {
  version: string;
  date: string;
  summary: string;
}

export interface StudyViewDef {
  id: string;
  label: string;
  liveUrl?: string;
}

export interface TokenControlDef {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  unit?: string;
}

export interface StudyManifest {
  slug: string;
  productId?: string;
  locale?: 'en' | 'zh-CN';
  kind?: StudyKind;
  title: string;
  subtitle: string;
  category: string;
  platform: string;
  status: StudyStatus;
  statusColor?: string;
  version?: string;
  sourceRepo?: string;
  liveUrl?: string;
  references?: string[];
  iterations?: IterationEntry[];
  tags: string[];
  updatedAt: string;
  defaultWidth?: number;
  defaultTheme?: 'light' | 'dark';
  designFile?: string;
  views: StudyViewDef[];
  tokens?: TokenControlDef[];
}

export interface CalloutItem {
  id: string;
  layer: string;
  layerLabel?: string;
  views?: string[];
  selector: string;
  title: string;
  note: string;
  placement?: 'top' | 'bottom' | 'left' | 'right';
  accent?: string;
  cardX?: number;
  cardY?: number;
  cardWidth?: number;
  cardHeight?: number;
}

export type AnnotationAnchor =
  | {
      kind: 'dom';
      view: string;
      selector: string;
      xPct: number;
      yPct: number;
      docX?: number;
      docY?: number;
      elXPct?: number;
      elYPct?: number;
      scrollY?: number;
    }
  | {
      kind: 'node';
      nodeType: 'image';
      pageId: string;
      nodeId: string;
      nodeTitle?: string;
      xPct: number;
      yPct: number;
    }
  | {
      kind: 'canvas';
      pageId: string;
      x: number;
      y: number;
    }
  | { kind: 'document'; sectionId?: string; quote?: string }
  | { kind: 'evidence'; snapshotId: string; xPct?: number; yPct?: number };

export interface AnnotationItem {
  id: string;
  anchor?: AnnotationAnchor;
  view: string;
  selector: string;
  targetLabel?: string;
  xPct: number;
  yPct: number;
  docX?: number;
  docY?: number;
  elXPct?: number;
  elYPct?: number;
  scrollY?: number;
  tag: AnnotationTag;
  note: string;
  status: 'pending' | 'resolved';
  resolution?: string;
  createdAt: string;
  updatedAt?: string;
  resolvedAt?: string;
}

export interface SpecimenProps {
  view: string;
  theme: 'light' | 'dark';
  tokens: Record<string, number | string>;
  windowFocused: boolean;
}

export interface DesignColorToken {
  name: string;
  light: string;
  dark?: string;
  usage: string;
}

export interface DesignTypeToken {
  name: string;
  font: string;
  size: string;
  weight: string;
  lineHeight: string;
  sample: string;
  usage: string;
}

export interface DesignRadiusToken {
  name: string;
  value: string;
  usage: string;
}

export interface DesignSpacingToken {
  name: string;
  value: string;
  px: number;
  usage: string;
}

export interface StudyDesignSystem {
  source?: string;
  notes?: string;
  fonts?: { ui: string; mono: string };
  colors?: DesignColorToken[];
  typography?: DesignTypeToken[];
  radii?: DesignRadiusToken[];
  spacing?: DesignSpacingToken[];
  principles?: string[];
}

export interface LoadedStudy {
  manifest: StudyManifest;
  callouts: CalloutItem[];
  initialAnnotations: AnnotationItem[];
  initialVerify?: VerifyDocument;
  initialCanvas?: unknown;
  initialShots?: { filename: string; url: string }[];
  designSystem?: StudyDesignSystem;
  loadSpecimen: () => Promise<{ default: ComponentType<SpecimenProps> }>;
}
