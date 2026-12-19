import { Check, ChevronDown } from 'lucide-react';
import { CanvasPopover, menuItemClass } from './CanvasPopover';
import type { CanvasTooltipContent } from './CanvasTooltip';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
}

interface SelectFieldProps<T extends string = string> {
  value: T;
  onChange: (value: T) => void;
  options: readonly SelectOption<T>[];
  name?: string;
  id?: string;
  ariaLabel?: string;
  align?: 'left' | 'right' | 'center';
  tooltip?: CanvasTooltipContent;
  triggerClassName?: string;
  panelClassName?: string;
  disabled?: boolean;
}

const defaultTriggerClass =
  'flex h-9 w-full items-center justify-between gap-2 rounded-(--cl-radius-control) border border-(--cl-border-strong) bg-(--cl-bg) px-3 text-left text-(length:--cl-font-body) font-normal text-(color:--cl-text) transition-colors hover:bg-(--cl-hover) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--cl-accent) disabled:opacity-60';

export function SelectField<T extends string = string>({
  value,
  onChange,
  options,
  name,
  id,
  ariaLabel,
  align = 'left',
  tooltip,
  triggerClassName = defaultTriggerClass,
  panelClassName = 'min-w-44',
  disabled = false,
}: SelectFieldProps<T>) {
  const current = options.find((opt) => opt.value === value) ?? options[0];

  return (
    <>
      {name && <input type="hidden" name={name} value={value} />}
      <CanvasPopover
        align={align}
        panelClassName={panelClassName}
        tooltip={tooltip}
        trigger={
          <button
            id={id}
            type="button"
            disabled={disabled}
            aria-label={ariaLabel ? `${ariaLabel} · ${current?.label ?? ''}` : current?.label}
            className={triggerClassName}
          >
            <span className="truncate">{current?.label}</span>
            <ChevronDown size={13} aria-hidden="true" className="shrink-0 text-(color:--cl-text-subtle)" />
          </button>
        }
      >
        {(close) =>
          options.map((option) => (
            <button
              key={option.value}
              type="button"
              data-menu-item
              aria-pressed={option.value === value}
              className={menuItemClass}
              onClick={() => {
                onChange(option.value);
                close();
              }}
            >
              <span>{option.label}</span>
              {option.value === value && <Check size={14} aria-hidden="true" className="shrink-0" />}
            </button>
          ))
        }
      </CanvasPopover>
    </>
  );
}
