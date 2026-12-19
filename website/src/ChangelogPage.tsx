import { ArrowUpRight } from 'lucide-react';
import { releaseCategories, releases } from './changelog';
import { useSiteLocale } from './i18n';

export function ChangelogPage({ githubUrl }: { githubUrl: string }) {
  const { locale, text } = useSiteLocale();
  const dateFormatter = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' });

  return <main className="changelog">
    <h1>{text.nav.changelog}</h1>
    <p className="changelog-intro">{text.changelog.description}</p>
    <ol className="release-timeline" role="list">
      {releases.map(({ version, date, summary, changes }) => (
        <li key={version} className="release-item">
          <article aria-labelledby={`v${version}`}>
            <header className="release-heading">
              <h2 className="release-version" id={`v${version}`}>v{version}</h2>
              <time dateTime={date}>{dateFormatter.format(new Date(date))}</time>
              <a className="cl-link release-link" href={`${githubUrl}/releases/tag/v${version}`} aria-label={`${text.changelog.release} v${version}`}>
                <span>{text.changelog.release}</span><ArrowUpRight size={14} aria-hidden="true" />
              </a>
            </header>
            <p className="release-summary">{summary[locale]}</p>
            {releaseCategories.map((category) => {
              const entries = changes[category];
              if (!entries?.length) return null;
              return <section key={category} className="release-group">
                <h3 className="release-category" data-category={category}>{text.changelog.categories[category]}</h3>
                <ul>{entries.map((entry) => <li key={entry.en}>{entry[locale]}</li>)}</ul>
              </section>;
            })}
          </article>
        </li>
      ))}
    </ol>
  </main>;
}
