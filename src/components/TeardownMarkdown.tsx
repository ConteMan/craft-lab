import { Fragment, type ReactNode } from 'react';
import { teardownHref } from '../lib/research-routes';

function safeHref(target: string, slug: string) {
  const snapshot = target.match(/^\.\/evidence\/([a-z0-9][a-z0-9-]*)\/snapshot\.json$/);
  if (snapshot) return { href: teardownHref(slug, { snapshot: snapshot[1] }), snapshot: snapshot[1] };
  if (/^#[a-z0-9][a-z0-9-]*$/.test(target)) return { href: teardownHref(slug, { section: target.slice(1) }) };
  if (/^https?:\/\/[^\s]+$/i.test(target)) return { href: target };
  return {};
}

function inline(text: string, slug: string, section?: string): ReactNode[] {
  const tokens = /(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\n]+\*|\[[^\]\n]+\]\([^\s()]+\))/g;
  return text.split(tokens).map((entry, index) => {
    if (entry.startsWith('`') && entry.endsWith('`')) return <code key={index}>{entry.slice(1, -1)}</code>;
    if (entry.startsWith('**') && entry.endsWith('**')) return <strong key={index}>{entry.slice(2, -2)}</strong>;
    if (entry.startsWith('*') && entry.endsWith('*') && entry.length > 2) return <em key={index}>{entry.slice(1, -1)}</em>;
    const link = entry.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (!link) return entry;
    const { href, snapshot } = safeHref(link[2], slug);
    if (!href) return link[1];
    return <a key={index} href={snapshot ? teardownHref(slug, { section, snapshot }) : href} data-snapshot-link={snapshot}>{link[1]}</a>;
  });
}

export function TeardownMarkdown({ markdown, slug, section, lang }: { markdown: string; slug: string; section?: string; lang?: string }) {
  const lines = markdown.split('\n');
  const listItem = /^\s*(?:([-+*])|(\d+)\.)\s+(.*)$/;
  const blocks: ReactNode[] = [];
  let cursor = 0;
  while (cursor < lines.length) {
    const line = lines[cursor];
    const key = cursor++;
    if (!line.trim()) continue;
    if (line.startsWith('```')) {
      const code: string[] = [];
      while (cursor < lines.length && !lines[cursor].startsWith('```')) code.push(lines[cursor++]);
      cursor++;
      blocks.push(<pre key={key}><code>{code.join('\n')}</code></pre>);
      continue;
    }
    const bullet = line.match(listItem);
    if (bullet) {
      const List = bullet[2] ? 'ol' : 'ul';
      const entries = [bullet[3]];
      for (; cursor < lines.length; cursor++) {
        const item = lines[cursor].match(listItem);
        if (!item || Boolean(item[2]) !== Boolean(bullet[2])) break;
        entries.push(item[3]);
      }
      blocks.push(<List key={key}>{entries.map((text, index) => <li key={index}>{inline(text, slug, section)}</li>)}</List>);
      continue;
    }
    const heading = line.match(/^#{1,6}\s+(.+)$/);
    if (heading) {
      blocks.push(<h4 key={key}>{inline(heading[1], slug, section)}</h4>);
      continue;
    }
    if (line.startsWith('> ')) {
      blocks.push(<blockquote key={key}>{inline(line.slice(2), slug, section)}</blockquote>);
      continue;
    }
    const paragraph = [line];
    while (cursor < lines.length && lines[cursor].trim() && !/^(?:#{1,6}\s|> |```)/.test(lines[cursor]) && !listItem.test(lines[cursor])) paragraph.push(lines[cursor++]);
    blocks.push(<p key={key}>{paragraph.map((text, index) => <Fragment key={index}>{index !== 0 && ' '}{inline(text, slug, section)}</Fragment>)}</p>);
  }
  return <div className="research-prose" lang={lang}>{blocks}</div>;
}
