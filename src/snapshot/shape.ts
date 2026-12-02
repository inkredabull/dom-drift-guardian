/**
 * Structural DOM shape snapshotting and diffing.
 *
 * Captures semantic structure (tag names, ARIA roles, `data-testid`, `aria-label`,
 * `type`, `name`, `contenteditable`, and concise text) while ignoring volatile
 * hashed CSS classes and inline styles. When an invariant breaks, diffing the
 * captured shape against a baseline fixture pinpoints exactly what shifted
 * (e.g. `<div role="dialog">` -> `<dialog>`, `<textarea>` -> `<div contenteditable="true">`).
 */

export interface DomShapeNode {
  tag: string;
  attrs: Record<string, string>;
  text?: string;
  children: DomShapeNode[];
}

export interface CaptureDomShapeOptions {
  /** Maximum tree depth to walk (default: 6). */
  maxDepth?: number;
  /** Maximum children per node to include (default: 30). */
  maxChildren?: number;
  /** Maximum characters of direct text to keep per node (default: 60). */
  maxTextLength?: number;
  /** Attributes to preserve on each node. */
  keepAttributes?: readonly string[];
  /** Tag names to skip completely (default: script, style, noscript, svg, path). */
  ignoreTags?: readonly string[];
}

export interface DomShapeDiff {
  readonly added: string[];
  readonly removed: string[];
  readonly summary: string;
}

const DEFAULT_KEEP_ATTRS = [
  'role',
  'type',
  'name',
  'aria-label',
  'data-testid',
  'data-automation-id',
  'contenteditable',
  'open',
  'href',
] as const;

const DEFAULT_IGNORE_TAGS = new Set(['script', 'style', 'noscript', 'svg', 'path']);

function directTextOf(el: Element, maxLen: number): string | undefined {
  let raw = '';
  for (const child of el.childNodes) {
    if (child.nodeType === 3 /* TEXT_NODE */) {
      raw += child.textContent ?? '';
    }
  }
  const normalized = raw.replace(/\s+/g, ' ').trim();
  if (!normalized) return undefined;
  return normalized.length > maxLen
    ? `${normalized.slice(0, maxLen - 1)}…`
    : normalized;
}

function normalizeHref(href: string): string {
  if (href.startsWith('#')) return href;
  try {
    const parsed = new URL(href, 'https://example.invalid');
    return parsed.pathname.replace(/\/[0-9a-f-]{8,}/gi, '/:id');
  } catch {
    return href.slice(0, 40);
  }
}

/** Captures a deterministic, noise-reduced structural tree from `root`. */
export function captureDomShape(
  root: Element | Document = document,
  options: CaptureDomShapeOptions = {}
): DomShapeNode {
  const maxDepth = options.maxDepth ?? 6;
  const maxChildren = options.maxChildren ?? 30;
  const maxTextLength = options.maxTextLength ?? 60;
  const keepAttrs = options.keepAttributes ?? DEFAULT_KEEP_ATTRS;
  const ignoreTags = options.ignoreTags
    ? new Set(options.ignoreTags.map(t => t.toLowerCase()))
    : DEFAULT_IGNORE_TAGS;

  const startEl = root instanceof Document ? root.body ?? root.documentElement : root;

  const walk = (el: Element, depth: number): DomShapeNode => {
    const tag = el.tagName.toLowerCase();
    const attrs: Record<string, string> = {};

    for (const attr of keepAttrs) {
      if (!el.hasAttribute(attr)) continue;
      const val = el.getAttribute(attr) ?? '';
      attrs[attr] = attr === 'href' ? normalizeHref(val) : val;
    }

    const text = directTextOf(el, maxTextLength);
    const children: DomShapeNode[] = [];

    if (depth < maxDepth) {
      let count = 0;
      for (const child of el.children) {
        if (count >= maxChildren) break;
        if (ignoreTags.has(child.tagName.toLowerCase())) continue;
        children.push(walk(child, depth + 1));
        count++;
      }
      if (el.shadowRoot) {
        for (const child of el.shadowRoot.children) {
          if (count >= maxChildren) break;
          if (ignoreTags.has(child.tagName.toLowerCase())) continue;
          children.push(walk(child, depth + 1));
          count++;
        }
      }
    }

    return {
      tag,
      attrs,
      ...(text ? { text } : {}),
      children,
    };
  };

  return walk(startEl, 0);
}

/** Formats a `DomShapeNode` into a compact, readable multi-line outline. */
export function formatDomShape(node: DomShapeNode, indent = 0): string {
  const pad = '  '.repeat(indent);
  const attrPairs = Object.entries(node.attrs)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => (v === '' ? k : `${k}="${v}"`))
    .join(' ');
  const openTag = attrPairs ? `<${node.tag} ${attrPairs}>` : `<${node.tag}>`;
  const textPart = node.text ? ` "${node.text}"` : '';
  const line = `${pad}${openTag}${textPart}`;

  if (node.children.length === 0) return line;
  return [line, ...node.children.map(c => formatDomShape(c, indent + 1))].join('\n');
}

function flattenSignatures(node: DomShapeNode, path = ''): string[] {
  const attrPairs = Object.entries(node.attrs)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => (v === '' ? k : `${k}=${v}`))
    .join(',');
  const segment = attrPairs ? `${node.tag}[${attrPairs}]` : node.tag;
  const fullPath = path ? `${path} > ${segment}` : segment;
  const self = node.text ? `${fullPath} "${node.text}"` : fullPath;
  return [self, ...node.children.flatMap(c => flattenSignatures(c, fullPath))];
}

/**
 * Compares a baseline `DomShapeNode` against a newly captured `DomShapeNode`
 * and reports structural additions and removals.
 */
export function diffDomShapes(
  baseline: DomShapeNode,
  current: DomShapeNode
): DomShapeDiff {
  const baseSet = new Set(flattenSignatures(baseline));
  const currSet = new Set(flattenSignatures(current));

  const removed = Array.from(baseSet).filter(s => !currSet.has(s));
  const added = Array.from(currSet).filter(s => !baseSet.has(s));

  const lines: string[] = [];
  if (removed.length === 0 && added.length === 0) {
    lines.push('No structural DOM drift detected.');
  } else {
    for (const r of removed) lines.push(`- ${r}`);
    for (const a of added) lines.push(`+ ${a}`);
  }

  return {
    added,
    removed,
    summary: lines.join('\n'),
  };
}
