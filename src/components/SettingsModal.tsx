import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Check, Monitor, Moon, RotateCcw, Settings, Sun, X } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { ACCENT_PRESETS, parseHex } from '../lib/preferences';
import { useShellTheme } from '../lib/theme';
import { CanvasPopover } from './CanvasPopover';
import { CanvasTooltip } from './CanvasTooltip';

const iconControl = 'grid size-8 shrink-0 place-items-center rounded-(--cl-radius-control) text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)';
const groupLabelClass = 'pl-0.5 text-(length:--cl-font-caption) font-medium text-(color:--cl-text-muted)';
const groupSurfaceClass = 'rounded-lg bg-(--cl-canvas) px-3.5 py-1';
const fixedRowClass = 'flex min-h-[42px] flex-wrap items-center justify-between gap-x-4 gap-y-2';
const swatchButtonClass = 'flex h-8 w-full items-center justify-between gap-1.5 rounded-md border px-2.5 text-(length:--cl-font-body) font-medium transition-colors';

export function handleSettingsShortcut(event: KeyboardEvent, toggle: () => void): boolean {
  if (event.key !== ',' || event.repeat || event.defaultPrevented || event.isComposing ||
      event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return false;
  const target = event.target as HTMLElement | null;
  if (target?.isContentEditable || target?.closest?.('input, textarea, select, [role="textbox"], [contenteditable]:not([contenteditable="false"])')) return false;
  event.preventDefault();
  toggle();
  return true;
}

export function SettingsButton({ className, onClick }: { className: string; onClick: () => void }) {
  const { t } = useI18n();
  return <CanvasTooltip label={t('settings.title')} shortcut=",">
    <button type="button" className={className} aria-label={t('settings.title')} aria-haspopup="dialog" aria-keyshortcuts="," data-settings-return
      onClick={(event) => { event.currentTarget.focus(); onClick(); }}>
      <Settings size={15} strokeWidth={1.75} aria-hidden="true" />
    </button>
  </CanvasTooltip>;
}

function Segmented<Value extends string>({ label, value, options, onChange }: {
  label: string;
  value: Value;
  options: { value: Value; label: string; icon?: ReactNode }[];
  onChange: (value: Value) => void;
}) {
  return <div role="group" aria-label={label} className="inline-flex max-w-full flex-wrap gap-0.5 rounded-md border border-(--cl-border) bg-(--cl-surface-solid) p-0.5">
    {options.map((option) => <button key={option.value} type="button" aria-pressed={option.value === value} onClick={() => onChange(option.value)}
      className="inline-flex min-h-7 items-center justify-center gap-1.5 rounded-(--cl-radius-control) px-2.5 text-(length:--cl-font-body) text-(color:--cl-text-subtle) hover:text-(color:--cl-text) aria-pressed:bg-(--cl-canvas) aria-pressed:font-medium aria-pressed:text-(color:--cl-text)">
      {option.icon}{option.label}
    </button>)}
  </div>;
}

function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return <button type="button" role="switch" aria-label={label} aria-checked={checked} onClick={() => onChange(!checked)}
    className="relative h-5 w-9 shrink-0 rounded-full border border-(--cl-border-strong) bg-(--cl-surface-solid) transition-colors aria-checked:border-(--cl-accent) aria-checked:bg-(--cl-accent)">
    <span aria-hidden="true" className={`absolute top-0.5 size-3.5 rounded-full transition-[left,background-color] ${checked ? 'left-[18px] bg-(--cl-inverse-text)' : 'left-0.5 bg-(--cl-text-muted)'}`} />
  </button>;
}

export function SettingsModal({ onClose }: { onClose: () => void }) {
  const { t, locale, setLocale } = useI18n();
  const { mode, resolved, setMode, preferences, updatePreferences } = useShellTheme();
  const [hexDraft, setHexDraft] = useState(preferences.customHex);
  const [customOpen, setCustomOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const isCustom = preferences.accentPreset === 'custom';

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousFocus = document.activeElement;
    dialog.showModal();
    dialog.focus({ preventScroll: true });
    return () => {
      dialog.close();
      const target = previousFocus instanceof HTMLElement && previousFocus.isConnected
        ? previousFocus : document.querySelector<HTMLElement>('[data-settings-return]');
      target?.focus({ preventScroll: true });
    };
  }, []);

  function changeHex(value: string) {
    setHexDraft(value);
    const hex = parseHex(value);
    if (hex) updatePreferences({ customHex: hex, accentPreset: 'custom' });
  }

  return <dialog ref={dialogRef} tabIndex={-1} data-settings-modal="true" data-floating-ui="true" aria-labelledby={heading}
    onKeyDown={(event) => handleSettingsShortcut(event.nativeEvent, onClose)}
    onCancel={(event) => { event.preventDefault(); onClose(); }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[540px] overflow-y-auto rounded-(--cl-radius-panel) border border-(--cl-border) bg-(--cl-surface-solid) p-0 text-(length:--cl-font-body) text-(color:--cl-text) shadow-(--cl-shadow-window) outline-none backdrop:bg-(--cl-canvas)/75 backdrop:backdrop-blur-[2px]">
    <div className="space-y-5 p-5 sm:p-6">
      <header className="flex items-center justify-between gap-4">
        <h2 id={heading} className="text-(length:--cl-font-display) font-semibold tracking-tight">{t('settings.title')}</h2>
        <CanvasTooltip label={t('app.close')}><button type="button" className={iconControl} aria-label={t('app.close')} onClick={onClose}><X size={16} aria-hidden="true" /></button></CanvasTooltip>
      </header>

      <section className="space-y-2">
        <h3 className={groupLabelClass}>{t('settings.appearanceGroup')}</h3>
        <div className={groupSurfaceClass}>
          <div className={fixedRowClass}>
            <span className="font-medium">{t('settings.appearance')}</span>
            <Segmented label={t('settings.appearance')} value={mode} onChange={setMode} options={[
              { value: 'light', label: t('stage.themeLight'), icon: <Sun size={13} aria-hidden="true" /> },
              { value: 'dark', label: t('stage.themeDark'), icon: <Moon size={13} aria-hidden="true" /> },
              { value: 'system', label: t('stage.themeSystem'), icon: <Monitor size={13} aria-hidden="true" /> },
            ]} />
          </div>

          <div className="space-y-2.5 py-2.5">
            <div className="flex min-h-5 items-center justify-between gap-2">
              <span className="font-medium">{t('settings.accent')}</span>
              <button type="button"
                tabIndex={preferences.accentPreset === 'monochrome' ? -1 : 0}
                aria-hidden={preferences.accentPreset === 'monochrome'}
                className={`inline-flex items-center gap-1 rounded-(--cl-radius-control) text-(length:--cl-font-caption) text-(color:--cl-text-subtle) hover:text-(color:--cl-text) ${preferences.accentPreset === 'monochrome' ? 'invisible pointer-events-none' : ''}`}
                onClick={() => { setCustomOpen(false); updatePreferences({ accentPreset: 'monochrome' }); }}>
                <RotateCcw size={12} aria-hidden="true" />{t('settings.resetAccent')}
              </button>
            </div>

            <div role="group" aria-label={t('settings.accent')} className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {Object.entries(ACCENT_PRESETS).map(([key, colors]) => {
                const preset = key as keyof typeof ACCENT_PRESETS;
                const selected = preferences.accentPreset === preset;
                const swatch = colors[resolved];
                return <button key={preset} type="button" aria-pressed={selected}
                  onClick={() => { setCustomOpen(false); updatePreferences({ accentPreset: preset }); }}
                  className={`${swatchButtonClass} ${selected ? 'border-(--cl-accent) bg-(--cl-surface-solid) text-(color:--cl-text)' : 'border-(--cl-border) bg-transparent text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)'}`}>
                  <span className="flex min-w-0 items-center gap-2">
                    <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: swatch, boxShadow: selected ? `0 0 0 2px var(--cl-surface-solid), 0 0 0 3.5px ${swatch}` : undefined }} />
                    <span className="truncate">{t(`settings.${preset}`)}</span>
                  </span>
                  <Check size={12} aria-hidden="true" className={`shrink-0 ${selected ? 'opacity-100' : 'opacity-0'}`} />
                </button>;
              })}

              <CanvasPopover open={customOpen} onOpenChange={setCustomOpen} align="right" panelClassName="w-60 p-2.5"
                trigger={<button type="button" aria-pressed={isCustom}
                  onClick={(event) => {
                    event.preventDefault();
                    updatePreferences({ accentPreset: 'custom' });
                    setCustomOpen((open) => (isCustom ? !open : true));
                  }}
                  className={`${swatchButtonClass} ${isCustom ? 'border-(--cl-accent) bg-(--cl-surface-solid) text-(color:--cl-text)' : 'border-(--cl-border) bg-transparent text-(color:--cl-text-subtle) hover:bg-(--cl-hover) hover:text-(color:--cl-text)'}`}>
                  <span className="flex min-w-0 items-center gap-2">
                    <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full"
                      style={{
                        background: isCustom ? preferences.customHex : 'conic-gradient(#d46a6a, #d4a36a, #5c9e78, #52778b, #8b68a8, #d46a6a)',
                        boxShadow: isCustom ? `0 0 0 2px var(--cl-surface-solid), 0 0 0 3.5px ${preferences.customHex}` : undefined,
                      }} />
                    <span className="truncate">{t('settings.customColor')}</span>
                  </span>
                  <Check size={12} aria-hidden="true" className={`shrink-0 ${isCustom ? 'opacity-100' : 'opacity-0'}`} />
                </button>}>
                {(close) => <div className="flex items-center gap-2">
                  <input type="color" aria-label={t('settings.customColor')} value={preferences.customHex}
                    onChange={(event) => changeHex(event.target.value)}
                    className="size-7 shrink-0 cursor-pointer rounded-(--cl-radius-control) border border-(--cl-border-strong) bg-(--cl-surface-solid) p-0.5 focus-visible:outline-2 focus-visible:outline-(--cl-accent)" />
                  <input type="text" aria-label={t('settings.customHex')} aria-invalid={!parseHex(hexDraft)}
                    value={hexDraft} onChange={(event) => changeHex(event.target.value)}
                    maxLength={7} spellCheck={false} autoComplete="off" placeholder="#RRGGBB"
                    className="h-7 min-w-0 flex-1 rounded-(--cl-radius-control) border border-(--cl-border-strong) bg-(--cl-canvas) px-2 font-mono text-xs focus-visible:outline-2 focus-visible:outline-(--cl-accent) aria-invalid:border-(--cl-danger)" />
                  <button type="button" onClick={close}
                    className="h-7 shrink-0 whitespace-nowrap rounded-(--cl-radius-control) bg-(--cl-inverse) px-2.5 text-(length:--cl-font-caption) font-medium text-(color:--cl-inverse-text)">
                    {t('stage.statusApply')}
                  </button>
                </div>}
              </CanvasPopover>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-2">
        <h3 className={groupLabelClass}>{t('settings.workbench')}</h3>
        <div className={groupSurfaceClass}>
          <div className={fixedRowClass}>
            <span className="font-medium">{t('settings.language')}</span>
            <Segmented label={t('settings.language')} value={locale} onChange={setLocale} options={[
              { value: 'zh-CN', label: '简体中文' }, { value: 'en', label: 'English' },
            ]} />
          </div>
          <div className={fixedRowClass}>
            <span className="font-medium">{t('settings.defaultSpecimenTheme')}</span>
            <Segmented label={t('settings.defaultSpecimenTheme')} value={preferences.defaultSpecimenTheme}
              onChange={(defaultSpecimenTheme) => updatePreferences({ defaultSpecimenTheme })} options={[
                { value: 'light', label: t('stage.themeLight') }, { value: 'dark', label: t('stage.themeDark') },
              ]} />
          </div>
          <div className={fixedRowClass}>
            <span className="font-medium">{t('settings.defaultShowRulers')}</span>
            <Switch label={t('settings.defaultShowRulers')} checked={preferences.defaultShowRulers} onChange={(defaultShowRulers) => updatePreferences({ defaultShowRulers })} />
          </div>
          <div className={fixedRowClass}>
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-medium">{t('settings.enableSnap')}</span>
              <span className="text-(length:--cl-font-caption) text-(color:--cl-text-muted)">{t('settings.snapHint')}</span>
            </div>
            <Switch label={t('settings.enableSnap')} checked={preferences.enableSnap} onChange={(enableSnap) => updatePreferences({ enableSnap })} />
          </div>
        </div>
      </section>
    </div>
  </dialog>;
}
