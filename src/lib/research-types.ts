export type Localized = string | { en?: string; 'zh-CN'?: string };

export interface ResearchDiagnostic { path: string; message: string }
export interface SnapshotLink {
  id: string;
  title: string;
  path: string;
  href: string;
  state: string;
  preview?: string;
  viewport: { width: number; height: number; dpr: number };
}
export interface EvidenceSnapshot extends SnapshotLink {
  capturedAt: string;
  browser: string;
  source: string;
  supersedes?: string;
  image: { file: string; sha256: string; width: number; height: number; scope: string; thumbnail?: string };
  readings: { file: string; sha256: string } | { unavailable: string };
  problems: string[];
}
export interface ResearchDocument {
  intro: string;
  path: string;
  href: string;
  sections: { id: string; title: string; level: 2 | 3; markdown: string }[];
  snapshots: EvidenceSnapshot[];
}
export interface CanvasTarget { pageId: string; artboardId?: string; calloutId?: string; annotationId?: string }
export interface Observation {
  status: 'observed' | 'unverified' | 'notApplicable';
  summary: string;
  section?: { id: string; path: string; href: string };
  snapshots: SnapshotLink[];
  canvas?: CanvasTarget & { href: string };
}
export interface PatternMember {
  slug: string;
  title: string;
  productId: string;
  path: string;
  version?: string;
  locale: string;
  href: string;
  comparisons: Record<string, Observation | undefined>;
}
export interface ResearchPattern {
  id: string;
  path: string;
  href: string;
  title: Localized;
  question: Localized;
  conditions: Localized;
  dimensions: { id: string; label: Localized }[];
  members: PatternMember[];
  productCount: number;
  findings: { text: Localized; sources: { productId: string; dimension: string; references: { slug: string; locale: string; observation: Observation }[] }[] }[];
}
export interface ResearchIndex {
  schemaVersion: 1;
  documents: Record<string, ResearchDocument>;
  patterns: ResearchPattern[];
  diagnostics: ResearchDiagnostic[];
}
