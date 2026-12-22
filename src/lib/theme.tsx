import { createContext, useContext, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { readPreferences, resolveAccentTokens, savePreferences, type Preferences } from './preferences';

type ShellThemeMode = 'system' | 'light' | 'dark';

interface ShellTheme {
  mode: ShellThemeMode;
  resolved: Exclude<ShellThemeMode, 'system'>;
  cycleTheme: () => void;
  setMode: (mode: ShellThemeMode) => void;
  preferences: Preferences;
  updatePreferences: (patch: Partial<Preferences>) => void;
  settingsOpen: boolean;
  setSettingsOpen: (open: boolean) => void;
}

const STORAGE_KEY = 'craft-lab-shell-theme';
const DARK_SCHEME = '(prefers-color-scheme: dark)';
const NEXT_MODE = { system: 'light', light: 'dark', dark: 'system' } as const;
const ShellThemeContext = createContext<ShellTheme | null>(null);

function readMode(): ShellThemeMode {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') return stored;
  } catch {
    return 'system';
  }
  return 'system';
}

export function ShellThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ShellThemeMode>(readMode);
  const [preferences, setPreferences] = useState(() => readPreferences());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [systemDark, setSystemDark] = useState(() => window.matchMedia(DARK_SCHEME).matches);

  useEffect(() => {
    const media = window.matchMedia(DARK_SCHEME);
    const sync = () => setSystemDark(media.matches);
    media.addEventListener('change', sync);
    sync();
    return () => media.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      return;
    }
  }, [mode]);

  useEffect(() => {
    try {
      savePreferences(window.localStorage, preferences);
    } catch {}
  }, [preferences]);

  const resolved = mode === 'system' ? (systemDark ? 'dark' : 'light') : mode;
  const cycleTheme = () => setMode((current) => NEXT_MODE[current]);
  const updatePreferences = (patch: Partial<Preferences>) => setPreferences((current) => ({ ...current, ...patch }));
  const accentStyle = resolveAccentTokens(preferences.accentPreset, preferences.customHex, resolved) as CSSProperties;

  return (
    <ShellThemeContext.Provider value={{ mode, resolved, cycleTheme, setMode, preferences, updatePreferences, settingsOpen, setSettingsOpen }}>
      <div data-craft-lab-shell data-shell-theme={mode} style={accentStyle}>
        {children}
      </div>
    </ShellThemeContext.Provider>
  );
}

export function useShellTheme() {
  const theme = useContext(ShellThemeContext);
  if (!theme) throw new Error('useShellTheme must be used within ShellThemeProvider');
  return theme;
}
