import { useState } from 'react';
import { Check, ChevronDown, Copy, Files, Link2, Pencil, Plus, Trash2 } from 'lucide-react';
import type { CanvasPage } from '../lib/canvasLayout';
import { useI18n } from '../lib/i18n';
import { canvasHref, copyDeepLink } from '../lib/research-routes';
import { CanvasPopover, canvasPillClass, menuItemClass } from './CanvasPopover';
import { CanvasTooltip } from './CanvasTooltip';

interface CanvasPageSwitcherProps {
  pages: readonly CanvasPage[];
  activePageId: string;
  onSelect: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onAdd: (source?: CanvasPage) => void;
  onRemove: (id: string) => void;
  slug: string;
}

const rowAction = 'shrink-0 rounded-(--cl-radius-control) p-1.5 text-(color:--cl-text-subtle) hover:bg-(--cl-hover) disabled:opacity-35';

export function CanvasPageSwitcher({ pages, activePageId, onSelect, onRename, onAdd, onRemove, slug }: CanvasPageSwitcherProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const index = pages.findIndex((page) => page.id === activePageId);
  const active = pages[index];
  const label = t('canvas.pages', { name: active.name });

  return (
    <CanvasPopover open={open} onOpenChange={(next) => { setOpen(next); if (!next) setEditing(null); }}
      panelClassName="w-64" tooltip={{ label }} trigger={
        <button type="button" className={`${canvasPillClass} h-6 max-w-48 text-(length:--cl-font-caption)`} aria-label={label}>
          <Files aria-hidden="true" className="size-3 shrink-0" />
          <span className="truncate">{active.name}</span>
          {pages.length > 1 && <span className="shrink-0 font-mono tabular-nums">{index + 1}/{pages.length}</span>}
          <ChevronDown aria-hidden="true" className="size-3 shrink-0" />
        </button>
      }>
      {(close) => <>
        {pages.map((page) => (
          <div key={page.id} className="flex items-center gap-0.5">
            {editing?.id === page.id ? (
              <form className="min-w-0 flex-1 px-1" onSubmit={(event) => {
                event.preventDefault();
                const name = editing.name.trim();
                if (name) { onRename(page.id, name); close(); }
              }}>
                <input autoFocus aria-label={t('canvas.pageName')} value={editing.name} onFocus={(event) => event.target.select()}
                  onChange={(event) => setEditing({ id: page.id, name: event.target.value })}
                  className="w-full rounded-(--cl-radius-control) border border-(--cl-accent) bg-(--cl-bg) px-1.5 py-1 text-(length:--cl-font-body) outline-none" />
              </form>
            ) : (
              <button type="button" data-menu-item aria-pressed={page.id === activePageId}
                className={`${menuItemClass} min-w-0 flex-1`} onClick={() => { close(); onSelect(page.id); }}>
                <CanvasTooltip label={page.name}><span className="truncate">{page.name}</span></CanvasTooltip>
                {page.id === activePageId && <Check aria-hidden="true" className="size-3.5 shrink-0" />}
              </button>
            )}
            <CanvasTooltip label={t('canvas.renamePage')}><button type="button" className={rowAction} aria-label={t('canvas.renamePage')}
              onClick={() => setEditing({ id: page.id, name: page.name })}>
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
            <CanvasTooltip label={t('canvas.removePage')}><button type="button" className={`${rowAction} enabled:hover:text-(color:--cl-danger-text)`} disabled={pages.length === 1}
              aria-label={t('canvas.removePage')} onClick={() => { close(); onRemove(page.id); }}>
              <Trash2 aria-hidden="true" className="size-3" />
            </button></CanvasTooltip>
          </div>
        ))}
        <div className="mt-1 border-t border-(--cl-border) pt-1">
          <button type="button" data-menu-item className={`${menuItemClass} justify-start`} onClick={() => { close(); onAdd(); }}>
            <Plus aria-hidden="true" className="size-3.5 shrink-0" />{t('canvas.addPage')}
          </button>
        </div>
      </>}
    </CanvasPopover>
  );
}
