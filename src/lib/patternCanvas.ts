import type { LoadedStudy } from '../types';
import type { CanvasDocument } from './canvasLayout';
import type { Locale } from './i18n';
import type { EvidenceSnapshot, PatternMember, ResearchDocument, ResearchPattern } from './research-types';
import { evidenceUrl, localized } from './research-routes';

export const patternGroupId = (member: PatternMember) => `product-${encodeURIComponent(member.productId)}`;
export const patternNoteId = (member: PatternMember, dimension: string) => `${patternGroupId(member)}:dimension:${encodeURIComponent(dimension)}`;
export const patternImageId = (member: PatternMember, snapshot: string) => `${patternGroupId(member)}:evidence:${encodeURIComponent(snapshot)}`;
export function patternMembers(pattern: ResearchPattern, locale: Locale) {
  const preferred = new Map<string, PatternMember>();
  for (const member of pattern.members) {
    if (!preferred.has(member.productId) || member.locale === locale) preferred.set(member.productId, member);
  }
  return [...preferred.values()];
}
export function observationStatus(status: string | undefined, locale: Locale) {
  return locale === 'en' ? status === 'observed' ? 'Observed' : status === 'notApplicable' ? 'Not applicable' : 'Unverified'
    : status === 'observed' ? '已观察' : status === 'notApplicable' ? '不适用' : '待核查';
}
export interface PatternCanvas {
  study: LoadedStudy;
  pattern: ResearchPattern;
  members: PatternMember[];
  evidence: Record<string, { slug: string; snapshot: EvidenceSnapshot }>;
}
export function buildPatternCanvas(pattern: ResearchPattern, locale: Locale, documents: Record<string, ResearchDocument>): PatternCanvas {
  const members = patternMembers(pattern, locale);
  const page: CanvasDocument['pages'][number] = { id: 'comparison', name: locale === 'en' ? 'Comparison' : '产品对照', artboards: [], notes: [], groups: [], images: [], guides: [] };
  const evidence: PatternCanvas['evidence'] = {};
  const columnWidth = 980;
  const evidenceSlots = [600, 280];
  const noteWidth = 448;
  const rowGap = 30;
  const snapshotRows = members.map((member) => Array.from(new Map(pattern.dimensions.flatMap(({ id }) =>
    (member.comparisons[id]?.snapshots ?? []).map((snapshot) => [snapshot.id, snapshot] as const))).values()));
  const rowHeight = (row: number) => Math.max(160, ...snapshotRows.flatMap((links, memberIndex) =>
    links.slice(row * 2, row * 2 + 2).map((link, slot) => {
      const image = documents[members[memberIndex].slug]?.snapshots.find((item) => item.id === link.id)?.image;
      const { width, height } = image ?? link.viewport;
      return Math.min(570, evidenceSlots[slot] * height / width) + 100;
    })));
  const rows = Math.ceil(Math.max(0, ...snapshotRows.map((items) => items.length)) / 2);
  const evidenceHeights = Array.from({ length: rows }, (_, index) => rowHeight(index));
  const noteStart = 55 + evidenceHeights.reduce((sum, height) => sum + height, 0);
  const noteHeights = Array.from({ length: Math.ceil(pattern.dimensions.length / 2) }, (_, row) =>
    Math.max(180, ...pattern.dimensions.slice(row * 2, row * 2 + 2).flatMap(({ id }) => members.map((member) => {
      const text = member.comparisons[id]?.summary ?? '';
      return 115 + Math.ceil(text.length / (member.locale === 'en' ? 54 : 27)) * 25;
    }))));
  members.forEach((member, memberIndex) => {
    const x = memberIndex * (columnWidth + 100);
    page.groups.push({ id: patternGroupId(member), title: member.title, x, y: 0, width: columnWidth,
      height: noteStart + noteHeights.reduce((sum, height) => sum + height, 0) + 30, badge: member.version?.slice(0, 24) ?? '', tone: 'neutral' });
    snapshotRows[memberIndex].forEach((link, index) => {
      const snapshot = documents[member.slug]?.snapshots.find((item) => item.id === link.id);
      const file = snapshot?.image.file ?? link.preview;
      const size = snapshot?.image ?? link.viewport;
      const id = patternImageId(member, link.id);
      const slot = index % 2;
      const left = x + 30 + (slot ? evidenceSlots[0] + rowGap : 0);
      const y = 55 + evidenceHeights.slice(0, Math.floor(index / 2)).reduce((sum, height) => sum + height, 0);
      if (file) page.images.push({ id, title: `${link.title} · ${link.viewport.width} × ${link.viewport.height}`, filename: file,
        url: evidenceUrl(member.slug, link.id, file), x: left, y, width: Math.min(evidenceSlots[slot], 570 * size.width / size.height) });
      else page.notes.push({ id, title: link.title, body: locale === 'en' ? 'Evidence unavailable' : '证据暂不可用', x: left, y, width: evidenceSlots[slot] });
      if (snapshot) evidence[id] = { slug: member.slug, snapshot };
    });
    pattern.dimensions.forEach((dimension, index) => {
      const observation = member.comparisons[dimension.id];
      page.notes.push({ id: patternNoteId(member, dimension.id), title: localized(dimension.label, locale),
        body: `${observationStatus(observation?.status, locale)}

${observation?.summary || (locale === 'en' ? 'No observation recorded.' : '暂无观察记录。')}`,
        x: x + 30 + (index % 2) * (noteWidth + rowGap), y: noteStart + noteHeights.slice(0, Math.floor(index / 2)).reduce((sum, height) => sum + height, 0), width: noteWidth, tone: 'neutral' });
    });
  });
  const signature = JSON.stringify(page);
  const revision = Array.from(signature).reduce((hash, character) => Math.imul(hash ^ character.codePointAt(0)!, 16777619), 2166136261) >>> 0;
  const study: LoadedStudy = { manifest: { slug: `pattern:${pattern.id}:${locale}:${revision.toString(36)}`, title: localized(pattern.title, locale), subtitle: localized(pattern.question, locale),
    category: '', platform: '', status: '', tags: [], updatedAt: '', views: [] }, callouts: [], initialAnnotations: [],
    initialCanvas: { version: 2, activePageId: page.id, pages: [page] }, loadSpecimen: async () => ({ default: () => null }) };
  return { study, pattern, members, evidence };
}
