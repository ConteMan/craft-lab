import { useEffect, useMemo, useState } from 'react';
import type { UpdateInfo } from '../../scripts/lib/update-check.mjs';
import { useI18n } from '../lib/i18n';
import { buildPatternCanvas, patternMembers } from '../lib/patternCanvas';
import type { ResearchDocument, ResearchPattern } from '../lib/research-types';
import { SpecimenStage } from './SpecimenStage';

export function PatternStage({ pattern, update }: { pattern: ResearchPattern; update: UpdateInfo | null }) {
  const { locale } = useI18n();
  const [documents, setDocuments] = useState<Record<string, ResearchDocument>>();
  useEffect(() => {
    const controller = new AbortController();
    const members = patternMembers(pattern, locale);
    Promise.all(members.map(async ({ slug }) => {
      try {
        const endpoint = import.meta.env.DEV ? `/api/studies/${slug}/teardown` : `${import.meta.env.BASE_URL}study-documents/${slug}.json`;
        const response = await fetch(endpoint, { signal: controller.signal });
        if (response.ok) return [slug, await response.json()] as const;
      } catch { return undefined; }
    })).then((results) => { if (!controller.signal.aborted) setDocuments(Object.fromEntries(results.filter((entry) => entry !== undefined))); });
    return () => controller.abort();
  }, [pattern, locale]);
  const canvas = useMemo(() => documents && buildPatternCanvas(pattern, locale, documents), [pattern, locale, documents]);
  if (!canvas) return <p role="status" className="p-5">{locale === 'en' ? 'Loading evidence…' : '正在加载证据…'}</p>;
  return <SpecimenStage study={canvas.study} update={update} patternCanvas={canvas} onBack={() => { window.location.hash = '#/patterns'; }} />;
}
