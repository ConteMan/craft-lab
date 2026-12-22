import { ArrowLeft } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { CanvasTooltip } from './CanvasTooltip';

const siteHomeUrl = import.meta.env.VITE_SITE_HOME_URL?.trim();

export const siteHomeEnabled = Boolean(siteHomeUrl);

export function SiteHomeLink({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n();
  if (!siteHomeUrl) return null;

  const label = t('app.website');
  return <CanvasTooltip label={label}>
    <a href={siteHomeUrl} aria-label={label}
      className={`inline-flex shrink-0 items-center justify-center gap-1 whitespace-nowrap text-(length:--cl-font-caption) text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--cl-accent) ${compact
        ? 'size-7 rounded-(--cl-radius-control)' : 'h-7 rounded-(--cl-radius-control) px-1.5'}`}>
      <ArrowLeft aria-hidden="true" className={compact ? 'size-3.5' : 'size-3'} />
      {!compact && <span className="hidden min-[380px]:inline">{label}</span>}
    </a>
  </CanvasTooltip>;
}
