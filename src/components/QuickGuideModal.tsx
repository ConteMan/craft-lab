import { useEffect, useId, useRef, useState } from 'react';
import { ArrowUpRight, Check, CircleHelp, Copy, X } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { projectLinks } from '../lib/projectLinks';
import { CanvasTooltip } from './CanvasTooltip';

const shortcuts = [
  ['guide.pointer', 'V'],
  ['guide.hand', 'H', 'Space'],
  ['guide.annotate', 'C'],
  ['stage.specHint', 'S', '2'],
  ['stage.benchTitle', 'B', '4'],
  ['guide.note', 'N'],
  ['callout.cancelPick', 'Esc'],
  ['guide.group', 'G'],
  ['guide.fit', 'F'],
  ['guide.designSystem', 'D'],
  ['guide.zoom', '⌘ / Ctrl', '+', '−', '0'],
  ['guide.rulers', 'Shift + R'],
  ['guide.reorderPage', '⌥ / Alt + ↑ / ↓'],
  ['canvas.undo', '⌘Z', 'Ctrl+Z'],
  ['canvas.redo', '⌘⇧Z', 'Ctrl+Shift+Z', 'Ctrl+Y'],
  ['guide.nudgeGuide', '↑↓←→'],
  ['guide.disableSnap', 'Alt'],
  ['guide.search', '/'],
  ['guide.toggle', '?'],
] as const;

const commands = [
  'pnpm lab:demo',
  'pnpm lab:new <slug>',
  'pnpm lab:context <slug>',
  'pnpm lab:inbox',
  'pnpm lab:audit',
];

const iconControl = 'grid shrink-0 place-items-center rounded-(--cl-radius-control) text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text) focus-visible:outline-2 focus-visible:outline-(--cl-accent)';

export function handleQuickGuideShortcut(event: KeyboardEvent, toggle: () => void): boolean {
  if (event.key !== '?' || event.repeat || event.defaultPrevented || event.isComposing ||
      event.metaKey || event.ctrlKey || event.altKey) return false;
  const target = event.target as HTMLElement | null;
  if (target?.isContentEditable || target?.closest?.('input, textarea, select, [role="textbox"]')) return false;
  event.preventDefault();
  toggle();
  return true;
}

export function QuickGuideButton({ className, onClick }: { className: string; onClick: () => void }) {
  const { t } = useI18n();
  const label = t('guide.title');
  return <CanvasTooltip label={label} shortcut="?">
    <button type="button" className={className} onClick={onClick} aria-label={label} aria-haspopup="dialog" aria-keyshortcuts="?">
      <CircleHelp size={15} strokeWidth={1.75} aria-hidden="true" />
    </button>
  </CanvasTooltip>;
}

export function QuickGuideModal({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const heading = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [copyResult, setCopyResult] = useState<{ command: string; success: boolean } | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousFocus = document.activeElement;
    dialog.showModal();
    closeRef.current?.focus();
    return () => {
      dialog.close();
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, []);

  async function copy(command: string, code: Element | null) {
    try {
      await navigator.clipboard.writeText(command);
      setCopyResult({ command, success: true });
    } catch {
      if (code) {
        const range = document.createRange();
        range.selectNodeContents(code);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      setCopyResult({ command, success: false });
    }
  }

  return (
    <dialog ref={dialogRef} data-quick-guide-modal="true" data-floating-ui="true" aria-labelledby={heading}
      onKeyDown={(event) => handleQuickGuideShortcut(event.nativeEvent, onClose)}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-(--cl-radius-panel) border border-(--cl-border) bg-(--cl-surface-solid) p-0 text-(length:--cl-font-body) text-(color:--cl-text) shadow-(--cl-shadow-window) backdrop:bg-(--cl-canvas)/75 backdrop:backdrop-blur-[2px]">
      <div>
        <header className="flex items-center justify-between gap-4 border-b border-(--cl-border) px-5 py-3 sm:px-6">
          <h2 id={heading} className="text-(length:--cl-font-display) font-semibold tracking-tight">{t('guide.title')}</h2>
          <CanvasTooltip label={t('app.close')}><button ref={closeRef} type="button" aria-label={t('app.close')} onClick={onClose} className={`${iconControl} size-8`}>
            <X size={16} aria-hidden="true" />
          </button></CanvasTooltip>
        </header>
        <div className="grid gap-6 p-5 sm:grid-cols-[1fr_1.08fr] sm:p-6">
          <section>
            <h3 className="mb-2 font-semibold">{t('guide.shortcuts')}</h3>
            <dl className="divide-y divide-(--cl-border)">
              {shortcuts.map(([label, ...keys]) => <div key={label} className="flex min-h-8 items-center justify-between gap-2 py-1">
                <dt className="text-(color:--cl-text-subtle)">{t(label)}</dt>
                <dd className="flex max-w-[62%] flex-wrap items-center justify-end gap-1">
                  {keys.map((key) => <kbd key={key} className="min-w-5 rounded border border-(--cl-border-strong) bg-(--cl-bg) px-1 py-0.5 text-center font-mono text-[10px] leading-tight">{key}</kbd>)}
                </dd>
              </div>)}
            </dl>
          </section>
          <section>
            <h3 className="mb-2 font-semibold">{t('guide.workflow')}</h3>
            <p className="mb-3 text-(color:--cl-text-subtle)">{t('guide.workflowIntro')}</p>
            <ul className="space-y-1.5">
              {commands.map((command) => <li key={command} className="flex min-w-0 items-center justify-between gap-1 rounded-(--cl-radius-control) border border-(--cl-border) bg-(--cl-bg) py-0.5 pr-0.5 pl-2.5">
                <code className="whitespace-nowrap font-mono text-(length:--cl-font-caption)">{command}</code>
                <CanvasTooltip label={t('guide.copy', { command })}><button type="button" aria-label={t('guide.copy', { command })} className={`${iconControl} size-7`}
                  onClick={(event) => void copy(command, event.currentTarget.previousElementSibling)}>
                  {copyResult?.command === command && copyResult.success ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                </button></CanvasTooltip>
              </li>)}
            </ul>
            <p className="sr-only" role="status">{copyResult && (copyResult.success ? t('guide.copied', { command: copyResult.command }) : t('guide.copyFailed'))}</p>
            <a href={projectLinks.website} target="_blank" rel="noreferrer" className="cl-link mt-4 inline-flex items-center gap-1 text-(color:--cl-text-subtle)">
              {t('guide.website')} <ArrowUpRight size={13} aria-hidden="true" />
            </a>
          </section>
        </div>
      </div>
    </dialog>
  );
}
