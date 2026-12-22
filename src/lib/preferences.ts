export const ACCENT_PRESETS = {
  monochrome: { light: '#171717', dark: '#ededed' },
  slate: { light: '#52778b', dark: '#8eafc2' },
  forest: { light: '#3f7a5c', dark: '#7eb899' },
  amber: { light: '#a66d32', dark: '#d4a36a' },
  rose: { light: '#9a5560', dark: '#d4949e' },
} as const;

export type AccentPreset = keyof typeof ACCENT_PRESETS | 'custom';
export type SpecimenTheme = 'light' | 'dark';

export interface Preferences {
  accentPreset: AccentPreset;
  customHex: string;
  defaultSpecimenTheme: SpecimenTheme;
  defaultShowRulers: boolean;
  enableSnap: boolean;
}

const keys = {
  accentPreset: 'craft-lab-accent-preset',
  customHex: 'craft-lab-accent-custom',
  defaultSpecimenTheme: 'craft-lab-default-specimen-theme',
  defaultShowRulers: 'craft-lab:show-rulers:v1',
  enableSnap: 'craft-lab-enable-snap',
} as const;

const defaults: Preferences = {
  accentPreset: 'monochrome',
  customHex: '#4f5d75',
  defaultSpecimenTheme: 'light',
  defaultShowRulers: false,
  enableSnap: true,
};

export function parseHex(value: string): string | null {
  const hex = value.trim().toLowerCase();
  return /^#[0-9a-f]{6}$/.test(hex) ? hex : null;
}

export function readPreferences(storage?: Pick<Storage, 'getItem'>): Preferences {
  try {
    storage ??= window.localStorage;
    const preset = storage.getItem(keys.accentPreset);
    return {
      accentPreset: preset === 'custom' || (preset && Object.hasOwn(ACCENT_PRESETS, preset)) ? preset as AccentPreset : defaults.accentPreset,
      customHex: parseHex(storage.getItem(keys.customHex) ?? '') ?? defaults.customHex,
      defaultSpecimenTheme: storage.getItem(keys.defaultSpecimenTheme) === 'dark' ? 'dark' : defaults.defaultSpecimenTheme,
      defaultShowRulers: storage.getItem(keys.defaultShowRulers) === 'true',
      enableSnap: storage.getItem(keys.enableSnap) !== 'false',
    };
  } catch {
    return { ...defaults };
  }
}

export function savePreferences(storage: Pick<Storage, 'setItem'>, preferences: Preferences) {
  for (const key of Object.keys(keys) as (keyof Preferences)[]) {
    storage.setItem(keys[key], String(preferences[key]));
  }
}

export function resolveAccentTokens(preset: AccentPreset, customHex: string, theme: SpecimenTheme) {
  const neutral = ACCENT_PRESETS.monochrome[theme];
  if (preset === 'monochrome') return {
    '--cl-accent': neutral,
    '--cl-accent-soft': theme === 'dark' ? 'rgb(255 255 255 / 0.10)' : 'rgb(0 0 0 / 0.06)',
    '--cl-accent-text': neutral,
  };

  const accent = preset === 'custom'
    ? `color-mix(in srgb, ${parseHex(customHex) ?? defaults.customHex} 75%, ${neutral})`
    : ACCENT_PRESETS[preset][theme];
  const surface = theme === 'dark' ? '#1e1e1e' : '#ffffff';
  return {
    '--cl-accent': accent,
    '--cl-accent-soft': `color-mix(in srgb, ${accent} ${theme === 'dark' ? 20 : 12}%, ${surface})`,
    '--cl-accent-text': `color-mix(in srgb, ${accent} 60%, ${neutral})`,
  };
}
