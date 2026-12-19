import { studyHref } from './research.mjs';

export function annotationHref(slug, item) {
  const { anchor } = item;
  if (anchor?.kind === 'document') return studyHref(slug, true, { section: anchor.sectionId, annotation: item.id });
  if (anchor?.kind === 'evidence') return studyHref(slug, true, { snapshot: anchor.snapshotId, annotation: item.id });
}

export function formatAnnotationAnchor(item) {
  const { anchor } = item;
  if (anchor?.kind === 'document') return anchor.sectionId ? `section=${anchor.sectionId}` : 'document';
  if (anchor?.kind === 'evidence') return `snapshot=${anchor.snapshotId}`;
  if (anchor?.kind === 'node') {
    return `image=${anchor.nodeTitle || anchor.nodeId} (page=${anchor.pageId}, ${Math.round(anchor.xPct * 100)}%, ${Math.round(anchor.yPct * 100)}%)`;
  }
  if (anchor?.kind === 'canvas') {
    return `canvas (page=${anchor.pageId}, x=${Math.round(anchor.x)}, y=${Math.round(anchor.y)})`;
  }
  return `view=${item.view}`;
}
