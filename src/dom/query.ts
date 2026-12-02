/**
 * Shadow-DOM-aware querying and visibility helpers.
 * Pure browser-safe primitives with zero external dependencies.
 */

export interface DeepQueryOptions {
  /** Additional known shadow-host IDs or data-testid values to check first. */
  shadowHostIds?: readonly string[];
}

/** Reads text from any Element (including SVGElement where innerText is absent). */
export function getElementText(el: Element): string {
  return ((el as HTMLElement).innerText || el.textContent || '').trim();
}

/**
 * Returns true when an element occupies non-zero layout area and is not hidden
 * via the `hidden` attribute or `aria-hidden="true"`.
 */
export function isVisible(el: Element): boolean {
  if (el.hasAttribute('hidden') || el.getAttribute('aria-hidden') === 'true') {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function collectShadowRoots(
  root: ParentNode,
  shadowHostIds: readonly string[] = []
): ShadowRoot[] {
  const roots: ShadowRoot[] = [];
  const seen = new Set<ShadowRoot>();

  if (typeof document !== 'undefined') {
    for (const id of shadowHostIds) {
      const host =
        document.querySelector(`[data-testid="${id}"]`) || document.getElementById(id);
      if (host?.shadowRoot && !seen.has(host.shadowRoot)) {
        seen.add(host.shadowRoot);
        roots.push(host.shadowRoot);
      }
    }
  }

  const walk = (node: ParentNode): void => {
    for (const host of node.querySelectorAll('*')) {
      if (host.shadowRoot && !seen.has(host.shadowRoot)) {
        seen.add(host.shadowRoot);
        roots.push(host.shadowRoot);
        walk(host.shadowRoot);
      }
    }
  };
  walk(root);

  return roots;
}

/**
 * Queries `selector` in `root`, falling back to any open ShadowRoot under `root`
 * (and optional `shadowHostIds` at document level).
 */
export function deepQuery<T extends Element = Element>(
  selector: string,
  root: ParentNode = document,
  options: DeepQueryOptions = {}
): T | null {
  const direct = root.querySelector<T>(selector);
  if (direct) return direct;

  for (const shadow of collectShadowRoots(root, options.shadowHostIds)) {
    const match = shadow.querySelector<T>(selector);
    if (match) return match;
  }
  return null;
}

/**
 * Queries all elements matching `selector` across `root` and every open ShadowRoot
 * beneath it, deduplicated in tree order.
 */
export function deepQueryAll<T extends Element = Element>(
  selector: string,
  root: ParentNode = document,
  options: DeepQueryOptions = {}
): T[] {
  const results: T[] = [];
  const seen = new Set<Element>();

  const addAll = (node: ParentNode): void => {
    for (const el of node.querySelectorAll<T>(selector)) {
      if (!seen.has(el)) {
        seen.add(el);
        results.push(el);
      }
    }
  };

  addAll(root);
  for (const shadow of collectShadowRoots(root, options.shadowHostIds)) {
    addAll(shadow);
  }
  return results;
}
