import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

type ShellThemeMode = 'system' | 'light' | 'dark';

interface ShellTheme {
  mode: ShellThemeMode;
  resolved: Exclude<ShellThemeMode, 'system'>;
  cycleTheme: () => void;
  setMode: (mode: ShellThemeMode) => void;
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

  const resolved = mode === 'system' ? (systemDark ? 'dark' : 'light') : mode;
  const cycleTheme = () => setMode((current) => NEXT_MODE[current]);

  return (
    <ShellThemeContext.Provider value={{ mode, resolved, cycleTheme, setMode }}>
      <div data-craft-lab-shell data-shell-theme={mode}>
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
