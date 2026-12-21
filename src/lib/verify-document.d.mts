import type { StudyManifest, VerifyCheckItem, VerifyCompareMode, VerifyDocument, VerifyStatus } from '../types';

type Manifest = Pick<StudyManifest, 'slug' | 'title' | 'version' | 'locale'>;
export const verifyStatuses: readonly VerifyStatus[];
export const verifyModes: readonly VerifyCompareMode[];
export function isVerifyUrl(value: unknown): value is string;
export function createEmptyVerifyDocument(): VerifyDocument;
export function parseVerifyDocument(raw: unknown): VerifyDocument;
export function computeVerifyStats(doc: VerifyDocument): Record<VerifyStatus | 'total' | 'entryCount', number>;
export function formatVerifyJson(manifest: Manifest, doc: VerifyDocument): VerifyDocument & {
  study: Omit<Manifest, 'locale'>;
  stats: ReturnType<typeof computeVerifyStats>;
  outstanding: (VerifyCheckItem & { entryId: string; entryTitle: string; viewId: string })[];
};
export function formatVerifyMarkdown(manifest: Manifest, doc: VerifyDocument): string;
