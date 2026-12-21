import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Check, ChevronDown, Copy, Files, GripVertical, Link2, Pencil, Plus, Trash2 } from 'lucide-react';
import type { CanvasPage } from '../lib/canvasLayout';
import { useI18n } from '../lib/i18n';
import { canvasHref, copyDeepLink } from '../lib/research-routes';
import { CanvasPopover, canvasPillClass, menuItemClass } from './CanvasPopover';
import { CanvasTooltip } from './CanvasTooltip';

interface CanvasPageSwitcherProps {
  pages: readonly CanvasPage[];
  activePageId: string;
  onSelect: (id: string) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onRename: (id: string, name: string) => void;
  onAdd: (source?: CanvasPage) => void;
  onRemove: (id: string) => void;
  slug: string;
}

interface PageDrag {
  id: string;
  pointerId: number;
  startY: number;
  clientY: number;
  frame: number | null;
}

const rowAction = 'shrink-0 rounded-(--cl-radius-control) p-1.5 text-(color:--cl-text-subtle) enabled:hover:bg-(--cl-pressed) enabled:hover:text-(color:--cl-text) focus-visible:outline-2 focus-visible:outline-(--cl-accent) disabled:opacity-35';

function getDropIndex(list: HTMLDivElement, fromIndex: number, clientY: number) {
  const rows = Array.from(list.children);
  const nextRow = rows.findIndex((row) => {
    const { top, height } = row.getBoundingClientRect();
    return clientY < top + height / 2;
  });
  const insertion = nextRow === -1 ? rows.length : nextRow;
  return insertion > fromIndex ? insertion - 1 : insertion;
}

export function CanvasPageSwitcher({ pages, activePageId, onSelect, onReorder, onRename, onAdd, onRemove, slug }: CanvasPageSwitcherProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [drop, setDrop] = useState<{ id: string; index: number } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<PageDrag | null>(null);
  const reorderFocus = useRef<HTMLButtonElement | null>(null);
  const index = pages.findIndex((page) => page.id === activePageId);
  const draggedIndex = drop ? pages.findIndex((page) => page.id === drop.id) : -1;
  const active = pages[index];
  const label = t('canvas.pages', { name: active.name });

  useEffect(() => () => {
    const frame = dragRef.current?.frame;
    if (frame != null) cancelAnimationFrame(frame);
  }, []);

  useLayoutEffect(() => {
    const button = reorderFocus.current;
    if (!button) return;
    reorderFocus.current = null;
    button.focus({ preventScroll: true });
    button.scrollIntoView({ block: 'nearest' });
  }, [pages]);

  function reorderWithKeyboard(event: KeyboardEvent<HTMLButtonElement>, fromIndex: number) {
    if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
    event.preventDefault();
    const toIndex = fromIndex + (event.key === 'ArrowUp' ? -1 : 1);
    if (editing || dragRef.current || toIndex < 0 || toIndex >= pages.length) return;
    reorderFocus.current = event.currentTarget;
    onReorder(fromIndex, toIndex);
  }

  function startDrag(event: PointerEvent<HTMLButtonElement>, id: string) {
    if (editing || dragRef.current || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { id, pointerId: event.pointerId, startY: event.clientY, clientY: event.clientY, frame: null };
  }

  function moveDrag(event: PointerEvent<HTMLButtonElement>, fromIndex: number) {
    const drag = dragRef.current;
    const list = listRef.current;
    const panel = list?.closest<HTMLElement>('[role="dialog"]');
    if (!drag || drag.pointerId !== event.pointerId || !list || !panel) return;
    drag.clientY = event.clientY;
    if (drag.frame !== null || Math.abs(drag.clientY - drag.startY) < 4) return;

    const updateDrop = () => {
      if (dragRef.current !== drag) return;
      const { top, bottom } = panel.getBoundingClientRect();
      const edge = 24;
      if (drag.clientY < top + edge) panel.scrollTop -= 6;
      else if (drag.clientY > bottom - edge) panel.scrollTop += 6;
      const nextIndex = getDropIndex(list, fromIndex, drag.clientY);
      setDrop((current) => current?.id === drag.id && current.index === nextIndex ? current : { id: drag.id, index: nextIndex });
      drag.frame = requestAnimationFrame(updateDrop);
    };

    updateDrop();
  }

  function cancelDrag() {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    if (drag.frame !== null) cancelAnimationFrame(drag.frame);
    setDrop(null);
  }

  function finishDrag(event: PointerEvent<HTMLButtonElement>, fromIndex: number) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const list = listRef.current;
    const toIndex = list && drag.frame !== null ? getDropIndex(list, fromIndex, event.clientY) : fromIndex;
    cancelDrag();
    if (!editing && toIndex !== fromIndex) onReorder(fromIndex, toIndex);
  }

  return (
    <CanvasPopover open={open} onOpenChange={(next) => {
      setOpen(next);
      if (!next) { setEditing(null); cancelDrag(); }
    }} focusPanelOnPointerOpen panelClassName="w-68" tooltip={{ label }} trigger={
        <button type="button" className={`${canvasPillClass} h-6 max-w-48 text-(length:--cl-font-caption)`} aria-label={label}>
          <Files aria-hidden="true" className="size-3 shrink-0" />
          <span className="truncate">{active.name}</span>
          {pages.length > 1 && <span className="shrink-0 font-mono tabular-nums">{index + 1}/{pages.length}</span>}
          <ChevronDown aria-hidden="true" className="size-3 shrink-0" />
        </button>
      }>
      {(close) => <>
        <div ref={listRef} className="flex flex-col gap-0.5">
          {pages.map((page, rowIndex) => {
            const selected = page.id === activePageId;
            const dragging = page.id === drop?.id;
            const showDrop = drop?.index === rowIndex && !dragging;
            const dropAbove = rowIndex < draggedIndex;
            return <div key={page.id} className="group relative rounded-(--cl-radius-control) transition-colors hover:bg-(--cl-hover)">
              {showDrop && <span aria-hidden="true" className={`pointer-events-none absolute inset-x-0 h-px bg-(--cl-text-subtle) ${dropAbove ? '-top-px' : '-bottom-px'}`} />}
              <div className={`flex min-h-8 items-center gap-0.5 px-1 ${dragging ? 'opacity-55' : ''}`}>
                {pages.length > 1 && (
                  <CanvasTooltip label={t('canvas.reorderPage')}>
                    <button type="button" tabIndex={-1} disabled={Boolean(editing)} aria-label={t('canvas.reorderPage')}
                      className={`grid size-5 shrink-0 touch-none place-items-center rounded-(--cl-radius-control) text-(color:--cl-text-subtle) transition-opacity enabled:cursor-grab enabled:active:cursor-grabbing enabled:group-hover:opacity-100 enabled:group-focus-within:opacity-100 disabled:opacity-0 ${dragging ? 'opacity-100' : 'opacity-35'}`}
                      onPointerDown={(event) => startDrag(event, page.id)} onPointerMove={(event) => moveDrag(event, rowIndex)}
                      onPointerUp={(event) => finishDrag(event, rowIndex)} onPointerCancel={cancelDrag} onLostPointerCapture={cancelDrag}>
                      <GripVertical aria-hidden="true" className="size-3.5" />
                    </button>
                  </CanvasTooltip>
                )}
                {editing?.id === page.id ? (
                  <form className="min-w-0 flex-1 px-1" onSubmit={(event) => {
                    event.preventDefault();
                    const name = editing.name.trim();
                    if (name) { onRename(page.id, name); close(); }
                  }}>
                    <input autoFocus aria-label={t('canvas.pageName')} value={editing.name} onFocus={(event) => event.target.select()}
                      onChange={(event) => setEditing({ id: page.id, name: event.target.value })}
                      className="w-full rounded-(--cl-radius-control) border border-(--cl-border-strong) bg-(--cl-bg) px-1.5 py-1 text-(length:--cl-font-body) outline-none" />
                  </form>
                ) : (
                  <button type="button" data-menu-item aria-pressed={selected} aria-keyshortcuts={pages.length > 1 ? 'Alt+ArrowUp Alt+ArrowDown' : undefined}
                    className={`flex min-w-0 flex-1 rounded-(--cl-radius-control) px-1.5 py-1.5 text-left text-(length:--cl-font-body) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--cl-accent) ${selected ? 'font-medium text-(color:--cl-text)' : 'text-(color:--cl-text-subtle)'}`}
                    onKeyDown={(event) => reorderWithKeyboard(event, rowIndex)} onClick={() => { close(); onSelect(page.id); }}>
                    <CanvasTooltip label={page.name}><span className="truncate">{page.name}</span></CanvasTooltip>
                  </button>
                )}
                <div className={`flex shrink-0 items-center gap-0.5 transition-opacity ${copiedLinkId === page.id ? 'opacity-100' : 'pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100'}`}>
                  <CanvasTooltip label={t('canvas.renamePage')}><button type="button" className={rowAction} aria-label={t('canvas.renamePage')}
                    onClick={() => { cancelDrag(); setEditing({ id: page.id, name: page.name }); }}>
                    <Pencil aria-hidden="true" className="size-3" />
                  </button></CanvasTooltip>
                  <CanvasTooltip label={t('canvas.duplicatePage')}><button type="button" className={rowAction} aria-label={t('canvas.duplicatePage')}
                    onClick={() => { close(); onAdd(page); }}>
                    <Copy aria-hidden="true" className="size-3" />
                  </button></CanvasTooltip>
                  <CanvasTooltip label={t('canvas.copyPageLink')}><button type="button" data-copy-page-link className={rowAction} aria-label={t('canvas.copyPageLink')}
                    onClick={(event) => {
                      void copyDeepLink(canvasHref(slug, { page: page.id }), event.altKey ? 'relative' : 'absolute').then(() => {
                        setCopiedLinkId(page.id);
                        window.setTimeout(() => setCopiedLinkId((current) => current === page.id ? null : current), 1400);
                      }).catch(() => {});
                    }}>
                    {copiedLinkId === page.id ? <Check aria-hidden="true" className="size-3" /> : <Link2 aria-hidden="true" className="size-3" />}
                  </button></CanvasTooltip>
                  <CanvasTooltip label={t('canvas.removePage')}><button type="button" className={rowAction} disabled={pages.length === 1}
                    aria-label={t('canvas.removePage')} onClick={() => { close(); onRemove(page.id); }}>
                    <Trash2 aria-hidden="true" className="size-3" />
                  </button></CanvasTooltip>
                </div>
                <Check aria-hidden="true" className={`mx-1 size-3.5 shrink-0 text-(color:--cl-text) ${selected ? '' : 'invisible'}`} />
              </div>
            </div>;
          })}
        </div>
        <div className="mt-1 border-t border-(--cl-border) pt-1">
          <button type="button" data-menu-item className={`${menuItemClass} justify-start`} onClick={() => { close(); onAdd(); }}>
            <Plus aria-hidden="true" className="size-3.5 shrink-0" />{t('canvas.addPage')}
          </button>
        </div>
      </>}
    </CanvasPopover>
  );
}
