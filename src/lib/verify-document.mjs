export const verifyStatuses = ['aligned', 'diff', 'followup'];
export const verifyModes = ['side-by-side', 'overlay', 'slider'];

export function createEmptyVerifyDocument() {
  return { schemaVersion: 1, entries: [] };
}

export function isVerifyUrl(value) {
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value)) return false;
  try {
    const url = new URL(value);
    return !url.username && !url.password;
  } catch {
    return false;
  }
}

function invalid(field) {
  throw new TypeError(`Invalid verify.json: ${field}`);
}

function record(value, field) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid(field);
}

function fields(value, required, optional, field) {
  for (const key of required) {
    if (typeof value[key] !== 'string' || !value[key].trim()) invalid(`${field}.${key}`);
  }
  for (const key of optional) {
    if (value[key] !== undefined && typeof value[key] !== 'string') invalid(`${field}.${key}`);
  }
}

function uniqueItems(items, name, visit) {
  if (!Array.isArray(items)) invalid(name);
  const ids = new Set();
  for (const item of items) {
    record(item, name);
    visit(item);
    if (ids.has(item.id)) invalid(`${name}: duplicate ID ${item.id}`);
    ids.add(item.id);
  }
}

export function parseVerifyDocument(raw) {
  record(raw, 'document');
  if (raw.schemaVersion !== 1) invalid('schemaVersion');
  fields(raw, [], ['updatedAt'], 'document');
  uniqueItems(raw.entries, 'entries', (entry) => {
    fields(entry, ['id', 'title', 'viewId'], ['artboardId', 'summary', 'updatedAt'], 'entry');
    if (entry.defaultMode !== undefined && !verifyModes.includes(entry.defaultMode)) invalid('entry.defaultMode');
    if (entry.actual !== undefined) {
      const source = entry.actual;
      record(source, 'entry.actual');
      fields(source, [], ['label'], 'entry.actual');
      if (source.kind === 'shot') {
        fields(source, ['file'], [], 'entry.actual');
        if (/[/\\\u0000-\u001f]/u.test(source.file) || ['.', '..'].includes(source.file)) invalid('entry.actual.file');
      } else if (source.kind !== 'url' || !isVerifyUrl(source.url)) invalid('entry.actual.url');
    }
    uniqueItems(entry.checks, 'entry.checks', (check) => {
      fields(check, ['id', 'title'], ['note', 'annotationId', 'updatedAt'], 'check');
      if (!verifyStatuses.includes(check.status)) invalid('check.status');
    });
  });
  return raw;
}

export function computeVerifyStats(doc) {
  const stats = { entryCount: doc.entries.length, total: 0, aligned: 0, diff: 0, followup: 0 };
  for (const entry of doc.entries) {
    for (const check of entry.checks) {
      stats.total += 1;
      stats[check.status] += 1;
    }
  }
  return stats;
}

export function formatVerifyJson(manifest, doc) {
  return {
    ...doc,
    study: { slug: manifest.slug, title: manifest.title, version: manifest.version },
    stats: computeVerifyStats(doc),
    outstanding: doc.entries.flatMap(({ id, title, viewId, checks }) => checks
      .filter(({ status }) => status !== 'aligned')
      .map((check) => ({ ...check, entryId: id, entryTitle: title, viewId }))),
  };
}

const markdownText = (text) => text.replace(/\s+/g, ' ').trim().replace(/[\\`*_{}\[\]<>()#+!|]/g, '\\$&');

export function formatVerifyMarkdown(manifest, doc) {
  const { stats, outstanding } = formatVerifyJson(manifest, doc);
  const zh = manifest.locale === 'zh-CN';
  const status = zh ? { aligned: '已对齐', diff: '存在差异', followup: '待跟进' }
    : { aligned: 'Aligned', diff: 'Differences', followup: 'Follow-up' };
  const lines = [
    `# ${zh ? '验收摘要' : 'Verification summary'} — ${markdownText(manifest.title)}`,
    '', `${stats.entryCount} ${zh ? '组对照' : 'comparisons'} · ${stats.total} ${zh ? '个核验点' : 'checks'} · ${verifyStatuses.map((key) => `${status[key]} ${stats[key]}`).join(' · ')}`, '',
  ];
  if (!doc.entries.length) lines.push(zh ? '暂无验收对照项。' : 'No verification entries yet.', '');
  for (const entry of doc.entries) {
    lines.push(`## ${markdownText(entry.title)}`, '', `${zh ? '设计' : 'Design'} · ${markdownText(entry.viewId)}${entry.artboardId ? ` / ${markdownText(entry.artboardId)}` : ''}`);
    if (entry.actual) lines.push(`${zh ? '实机' : 'Actual'} · ${markdownText(entry.actual.kind === 'shot' ? entry.actual.file : entry.actual.url)}`);
    if (entry.summary) lines.push('', markdownText(entry.summary));
    lines.push('');
    for (const check of entry.checks) {
      lines.push(`- **${status[check.status]}** · ${markdownText(check.title)}${check.note ? ` — ${markdownText(check.note)}` : ''}${check.annotationId ? ` (${zh ? '批注' : 'Annotation'} ${markdownText(check.annotationId)})` : ''}`);
    }
    lines.push('');
  }
  if (outstanding.length) {
    lines.push(`## ${zh ? '差异与待跟进' : 'Differences and follow-up'}`, '');
    for (const check of outstanding) lines.push(`- **${status[check.status]}** · ${markdownText(check.entryTitle)} / ${markdownText(check.title)}`);
    lines.push('');
  }
  return lines.join('\n').trimEnd() + '\n';
}
