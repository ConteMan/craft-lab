import type { CanvasTarget, Localized } from './research-types';
import type { Locale } from './i18n';

export function teardownHref(slug: string, targets: { section?: string; snapshot?: string; annotation?: string } = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(targets)) if (value) query.set(key, value);
  return `#/study/${encodeURIComponent(slug)}/doc${query.size ? `?${query}` : ''}`;
}

export function canvasHref(slug: string, target: { page?: string; board?: string; callout?: string; annotation?: string } = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(target)) if (value) query.set(key, value);
  return `#/study/${encodeURIComponent(slug)}${query.size ? `?${query}` : ''}`;
}

export function toAbsoluteDeepLink(hash: string) {
  if (typeof window === 'undefined') return hash;
  return `${window.location.origin}${window.location.pathname}${window.location.search}${hash}`;
}

export function replaceRouteHash(hash: string) {
  if (typeof window === 'undefined' || hash === window.location.hash) return;
  window.history.replaceState(null, '', hash);
}

export async function copyDeepLink(hash: string, mode: 'absolute' | 'relative' = 'absolute') {
  const text = mode === 'relative' ? hash : toAbsoluteDeepLink(hash);
  if (!navigator.clipboard?.writeText) throw new Error('Clipboard API unavailable');
  await navigator.clipboard.writeText(text);
  return text;
}

export function readRoute(hash: string) {
  const [path, query] = hash.split('?');
  const params = new URLSearchParams(query);
  const study = path.match(/^#\/study\/([a-z0-9][a-z0-9-]*)(\/doc)?\/?$/);
  const pattern = path.match(/^#\/patterns(?:\/([a-z0-9][a-z0-9-]*))?\/?$/);
  const canvasTarget: CanvasTarget | undefined = params.has('page') || params.has('board') || params.has('callout') || params.has('annotation') ? {
    pageId: params.get('page') ?? '', artboardId: params.get('board') ?? undefined, calloutId: params.get('callout') ?? undefined,
    annotationId: params.get('annotation') ?? undefined,
  } : undefined;
  return { study: study?.[1], teardown: Boolean(study?.[2]), patterns: Boolean(pattern), pattern: pattern?.[1], canvasTarget, params };
}

export function evidenceUrl(slug: string, id: string, file: string) {
  return `${import.meta.env.BASE_URL}study-evidence/${[slug, id, file].map(encodeURIComponent).join('/')}`;
}

export function localized(value: Localized, locale: Locale) {
  return typeof value === 'string' ? value : value[locale] ?? value.en ?? value['zh-CN'] ?? '';
}
