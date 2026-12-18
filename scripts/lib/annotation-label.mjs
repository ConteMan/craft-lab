export function formatAnnotationAnchor(item) {
  const { anchor } = item;
  if (anchor?.kind === 'node') {
    return `image=${anchor.nodeTitle || anchor.nodeId} (page=${anchor.pageId}, ${Math.round(anchor.xPct * 100)}%, ${Math.round(anchor.yPct * 100)}%)`;
  }
  if (anchor?.kind === 'canvas') {
    return `canvas (page=${anchor.pageId}, x=${Math.round(anchor.x)}, y=${Math.round(anchor.y)})`;
  }
  return `view=${item.view}`;
}
