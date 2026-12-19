import { ArrowLeft } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { CanvasTooltip } from './CanvasTooltip';

const siteHomeUrl = import.meta.env.VITE_SITE_HOME_URL?.trim();

export function SiteHomeLink({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n();
  if (!siteHomeUrl) return null;

  const label = t('app.website');
  return <CanvasTooltip label={label}>
    <a href={siteHomeUrl} aria-label={label}
      className="inline-flex h-6 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-full border border-(--cl-border) px-1.5 text-(length:--cl-font-caption) text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--cl-accent)">
      <ArrowLeft aria-hidden="true" className="size-3" />
      <span className={compact ? 'hidden lg:inline' : 'hidden min-[380px]:inline'}>{label}</span>
    </a>
  </CanvasTooltip>;
}
