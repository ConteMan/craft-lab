import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ShellThemeProvider } from '../../src/lib/theme';
import { SiteLocaleProvider } from './i18n';
import App from './App';
import './styles.css';

const root = document.getElementById('root')!;
const isChangelog = root.dataset.page === 'changelog';

createRoot(root).render(
  <StrictMode>
    <SiteLocaleProvider isChangelog={isChangelog}>
      <ShellThemeProvider>
        <App isChangelog={isChangelog} />
      </ShellThemeProvider>
    </SiteLocaleProvider>
  </StrictMode>,
);
