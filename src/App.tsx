import { useEffect, useState } from 'react';
import { getAllStudies, getStudyBySlug } from './lib/registry';
import { ShellThemeProvider } from './lib/theme';
import { Gallery } from './components/Gallery';
import { SpecimenStage } from './components/SpecimenStage';

function parseHashSlug(): string | null {
  const hash = window.location.hash || '#/';
  const match = hash.match(/^#\/study\/([^/?#]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

function Workspace() {
  const [slug, setSlug] = useState<string | null>(() => parseHashSlug());
  const studies = getAllStudies();

  useEffect(() => {
    const onHashChange = () => setSlug(parseHashSlug());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateTo = (nextSlug: string | null) => {
    window.location.hash = nextSlug ? `#/study/${encodeURIComponent(nextSlug)}` : '#/';
    setSlug(nextSlug);
  };

  if (slug) {
    const study = getStudyBySlug(slug);
    if (study) {
      return <SpecimenStage key={slug} study={study} onBack={() => navigateTo(null)} />;
    }
  }

  return <Gallery studies={studies} onOpenStudy={(s) => navigateTo(s)} />;
}

export default function App() {
  return (
    <ShellThemeProvider>
      <Workspace />
    </ShellThemeProvider>
  );
}
