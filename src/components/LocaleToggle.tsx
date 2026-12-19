import { Check, Languages } from 'lucide-react';
import { useI18n, type Locale } from '../lib/i18n';
import { CanvasPopover, menuItemClass } from './CanvasPopover';

const LOCALE_OPTIONS: readonly { value: Locale; label: string }[] = [
  { value: 'zh-CN', label: '简体中文' },
  { value: 'en', label: 'English' },
];

export function LocaleToggle({ className = '' }: { className?: string }) {
  const { locale, setLocale } = useI18n();
  const current = LOCALE_OPTIONS.find((item) => item.value === locale) ?? LOCALE_OPTIONS[0];
  const tooltipLabel = locale === 'zh-CN' ? `语言 · ${current.label}` : `Language · ${current.label}`;

  return (
    <CanvasPopover
      align="right"
      panelClassName="w-36"
      tooltip={{ label: tooltipLabel }}
      trigger={
        <button
          type="button"
          aria-label={tooltipLabel}
          className={`grid size-8 shrink-0 place-items-center rounded-(--cl-radius-control) text-(color:--cl-text-subtle) transition-colors hover:bg-(--cl-hover) hover:text-(color:--cl-text) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--cl-accent) ${className}`}
        >
          <Languages size={15} strokeWidth={1.75} aria-hidden="true" />
        </button>
      }
    >
      {(close) =>
        LOCALE_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            data-menu-item
            aria-pressed={option.value === locale}
            className={menuItemClass}
            onClick={() => {
              setLocale(option.value);
              close();
            }}
          >
            <span lang={option.value}>{option.label}</span>
            {option.value === locale && <Check size={14} aria-hidden="true" className="shrink-0" />}
          </button>
        ))
      }
    </CanvasPopover>
  );
}
