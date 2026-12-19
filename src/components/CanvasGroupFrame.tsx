import { ArrowUpRight, BookOpen, Check, ChevronDown, GripHorizontal, Palette, Scan, Tag, Trash2 } from 'lucide-react';
import { clampGroupHeight, clampGroupWidth, GROUP_BADGE_MAX_LENGTH, GROUP_HEADER_HEIGHT, GROUP_TONES, resizeHandleStyle,
  type CanvasGroupNode, type GroupTone, type GroupVerdict } from '../lib/canvasLayout';
import type { PatternMember } from '../lib/research-types';
import { useI18n } from '../lib/i18n';
import type { StartCanvasDrag } from './CanvasNoteCard';
import { CanvasPopover, canvasPillClass, menuItemClass } from './CanvasPopover';
import { CanvasTooltip } from './CanvasTooltip';

export const groupToneColors: Record<GroupTone, string> = {
  neutral: 'var(--cl-text-muted)', accent: 'var(--cl-accent)', success: 'var(--cl-success)', warning: 'var(--cl-warning)',
};

interface CanvasGroupFrameProps {
  node: CanvasGroupNode;
  member?: PatternMember;
  zoom: number;
  active: boolean;
  onActivate: () => void;
  onChange: (patch: Partial<CanvasGroupNode>) => void;
  onDrag: StartCanvasDrag;
  onMove: (event: Parameters<StartCanvasDrag>[0]) => void;
  onFit: () => void;
  onRemove: () => void;
}

const verdicts = ['compare', 'recommended', 'pending', ''] as const satisfies readonly GroupVerdict[];
const handles = [
  { id: 'width', className: 'inset-y-2 cursor-ew-resize' },
  { id: 'height', className: 'inset-x-2 cursor-ns-resize' },
  { id: 'both', className: 'cursor-nwse-resize' },
] as const;
const action = 'grid size-6 shrink-0 place-items-center rounded-(--cl-radius-control) hover:bg-(--cl-hover)';

export function CanvasGroupFrame({ node, member, zoom, active, onActivate, onChange, onDrag, onMove, onFit, onRemove }: CanvasGroupFrameProps) {
  const { t, locale } = useI18n();
  const tone = node.tone ?? 'neutral';
  const color = groupToneColors[tone];
  const badge = node.badge ?? '';
  const invZoom = zoom > 0 ? 1 / zoom : 1;
  const screenWidth = node.width * zoom;
  const compactActions = screenWidth < (member ? 440 : 260);
  const compactBadge = screenWidth < 100;
  function verdictLabel(value: GroupVerdict) {
    return t(value ? `canvas.verdict.${value}` : 'canvas.clearBadge');
  }
  const preset = verdicts.find((value) => value === badge);
  const badgeText = preset ? verdictLabel(preset) : badge;

  function toneOptions(close: () => void) {
    return GROUP_TONES.map((option) => <button key={option} type="button" data-menu-item className={menuItemClass}
      aria-pressed={tone === option} onClick={() => { onChange({ tone: option }); close(); }}>
      <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: groupToneColors[option] }} />
      <span className="mr-auto">{t(`canvas.tone.${option}`)}</span>
      {tone === option && <Check aria-hidden="true" className="size-3.5 shrink-0" />}
    </button>);
  }

  return (
    <section data-canvas-group={node.id} data-tone={tone} className="group/frame pointer-events-none absolute select-none rounded-(--cl-radius-panel)"
      style={{ left: node.x, top: node.y, width: node.width, height: node.height,
        outline: `${1.5 * invZoom}px dashed color-mix(in srgb, ${color} ${active ? 76 : 50}%, transparent)`,
        backgroundColor: `color-mix(in srgb, ${color} 5%, transparent)` }}>
      <div data-canvas-group-label className="pointer-events-auto absolute bottom-full left-0 flex touch-none items-center gap-0.5 px-1 text-(color:--cl-text-subtle)"
        style={{ width: screenWidth, height: GROUP_HEADER_HEIGHT, transform: `scale(${invZoom})`, transformOrigin: 'bottom left' }} onFocus={onActivate} onPointerDown={(event) => {
          onActivate();
          if (!(event.target as Element).closest('input, button, a, [data-floating-ui]')) onMove(event);
        }}>
        <CanvasTooltip label={t('canvas.moveGroup')}><span className="grid size-5 shrink-0 cursor-grab place-items-center active:cursor-grabbing">
          <GripHorizontal aria-hidden="true" className="size-4" />
        </span></CanvasTooltip>
        <CanvasTooltip label={node.title}><input value={node.title} aria-label={t('canvas.groupTitle')} placeholder={t('canvas.groupTitle')}
          onChange={(event) => onChange({ title: event.target.value })}
          className="min-w-0 flex-1 rounded-(--cl-radius-control) bg-transparent px-1 py-0.5 text-(length:--cl-font-body) font-semibold text-(color:--cl-text) outline-none focus:bg-(--cl-surface-solid) focus-visible:ring-1 focus-visible:ring-(--cl-accent)" /></CanvasTooltip>
        {member && <>
          <CanvasTooltip label={locale === 'en' ? 'Open case canvas' : '打开案例画布'}><a className={action} aria-label={locale === 'en' ? 'Open case canvas' : '打开案例画布'} href={`#/study/${member.slug}`}><ArrowUpRight size={15} /></a></CanvasTooltip>
          <CanvasTooltip label={locale === 'en' ? 'Read teardown' : '阅读拆解'}><a className={action} aria-label={locale === 'en' ? 'Read teardown' : '阅读拆解'} href={member.href}><BookOpen size={14} /></a></CanvasTooltip>
        </>}
        <CanvasPopover panelClassName="w-56" tooltip={{ label: t('canvas.groupBadge') }} trigger={
          <button type="button" aria-label={t('canvas.groupBadge')}
            className={`${canvasPillClass} h-5 shrink-0 text-(length:--cl-font-caption) ${compactBadge ? 'px-1!' : ''} ${badge === 'recommended' ? 'bg-(--cl-success)/10 text-(color:--cl-success-text)' : ''}`}
            style={{ maxWidth: Math.max(22, Math.min(112, screenWidth * 0.4)) }}>
            {!compactBadge && badgeText ? <span className="truncate">{badgeText}</span> : <Tag aria-hidden="true" className="size-3" />}
            {!compactBadge && <ChevronDown aria-hidden="true" className="size-3 shrink-0" />}
          </button>
        }>
          {(close) => <>
            {verdicts.map((option) => <button key={option} type="button" data-menu-item className={menuItemClass} aria-pressed={badge === option}
              onClick={() => { onChange({ badge: option }); close(); }}>
              {verdictLabel(option)}{badge === option && <Check aria-hidden="true" className="size-3.5" />}
            </button>)}
            <form className="mt-1 border-t border-(--cl-border) p-1" onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              onChange({ badge: String(data.get('badge') ?? '').trim() });
              close();
            }}>
              <input name="badge" maxLength={GROUP_BADGE_MAX_LENGTH} aria-label={t('canvas.customBadge')}
                placeholder={t('canvas.customBadge')} defaultValue={verdicts.some((value) => value === badge) ? '' : badge}
                className="w-full rounded-(--cl-radius-control) border border-(--cl-border-strong) bg-(--cl-bg) px-2 py-1 text-(length:--cl-font-body) outline-none focus:border-(--cl-accent)" />
            </form>
            {compactActions && <div className="mt-1 border-t border-(--cl-border) pt-1">
              <button type="button" data-menu-item className={menuItemClass} onClick={() => { close(); onFit(); }}>
                <Scan aria-hidden="true" className="size-3.5 shrink-0" /><span className="mr-auto">{t('canvas.fitGroup')}</span>
              </button>
              <div className="px-2 pt-1 text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">{t('canvas.groupTone')}</div>
              {toneOptions(close)}
              <button type="button" data-menu-item className={menuItemClass} onClick={() => { close(); onRemove(); }}>
                <Trash2 aria-hidden="true" className="size-3.5 shrink-0" /><span className="mr-auto">{t('canvas.removeGroup')}</span>
              </button>
            </div>}
          </>}
        </CanvasPopover>
        {!compactActions && <div className={`flex shrink-0 items-center ${active ? '' : 'opacity-40 group-hover/frame:opacity-100 group-focus-within/frame:opacity-100'}`}>
          <CanvasTooltip label={t('canvas.fitGroup')}><button type="button" className={action} aria-label={t('canvas.fitGroup')} onClick={onFit}>
            <Scan aria-hidden="true" className="size-3.5" />
          </button></CanvasTooltip>
          <CanvasPopover panelClassName="w-36" tooltip={{ label: t('canvas.groupTone') }} trigger={
            <button type="button" className={action} aria-label={t('canvas.groupTone')}>
              <Palette aria-hidden="true" className="size-3.5" />
            </button>
          }>
            {toneOptions}
          </CanvasPopover>
          <CanvasTooltip label={t('canvas.removeGroup')}><button type="button" className={`${action} hover:text-(color:--cl-danger-text)`} aria-label={t('canvas.removeGroup')} onClick={onRemove}>
            <Trash2 aria-hidden="true" className="size-3.5" />
          </button></CanvasTooltip>
        </div>}
      </div>
      {handles.map(({ id, className }) => (
        <div key={id} data-canvas-group-resize={id} aria-label={t(`canvas.resizeGroup.${id}`)}
          className={`pointer-events-auto absolute touch-none ${className}`} style={resizeHandleStyle(id, zoom)} onPointerDown={(event) => {
            onActivate();
            onDrag(event, node, { kind: 'resize', right: id === 'height' ? undefined : clampGroupWidth,
              bottom: id === 'width' ? undefined : clampGroupHeight, apply: (width, height) => onChange({ width, height }) });
          }} />
      ))}
    </section>
  );
}
