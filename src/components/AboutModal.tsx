import { useEffect, useId, useRef, useState } from 'react';
import { ArrowUpRight, Check, Copy, X } from 'lucide-react';
import type { UpdateInfo } from '../../scripts/lib/update-check.mjs';
import { releases } from '../lib/changelog';
import { useI18n } from '../lib/i18n';
import { projectLinks } from '../lib/projectLinks';
import { BrandLogo } from './BrandLogo';
import { CanvasTooltip } from './CanvasTooltip';

const version = `v${__CRAFT_LAB_VERSION__}`;
const commit = __CRAFT_LAB_COMMIT__;
const recentReleases = releases.slice(0, 5);
const linkKeys = ['website', 'changelog', 'github', 'npm'] as const;
const iconControl = 'grid shrink-0 place-items-center rounded-(--cl-radius-control) text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)';

type CopyTarget = 'version' | 'command';

export function AboutModal({ update, onClose }: { update: UpdateInfo | null; onClose: () => void }) {
  const { t, locale } = useI18n();
  const heading = useId();
  const releasesHeading = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const upgradeCodeRef = useRef<HTMLElement>(null);
  const [copyResult, setCopyResult] = useState<{ target: CopyTarget; success: boolean } | null>(null);
  const versionCopied = copyResult?.target === 'version' && copyResult.success;
  const commandCopied = copyResult?.target === 'command' && copyResult.success;
  const copyVersionLabel = t('about.copyVersion');
  const copyCommandLabel = t('about.copyCommand');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousFocus = document.activeElement;
    dialog.showModal();
    dialog.focus({ preventScroll: true });
    return () => {
      dialog.close();
      if (previousFocus instanceof HTMLElement) previousFocus.focus({ preventScroll: true });
    };
  }, []);

  async function copy(target: CopyTarget, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopyResult({ target, success: true });
    } catch {
      const code = upgradeCodeRef.current;
      if (target === 'command' && code) {
        const range = document.createRange();
        range.selectNodeContents(code);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      setCopyResult({ target, success: false });
    }
  }

  return (
    <dialog ref={dialogRef} tabIndex={-1} data-about-modal="true" data-floating-ui="true" aria-labelledby={heading}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-(--cl-radius-panel) border border-(--cl-border) bg-(--cl-surface-solid) p-0 text-(length:--cl-font-body) text-(color:--cl-text) shadow-(--cl-shadow-window) outline-none backdrop:bg-(--cl-canvas)/75 backdrop:backdrop-blur-[2px]">
      <div className="space-y-5 p-5 sm:p-6">
        <header>
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <BrandLogo size={28} mono className="shrink-0" />
              <h2 id={heading} className="text-(length:--cl-font-display) font-semibold tracking-tight">Craft Lab</h2>
              <CanvasTooltip label={versionCopied ? t('about.copied') : copyVersionLabel}>
                <button type="button" aria-label={`${copyVersionLabel} · ${version}${commit ? ` · ${commit}` : ''}`}
                  onClick={() => void copy('version', `Craft Lab ${version}${commit ? ` (${commit})` : ''}`)}
                  className="inline-flex items-center gap-1.5 rounded-(--cl-radius-control) border border-(--cl-border) px-1.5 py-1 font-mono text-(length:--cl-font-caption) leading-none text-(color:--cl-text-subtle) hover:bg-(--cl-hover)">
                  {version}{commit && ` · ${commit}`}
                  {versionCopied ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                </button>
              </CanvasTooltip>
            </div>
            <CanvasTooltip label={t('app.close')}>
              <button type="button" aria-label={t('app.close')} onClick={onClose} className={`${iconControl} size-8`}>
                <X size={16} aria-hidden="true" />
              </button>
            </CanvasTooltip>
          </div>
          <p className="mt-2 text-(color:--cl-text-subtle)">{t('about.description')} · {t('about.license')}</p>
        </header>

        <div className="grid gap-5">
          {update && <section className="rounded-lg bg-(--cl-canvas) p-3.5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h3 className="font-medium">{t('about.updateAvailable')}</h3>
              <span className="font-mono text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">v{update.currentVersion} → v{update.latestVersion}</span>
            </div>
            <div className="mt-2 flex items-center gap-2 rounded-md bg-(--cl-surface-solid) py-1 pr-1 pl-2.5">
              <code ref={upgradeCodeRef} className="min-w-0 flex-1 font-mono text-(length:--cl-font-caption) wrap-anywhere">{update.upgradeCommand}</code>
              <CanvasTooltip label={commandCopied ? t('about.copied') : copyCommandLabel}>
                <button type="button" aria-label={copyCommandLabel} className={`${iconControl} size-7`}
                  onClick={() => void copy('command', update.upgradeCommand)}>
                  {commandCopied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                </button>
              </CanvasTooltip>
            </div>
          </section>}

          <p role="status" className={copyResult && !copyResult.success ? 'text-(color:--cl-text-subtle)' : 'sr-only'}>
            {copyResult && t(copyResult.success ? 'about.copied' : copyResult.target === 'command' ? 'guide.copyFailed' : 'about.copyFailed')}
          </p>

          <nav aria-label={t('about.links')} className="grid grid-cols-2 gap-2">
            {linkKeys.map((key) => <a key={key} href={projectLinks[key]} target="_blank" rel="noreferrer"
              className="flex min-w-0 items-center justify-between gap-1 rounded-md bg-(--cl-canvas) px-3 py-2 font-medium transition-colors hover:bg-(--cl-hover)">
              {t(`about.${key}`)} <ArrowUpRight size={13} aria-hidden="true" className="shrink-0 text-(color:--cl-text-subtle)" />
            </a>)}
          </nav>

          <section aria-labelledby={releasesHeading} className="space-y-2">
            <div className="flex items-center justify-between gap-2 pl-0.5">
              <h3 id={releasesHeading} className="text-(length:--cl-font-caption) font-medium text-(color:--cl-text-muted)">{t('about.recentReleases')}</h3>
              <a href={projectLinks.changelog} target="_blank" rel="noreferrer"
                className="cl-link cl-link-quiet inline-flex items-center gap-1 text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">
                {t('about.fullChangelog')} <ArrowUpRight size={12} aria-hidden="true" />
              </a>
            </div>
            <ol aria-labelledby={releasesHeading} tabIndex={0}
              className="max-h-52 space-y-3.5 overflow-y-auto overscroll-contain rounded-lg bg-(--cl-canvas) p-3.5 focus-visible:-outline-offset-2">
              {recentReleases.map(({ version, date, summary }) => <li key={version}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 font-mono text-(length:--cl-font-caption)">
                  <span className="font-semibold">v{version}</span>
                  <time dateTime={date} className="text-(color:--cl-text-muted)">{date}</time>
                </div>
                <p className="mt-0.5 text-(color:--cl-text-subtle)">{summary[locale]}</p>
              </li>)}
            </ol>
          </section>
        </div>
      </div>
    </dialog>
  );
}
