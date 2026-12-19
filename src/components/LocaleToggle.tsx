import { useI18n } from '../lib/i18n';
import { CanvasTooltip } from './CanvasTooltip';

export function LocaleToggle({ className }: { className: string }) {
  const { locale, toggleLocale, t } = useI18n();
  const isChinese = locale === 'zh-CN';
  const label = t(isChinese ? 'app.switchToEnglish' : 'app.switchToChinese');

  return (
    <CanvasTooltip label={label}><button
      type="button"
      onClick={toggleLocale}
      aria-label={label}
      className={`inline-flex shrink-0 items-center justify-center rounded-(--cl-radius-control) border border-(--cl-border) bg-(--cl-surface) px-2 text-(length:--cl-font-caption) font-medium text-(color:--cl-text-subtle) transition-colors hover:bg-(--cl-hover) hover:text-(color:--cl-text) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--cl-accent) ${className}`}
    >
      <span lang={isChinese ? 'en' : 'zh-CN'}>{isChinese ? 'EN' : '中'}</span>
    </button></CanvasTooltip>
  );
}
