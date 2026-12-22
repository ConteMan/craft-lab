import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { GripHorizontal, MoreHorizontal } from 'lucide-react';
import { NOTE_TONES, noteToneColors, parseNoteHex, resizeHandleStyle, type NoteTone } from '../lib/canvasLayout';
import { useI18n } from '../lib/i18n';
import { CanvasPopover, menuItemClass } from './CanvasPopover';
import { CanvasTooltip } from './CanvasTooltip';

export const noteActionClass = 'grid size-6 shrink-0 place-items-center rounded-(--cl-radius-control) transition-colors hover:bg-(--cl-hover) hover:text-(color:--cl-text) active:bg-(--cl-pressed) disabled:opacity-40';
export const noteFieldClass = 'block w-full min-w-0 rounded-(--cl-radius-control) bg-transparent px-1.5 outline-none focus:bg-(--cl-hover) focus-visible:ring-1 focus-visible:ring-(--cl-accent) placeholder:text-(color:--cl-text-muted)';
export const noteCardClass = 'group/card absolute rounded-(--cl-radius-window) border border-(--cl-border-strong) p-2 text-(color:--cl-text) shadow-(--cl-shadow-small)';
export const noteTitleClass = 'px-1.5 py-0.5 text-(length:--cl-font-title) font-semibold';
export const noteBodyClass = 'mt-0.5 px-1.5 text-(length:--cl-font-body) leading-relaxed';

type ColorChoice = { tone: NoteTone; color?: undefined } | { tone?: undefined; color: string };

function CardColorPicker({ color, disabled, onColor }: {
  color: string;
  disabled: boolean;
  onColor: (choice: ColorChoice) => void;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState(() => parseNoteHex(color) ?? '');
  const picker = useRef<HTMLInputElement>(null);
  const hex = parseNoteHex(draft.trim());

  useEffect(() => {
    const input = picker.current;
    if (!input) return;
    const commit = () => {
      const value = parseNoteHex(input.value);
      if (!disabled && value && value !== color) onColor({ color: value });
    };
    input.addEventListener('change', commit);
    return () => input.removeEventListener('change', commit);
  }, [color, disabled, onColor]);

  function chooseTone(tone: NoteTone) {
    setDraft('');
    if (noteToneColors[tone] !== color) onColor({ tone });
  }

  return <div className="space-y-2 p-1">
    <div className="flex gap-1">
      {NOTE_TONES.map((tone) => {
        const swatch = noteToneColors[tone];
        const label = t(`canvas.tone.${tone}`);
        return <CanvasTooltip key={tone} label={label}><button type="button" className={noteActionClass}
          data-note-tone={tone} data-menu-item aria-label={label} aria-pressed={color === swatch} disabled={disabled}
          onClick={() => chooseTone(tone)}>
          <span className="size-3 rounded-full" style={{ backgroundColor: swatch,
            outline: color === swatch ? `1px solid ${swatch}` : undefined, outlineOffset: 2 }} />
        </button></CanvasTooltip>;
      })}
    </div>
    <form className="flex items-center gap-1 border-t border-(--cl-border) pt-2" onSubmit={(event) => {
      event.preventDefault();
      if (!disabled && hex && hex !== color) onColor({ color: hex });
    }}>
      <input ref={picker} type="color" aria-label={t('canvas.customNoteColor')} disabled={disabled}
        className="size-6 shrink-0 cursor-pointer" value={hex ?? '#808080'}
        onInput={(event) => setDraft(event.currentTarget.value.toUpperCase())} />
      <input type="text" aria-label={t('canvas.noteColorHex')} aria-invalid={Boolean(draft && !hex)}
        className={`${noteFieldClass} w-[7.5ch] py-0.5 font-mono text-(length:--cl-font-caption)`}
        spellCheck={false} maxLength={7} placeholder="#RRGGBB" value={draft}
        onChange={(event) => setDraft(event.target.value)} />
      <button type="submit" className="rounded-(--cl-radius-control) px-1.5 py-0.5 text-(length:--cl-font-caption) hover:bg-(--cl-hover) disabled:opacity-40"
        disabled={disabled || !hex || hex === color}>{t('canvas.applyNoteColor')}</button>
    </form>
    <button type="button" className={menuItemClass} data-menu-item disabled={disabled} onClick={() => chooseTone('neutral')}>
      {t('canvas.resetNoteColor')}
    </button>
  </div>;
}

export function CanvasCardToolbar({ visible, color, disabled = false, moveLabel, onMove, onResetPosition, onColor, primary, more }: {
  visible: boolean;
  color: string;
  disabled?: boolean;
  moveLabel: string;
  onMove: (event: PointerEvent<HTMLElement>) => void;
  onResetPosition?: () => void;
  onColor: (choice: ColorChoice) => void;
  primary: ReactNode;
  more: (close: () => void) => ReactNode;
}) {
  const { t } = useI18n();
  const [panel, setPanel] = useState<'color' | 'more' | null>(null);
  const colorLabel = t('canvas.noteColor');
  const moreLabel = t('canvas.noteMore');

  return <div data-card-toolbar className={`absolute bottom-full left-0 z-10 pb-1.5 ${visible || panel ? '' : 'invisible group-hover/card:visible'}`}>
    <div className="flex touch-none items-center gap-0.5 rounded-(--cl-radius-window) border border-(--cl-border) bg-(--cl-surface-solid) p-0.5 text-(color:--cl-text-subtle) shadow-(--cl-shadow-float)"
      onPointerDown={(event) => {
        const target = event.target as Element;
        if (!disabled && event.currentTarget.contains(target) && !target.closest('button')) onMove(event);
      }}>
      <CanvasTooltip label={moveLabel} side="top"><span data-card-grip onDoubleClick={onResetPosition}
        className="grid size-6 cursor-grab select-none place-items-center active:cursor-grabbing">
        <GripHorizontal aria-hidden="true" className="size-4" />
      </span></CanvasTooltip>
      <CanvasPopover open={panel === 'color'} onOpenChange={(open) => setPanel(open ? 'color' : null)} tooltip={{ label: colorLabel, side: 'top' }}
        trigger={<button type="button" className={noteActionClass} aria-label={colorLabel} disabled={disabled}>
          <span className="size-3 rounded-full" style={{ backgroundColor: color }} />
        </button>}>
        <CardColorPicker color={color} disabled={disabled} onColor={onColor} />
      </CanvasPopover>
      {primary}
      <CanvasPopover open={panel === 'more'} onOpenChange={(open) => setPanel(open ? 'more' : null)} tooltip={{ label: moreLabel, side: 'top' }}
        trigger={<button type="button" className={noteActionClass} aria-label={moreLabel} disabled={disabled}>
          <MoreHorizontal aria-hidden="true" className="size-4" />
        </button>}>
        {more}
      </CanvasPopover>
    </div>
  </div>;
}

export function CanvasCardMenuItem({ children, disabled, danger, onClick, ...attrs }: {
  children: ReactNode;
  disabled?: boolean;
  danger?: boolean;
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...attrs} type="button" data-menu-item disabled={disabled} onClick={onClick}
    className={`${menuItemClass} justify-start whitespace-nowrap disabled:opacity-40 ${danger ? 'hover:bg-(--cl-danger-bg) hover:text-(color:--cl-danger-text) focus-visible:text-(color:--cl-danger-text)' : ''}`}>
    {children}
  </button>;
}

export type CardResizeAxis = 'width' | 'height' | 'both';

const resizeEdges = [
  { axis: 'width', style: 'inset-y-1 cursor-ew-resize', label: 'canvas.resizeNote' },
  { axis: 'height', style: 'inset-x-1 cursor-ns-resize', label: 'canvas.resizeNoteHeight' },
  { axis: 'both', style: 'cursor-nwse-resize', label: 'canvas.resizeNoteBoth' },
] as const;

export function CanvasCardResizeHandles({ zoom, disabled, onResize, onFitHeight }: {
  zoom: number;
  disabled?: boolean;
  onResize: (event: PointerEvent<HTMLElement>, axis: CardResizeAxis) => void;
  onFitHeight: () => void;
}) {
  const { t } = useI18n();
  if (disabled) return null;
  return resizeEdges.map(({ axis, style, label }) => <CanvasTooltip key={axis} label={t(label)}>
    <div data-card-resize={axis} className={`absolute touch-none ${style}`} style={resizeHandleStyle(axis, zoom)}
      onPointerDown={(event) => onResize(event, axis)} onDoubleClick={axis === 'height' ? onFitHeight : undefined} />
  </CanvasTooltip>);
}
