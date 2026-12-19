import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { research } from 'virtual:craft-lab-studies';
import { getAllStudies, getStudyBySlug } from './lib/registry';
import { I18nProvider, useI18n } from './lib/i18n';
import { ShellThemeProvider } from './lib/theme';
import { Gallery } from './components/Gallery';
import { PatternsView } from './components/ResearchViews';
import { TeardownReader } from './components/TeardownReader';
import { readRoute, teardownHref } from './lib/research-routes';

const SpecimenStage = lazy(() => import('./components/SpecimenStage').then((module) => ({ default: module.SpecimenStage })));
type ReadingPosition = { scroll: number; linkIndex: number };

function Workspace() {
  const { t, locale } = useI18n();
  const [hash, setHash] = useState(() => window.location.hash || '#/');
  const route = useMemo(() => readRoute(hash), [hash]);
  const comparison = useRef<string>(undefined);
  const reading = useRef<string>(undefined);
  const patternPosition = useRef(new Map<string, ReadingPosition>());
  const docPosition = useRef(new Map<string, ReadingPosition>());
  const studies = getAllStudies();

  useEffect(() => {
    document.title = t('app.title');
  }, [t]);

  useEffect(() => {
    const onHashChange = () => {
      if (route.pattern) comparison.current = hash;
      if (route.teardown) reading.current = hash;
      setHash(window.location.hash || '#/');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [hash, route.pattern, route.teardown]);

  useLayoutEffect(() => {
    if (!route.patterns) return;
    const position = patternPosition.current.get(hash);
    const link = position && document.querySelectorAll<HTMLAnchorElement>('.research-patterns a')[position.linkIndex];
    window.scrollTo(0, position?.scroll ?? 0);
    link?.focus({ preventScroll: true });
  }, [hash, route.patterns]);

  function rememberComparison(event: MouseEvent) {
    const link = (event.target as Element).closest('a');
    if (link?.getAttribute('href')?.startsWith('#/study/')) patternPosition.current.set(hash, {
      scroll: window.scrollY, linkIndex: Array.from(event.currentTarget.querySelectorAll('.research-patterns a')).indexOf(link),
    });
  }

  if (route.patterns) return <div onClickCapture={rememberComparison}>
    <PatternsView id={route.pattern} patterns={research.patterns} diagnostics={research.diagnostics} />
  </div>;

  if (route.study) {
    const study = getStudyBySlug(route.study);
    if (study) {
      const slug = study.manifest.slug;
      const docHref = research.documents.includes(slug) ? teardownHref(slug) : undefined;
      const memberPatterns = research.patterns.filter((pattern) => pattern.members.some((member) => member.slug === slug));
      const returnTo = memberPatterns.find((pattern) => pattern.href === comparison.current)?.href;
      if (route.teardown) {
        const language = locale === 'en' ? 'zh-CN' : 'en';
        const alternate = study.manifest.productId && studies.find(({ manifest }) => manifest.productId === study.manifest.productId &&
          manifest.locale === language && manifest.slug !== slug && research.documents.includes(manifest.slug));
        const canvasLinks = memberPatterns.flatMap(({ members }) => members.filter((member) => member.slug === slug).flatMap(({ comparisons }) =>
          Object.values(comparisons).flatMap((item) => item?.section && item.canvas ? [{ section: item.section.id, href: item.canvas.href }] : [])));
        return <TeardownReader key={slug} study={study} params={route.params} comparison={returnTo ?? memberPatterns[0]?.href}
          alternate={alternate ? alternate.manifest.slug : undefined} canvasLinks={canvasLinks}
          returnPosition={docPosition.current.get(hash)} onLeaveForCanvas={(position) => docPosition.current.set(hash, position)} />;
      }
      const incomingDoc = reading.current && readRoute(reading.current).study === slug ? reading.current : undefined;
      const back = route.canvasTarget ? incomingDoc ?? returnTo : undefined;
      return <Suspense fallback={<p role="status" className="research-page">{locale === 'en' ? 'Loading canvas…' : '正在加载画布…'}</p>}>
        <SpecimenStage key={hash} study={study} canvasTarget={route.canvasTarget} docHref={incomingDoc ?? docHref}
        backLabel={back ? (incomingDoc ? (locale === 'en' ? 'Back to teardown' : '返回拆解') : (locale === 'en' ? 'Back to comparison' : '返回对照')) : undefined}
        onBack={() => { window.location.hash = back ?? '#/'; }} />
      </Suspense>;
    }
  }

  return <Gallery studies={studies} documents={research.documents} onOpenStudy={(slug) => { window.location.hash = `#/study/${slug}`; }} />;
}

export default function App() {
  return (
    <I18nProvider>
      <ShellThemeProvider>
        <Workspace />
      </ShellThemeProvider>
    </I18nProvider>
  );
}
