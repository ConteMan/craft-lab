import { useEffect, useId, useRef, useState } from 'react';
import { ArrowUpRight, Check, Copy, X } from 'lucide-react';
import type { UpdateInfo } from '../../scripts/lib/update-check.mjs';
import { releaseCategories, releases } from '../lib/changelog';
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
  const closeRef = useRef<HTMLButtonElement>(null);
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
    closeRef.current?.focus({ preventScroll: true });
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
    <dialog ref={dialogRef} data-about-modal="true" data-floating-ui="true" aria-labelledby={heading}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-(--cl-radius-panel) border border-(--cl-border) bg-(--cl-surface-solid) p-0 text-(length:--cl-font-body) text-(color:--cl-text) shadow-(--cl-shadow-window) backdrop:bg-(--cl-canvas)/75 backdrop:backdrop-blur-[2px]">
      <div>
        <header className="border-b border-(--cl-border) px-5 py-4 sm:px-6">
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
              <button ref={closeRef} type="button" aria-label={t('app.close')} onClick={onClose} className={`${iconControl} size-8`}>
                <X size={16} aria-hidden="true" />
              </button>
            </CanvasTooltip>
          </div>
          <p className="mt-2 text-(color:--cl-text-subtle)">{t('about.description')}</p>
          <p className="mt-1 text-(length:--cl-font-caption) text-(color:--cl-text-muted)">{t('about.license')}</p>
        </header>

        <div className="grid gap-4 px-5 py-4 sm:px-6">
          {update && <section className="rounded-(--cl-radius-control) border border-(--cl-border) bg-(--cl-bg) p-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h3 className="font-semibold">{t('about.updateAvailable')}</h3>
              <span className="font-mono text-(length:--cl-font-caption)">v{update.currentVersion} → v{update.latestVersion}</span>
            </div>
            <p className="mt-1 text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">{t('about.installChannel', { channel: update.channel })}</p>
            <div className="mt-2 flex items-center gap-2 rounded-(--cl-radius-control) border border-(--cl-border) bg-(--cl-surface-solid) py-0.5 pr-0.5 pl-2">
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

          <nav aria-label={t('about.links')} className="grid grid-cols-2 gap-1.5">
            {linkKeys.map((key) => <a key={key} href={projectLinks[key]} target="_blank" rel="noreferrer"
              className="flex min-w-0 items-center justify-between gap-1 rounded-(--cl-radius-control) border border-(--cl-border) px-2.5 py-1.5 font-medium hover:bg-(--cl-hover)">
              {t(`about.${key}`)} <ArrowUpRight size={13} aria-hidden="true" className="shrink-0 text-(color:--cl-text-subtle)" />
            </a>)}
          </nav>

          <section aria-labelledby={releasesHeading}>
            <h3 id={releasesHeading} className="font-semibold">{t('about.recentReleases')}</h3>
            <ol aria-labelledby={releasesHeading} tabIndex={0}
              className="mt-1.5 max-h-48 divide-y divide-(--cl-border) overflow-y-auto overscroll-contain border-y border-(--cl-border) pr-2 focus-visible:-outline-offset-2">
              {recentReleases.map(({ version, date, summary, changes }) => <li key={version} className="py-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 font-mono text-(length:--cl-font-caption)">
                  <span className="font-semibold">v{version}</span>
                  <time dateTime={date} className="text-(color:--cl-text-subtle)">{date}</time>
                </div>
                <p className="mt-1">{summary[locale]}</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-(length:--cl-font-caption) text-(color:--cl-text-subtle)">
                  {releaseCategories.flatMap((category) => (changes[category] ?? []).map((change) => <li key={change.en}>{change[locale]}</li>))}
                </ul>
              </li>)}
            </ol>
            <a href={projectLinks.changelog} target="_blank" rel="noreferrer"
              className="cl-link cl-link-quiet mt-2 inline-flex items-center gap-1 text-(color:--cl-text-subtle)">
              {t('about.fullChangelog')} <ArrowUpRight size={13} aria-hidden="true" />
            </a>
          </section>
        </div>
      </div>
    </dialog>
  );
}
