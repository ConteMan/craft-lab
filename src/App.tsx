import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { research } from 'virtual:craft-lab-studies';
import type { UpdateInfo } from '../scripts/lib/update-check.mjs';
import { getAllStudies, getStudyBySlug } from './lib/registry';
import { I18nProvider, useI18n } from './lib/i18n';
import { ShellThemeProvider, useShellTheme } from './lib/theme';
import { Gallery } from './components/Gallery';
import { SettingsModal } from './components/SettingsModal';
import { readRoute, teardownHref } from './lib/research-routes';

const PatternStage = lazy(() => import('./components/PatternStage').then((module) => ({ default: module.PatternStage })));
const SpecimenStage = lazy(() => import('./components/SpecimenStage').then((module) => ({ default: module.SpecimenStage })));

function Workspace() {
  const { t, locale } = useI18n();
  const [hash, setHash] = useState(() => window.location.hash || '#/');
  const route = useMemo(() => readRoute(hash), [hash]);
  const comparison = useRef<string>(undefined);
  const [update, setUpdate] = useState<UpdateInfo | null>(null);
  const updateRequest = useRef<Promise<UpdateInfo | null>>(undefined);

  const studies = getAllStudies();

  useEffect(() => {
    document.title = t('app.title');
  }, [t]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    let active = true;
    updateRequest.current ??= fetch('/api/meta/update').then((response) => {
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return null;
      return response.json() as Promise<UpdateInfo>;
    }).catch(() => null);
    void updateRequest.current.then((result) => {
      if (active && result?.updateAvailable && result.latestVersion && result.upgradeCommand) setUpdate(result);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      if (route.pattern) comparison.current = hash;
      setHash(window.location.hash || '#/');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [hash, route.pattern]);

  const pattern = research.patterns.find((entry) => entry.id === route.pattern);
  if (pattern) return <Suspense fallback={<p role="status" className="p-5">{locale === 'en' ? 'Loading canvas…' : '正在加载画布…'}</p>}><PatternStage key={`${pattern.id}:${locale}`} pattern={pattern} update={update} /></Suspense>;

  if (route.study) {
    const study = getStudyBySlug(route.study);
    if (study) {
      const slug = study.manifest.slug;
      const docHref = research.documents.includes(slug) ? teardownHref(slug) : undefined;
      const memberPatterns = research.patterns.filter((pattern) => pattern.members.some((member) => member.slug === slug));
      const returnTo = memberPatterns.find((pattern) => pattern.href === comparison.current)?.href;
      const language = locale === 'en' ? 'zh-CN' : 'en';
      const alternate = study.manifest.productId && studies.find(({ manifest }) => manifest.productId === study.manifest.productId &&
        manifest.locale === language && manifest.slug !== slug && research.documents.includes(manifest.slug));
      const canvasLinks = memberPatterns.flatMap(({ members }) => members.filter((member) => member.slug === slug).flatMap(({ comparisons }) =>
        Object.values(comparisons).flatMap((item) => item?.section && item.canvas ? [{ section: item.section.id, href: item.canvas.href }] : [])));
      return <Suspense fallback={<p role="status" className="p-5">{locale === 'en' ? 'Loading canvas…' : '正在加载画布…'}</p>}>
        <SpecimenStage key={slug} study={study} update={update} canvasTarget={route.canvasTarget} docHref={docHref}
          readerParams={route.teardown ? route.params : undefined} readerAlternate={alternate ? alternate.manifest.slug : undefined} canvasLinks={canvasLinks}
          backLabel={returnTo ? (locale === 'en' ? 'Back to comparison' : '返回对照') : undefined}
          onBack={() => { window.location.hash = returnTo ?? '#/'; }} />
      </Suspense>;
    }
  }

  return <Gallery key={route.patterns ? 'patterns' : 'all'} studies={studies} update={update} patterns={research.patterns} diagnostics={research.diagnostics} initialKind={route.patterns ? 'pattern' : 'all'} documents={research.documents} onOpenStudy={(slug) => { window.location.hash = `#/study/${slug}`; }} />;
}

function GlobalSettings() {
  const { settingsOpen, setSettingsOpen } = useShellTheme();
  return settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />;
}

export default function App() {
  return (
    <I18nProvider>
      <ShellThemeProvider>
        <Workspace />
        <GlobalSettings />
      </ShellThemeProvider>
    </I18nProvider>
  );
}
