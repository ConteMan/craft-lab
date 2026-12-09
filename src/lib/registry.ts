import { studies } from 'virtual:craft-lab-studies';
import type { LoadedStudy } from '../types';

export function getAllStudies(): LoadedStudy[] {
  return [...studies].sort((a, b) =>
    (b.manifest.updatedAt || '').localeCompare(a.manifest.updatedAt || '')
  );
}

export function getStudyBySlug(slug: string): LoadedStudy | undefined {
  return studies.find((s) => s.manifest.slug === slug);
}
