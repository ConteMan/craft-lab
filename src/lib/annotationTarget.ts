type SelectorRoot = HTMLElement | Document;

export function findUniqueTarget(root: SelectorRoot, selector: string) {
  if (!selector) return null;
  try {
    const matches = root.querySelectorAll(selector);
    return matches.length === 1 ? matches[0] : null;
  } catch {
    return null;
  }
}

function normalizeAnnotationTarget(element: Element, root: SelectorRoot): Element {
  const svg = element.closest('svg');
  const target = svg && root.contains(svg) ? svg : element;
  let candidate = target;
  while (candidate !== root && candidate.matches('span, svg') && !candidate.hasAttribute('data-callout')) {
    const parent = candidate.parentElement;
    if (!parent || parent === root) break;
    if (parent.matches('button, a, label, [role="button"]')) return parent;
    candidate = parent;
  }
  return target;
}

const calloutSelector = (element: Element) => `[data-callout="${CSS.escape(element.getAttribute('data-callout') ?? '')}"]`;
const shortClasses = (element: Element) => Array.from(element.classList)
  .filter((name) => name && !name.startsWith('__') && name.length < 32)
  .slice(0, 2);

export function buildUniqueSelector(element: Element, root: SelectorRoot) {
  const anchor = normalizeAnnotationTarget(element, root);
  if (anchor.hasAttribute('data-callout')) {
    const selector = calloutSelector(anchor);
    if (findUniqueTarget(root, selector) === anchor) {
      return { selector, label: anchor.getAttribute('data-callout') ?? '', anchor };
    }
  }

  const tag = anchor.localName;
  const text = (anchor.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24);
  const classes = shortClasses(anchor);
  const description = [tag, ...classes].join('.');
  const label = text ? `${description} · "${text}"` : description;
  if (anchor.id) {
    const selector = `#${CSS.escape(anchor.id)}`;
    if (findUniqueTarget(root, selector) === anchor) return { selector, label: `${tag}#${anchor.id}`, anchor };
  }

  const parts: string[] = [];
  let shortestUnique: string | undefined;
  for (let current: Element | null = anchor; current && current !== root && current.localName !== 'html';) {
    if (current !== anchor && current.hasAttribute('data-callout')) {
      const prefix = calloutSelector(current);
      const selector = [prefix, ...parts].join(' > ');
      if (findUniqueTarget(root, prefix) === current && findUniqueTarget(root, selector) === anchor) {
        return { selector, label, anchor };
      }
    }

    const parent: Element | null = current.parentElement;
    const { localName, namespaceURI } = current;
    const siblings = parent ? Array.from(parent.children).filter((sibling) => sibling.localName === localName && sibling.namespaceURI === namespaceURI) : [];
    const name = current.id ? `#${CSS.escape(current.id)}` : [localName, ...shortClasses(current).map((value) => CSS.escape(value))].join('.');
    parts.unshift(siblings.length > 1 ? `${name}:nth-of-type(${siblings.indexOf(current) + 1})` : name);
    if (!shortestUnique) {
      const candidate = parts.join(' > ');
      if (findUniqueTarget(root, candidate) === anchor) shortestUnique = candidate;
    }
    current = parent;
  }

  return { selector: shortestUnique || parts.join(' > ') || tag, label, anchor };
}
