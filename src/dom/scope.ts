/**
 * Structural scoping and before/after DOM diffing helpers.
 *
 * Instead of relying on brittle container class names, these helpers:
 *   1. Negatively scope out irrelevant regions (e.g. sidebars / suggestion rails).
 *   2. Diff DOM state before and after an interaction to locate newly opened
 *      dialogs or dropdown menu items regardless of tag or class reshuffles.
 */

import { getElementText, isVisible } from './query.js';

export const DEFAULT_DIALOG_SELECTOR =
  'dialog, [role="dialog"], [role="alertdialog"], [data-testid="dialog"]';

export interface ExclusionScopeOptions {
  /** Case-insensitive heading strings that identify regions to exclude. */
  headingTexts?: readonly string[];
  /** Tag names considered heading candidates (default: h2, h3, span, div). */
  headingSelector?: string;
  /** Maximum ancestor hops to walk up from a matched heading (default: 6). */
  maxAncestorHops?: number;
  /**
   * Predicate deciding whether an ancestor element represents the full region to
   * exclude. Defaults to `<aside>` or `<section>` or a container with >1 links.
   */
  isRegionBoundary?: (ancestor: Element) => boolean;
  /** Explicit CSS selectors for containers to always exclude. */
  excludeSelectors?: readonly string[];
  /** Root node to search (default: document). */
  root?: ParentNode;
}

export interface ElementScope {
  readonly excludedRegions: readonly Element[];
  /** True when `el` is visible and not inside any excluded region. */
  inScope: (el: Element) => boolean;
}

function defaultRegionBoundary(node: Element): boolean {
  return (
    node.tagName === 'ASIDE' ||
    node.tagName === 'SECTION' ||
    node.querySelectorAll('a[href]').length > 1
  );
}

/**
 * Builds a negative-scoping filter that excludes suggestion rails, sidebars,
 * or any container marked by heading text or CSS selectors.
 */
export function createExclusionScope(options: ExclusionScopeOptions = {}): ElementScope {
  const root = options.root ?? document;
  const headings = new Set((options.headingTexts ?? []).map(h => h.trim().toLowerCase()));
  const headingSelector = options.headingSelector ?? 'h2, h3, span, div';
  const maxHops = options.maxAncestorHops ?? 6;
  const isBoundary = options.isRegionBoundary ?? defaultRegionBoundary;

  const excludedRegions: Element[] = [];
  const seen = new Set<Element>();

  for (const sel of options.excludeSelectors ?? []) {
    for (const el of root.querySelectorAll(sel)) {
      if (!seen.has(el)) {
        seen.add(el);
        excludedRegions.push(el);
      }
    }
  }

  if (headings.size > 0) {
    for (const el of root.querySelectorAll(headingSelector)) {
      const text = getElementText(el).toLowerCase();
      if (!headings.has(text)) continue;

      let node: Element | null = el.parentElement;
      let hops = 0;
      while (node && node !== document.body && hops < maxHops) {
        if (isBoundary(node)) {
          if (!seen.has(node)) {
            seen.add(node);
            excludedRegions.push(node);
          }
          break;
        }
        node = node.parentElement;
        hops++;
      }
    }
  }

  const isExcluded = (el: Element): boolean =>
    excludedRegions.some(region => region.contains(el));

  return {
    excludedRegions,
    inScope: (el: Element) => isVisible(el) && !isExcluded(el),
  };
}

export interface DialogScopeOptions {
  /** Selector matching dialog-like containers (defaults to native + ARIA + data-testid). */
  selector?: string;
  /** Root node to snapshot and query (default: document). */
  root?: ParentNode;
  /** Fallback node when no new dialog has appeared (default: root). */
  fallback?: ParentNode | null;
}

/**
 * Snapshots dialogs already present in the DOM BEFORE an action is triggered.
 * The returned finder resolves to the newest visible dialog that appeared AFTER
 * the snapshot — ignoring persistent overlays (e.g. chat widgets) and catching
 * both `<div role="dialog">` and native `<dialog>` elements.
 */
export function createDialogScopeFinder(
  options: DialogScopeOptions = {}
): () => ParentNode | null {
  const selector = options.selector ?? DEFAULT_DIALOG_SELECTOR;
  const root = options.root ?? document;
  const fallback = options.fallback === undefined ? root : options.fallback;
  const preExisting = new Set(root.querySelectorAll(selector));

  return function findDialogScope(): ParentNode | null {
    const dialogs = Array.from(root.querySelectorAll(selector)).filter(
      d => isVisible(d) && !preExisting.has(d)
    );
    return dialogs[dialogs.length - 1] ?? fallback;
  };
}

export interface RevealedElementOptions {
  /** Filter applied to newly added or newly visible elements. */
  predicate: (el: Element) => boolean;
  /** Optional scope predicate (e.g. from `createExclusionScope().inScope`). */
  inScope?: (el: Element) => boolean;
  /** Root node to observe (default: document). */
  root?: ParentNode;
}

/**
 * Snapshots all elements and their visibility BEFORE an interaction (such as
 * clicking a "More" dropdown), then returns a finder that locates the tightest
 * newly-inserted or newly-visible element matching `predicate`.
 */
export function createRevealedElementFinder(
  options: RevealedElementOptions
): () => Element | null {
  const root = options.root ?? document;
  const inScope = options.inScope ?? isVisible;
  const allEls = (): Element[] => Array.from(root.querySelectorAll('*'));
  const beforeEls = new Set(allEls());
  const beforeVisible = new Set(allEls().filter(isVisible));

  return function findRevealed(): Element | null {
    const candidates = allEls().filter(el => {
      const isNew = !beforeEls.has(el);
      const becameVisible = !beforeVisible.has(el) && isVisible(el);
      if (!isNew && !becameVisible) return false;
      if (!inScope(el)) return false;
      return options.predicate(el);
    });

    if (candidates.length === 0) return null;

    // Prefer the tightest wrapper (fewest descendant elements) so clicks land
    // directly on the interactive item rather than an outer menu container.
    candidates.sort(
      (a, b) => a.querySelectorAll('*').length - b.querySelectorAll('*').length
    );
    return candidates[0] ?? null;
  };
}
