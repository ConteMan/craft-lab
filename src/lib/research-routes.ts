import type { CanvasTarget, Localized } from './research-types';
import type { Locale } from './i18n';

export function teardownHref(slug: string, targets: { section?: string; snapshot?: string; annotation?: string } = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(targets)) if (value) query.set(key, value);
  return `#/study/${encodeURIComponent(slug)}/doc${query.size ? `?${query}` : ''}`;
}

export function readRoute(hash: string) {
  const [path, query] = hash.split('?');
  const params = new URLSearchParams(query);
  const study = path.match(/^#\/study\/([a-z0-9][a-z0-9-]*)(\/doc)?\/?$/);
  const pattern = path.match(/^#\/patterns(?:\/([a-z0-9][a-z0-9-]*))?\/?$/);
  const canvasTarget: CanvasTarget | undefined = params.has('page') || params.has('board') || params.has('callout') ? {
    pageId: params.get('page') ?? '', artboardId: params.get('board') ?? undefined, calloutId: params.get('callout') ?? undefined,
  } : undefined;
  return { study: study?.[1], teardown: Boolean(study?.[2]), patterns: Boolean(pattern), pattern: pattern?.[1], canvasTarget, params };
}

export function evidenceUrl(slug: string, id: string, file: string) {
  return `${import.meta.env.BASE_URL}study-evidence/${[slug, id, file].map(encodeURIComponent).join('/')}`;
}

export function localized(value: Localized, locale: Locale) {
  return typeof value === 'string' ? value : value[locale] ?? value.en ?? value['zh-CN'] ?? '';
}
