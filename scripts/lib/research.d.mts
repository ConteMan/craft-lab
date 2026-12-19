import type { EvidenceSnapshot, ResearchDiagnostic, ResearchDocument, ResearchIndex } from '../../src/lib/research-types';

export const researchId: RegExp;
export function studyHref(slug: string, document?: boolean, params?: Record<string, string | undefined>): string;
export function evidenceFileNames(snapshot: EvidenceSnapshot): string[];
export function readEvidenceFile(root: string, slug: string, id: string, name: string): Promise<Buffer | null>;
export function readResearchStudy(root: string, slug: string, report?: (path: ResearchDiagnostic['path'], message: string) => void, options?: { verify?: boolean }): Promise<ResearchDocument | null>;
export function buildResearchIndex(root: string, options?: { verify?: boolean }): Promise<ResearchIndex>;
