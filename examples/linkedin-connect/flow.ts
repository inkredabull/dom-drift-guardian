/**
 * Example consumer flow: LinkedIn "Connect with a note" workflow for career-catalyst.
 *
 * Demonstrates how a project installs `@inkredabull/dom-drift-guardian` and
 * encodes its third-party UI automation as structural invariants instead of
 * brittle CSS selectors.
 */

import {
  createDialogScopeFinder,
  createExclusionScope,
  createRevealedElementFinder,
  deepQuery,
  defineFlow,
  fillTextInput,
  findTextInput,
  getElementText,
  type CheckContext,
} from '../../src/index.js';

const LINKEDIN_RAIL_HEADINGS = [
  'more profiles for you',
  'people you may know',
  'people also viewed',
  'similar profiles',
];

const LINKEDIN_SHADOW_HOSTS = ['interop-shadowdom', 'interop-outlet'];

function matchConnectButton(el: Element): boolean {
  const label = (el.getAttribute('aria-label') || '').toLowerCase();
  const text = getElementText(el)
    .toLowerCase()
    .replace(/[^a-z ]/g, '')
    .trim();
  return label.startsWith('invite ') || text === 'connect';
}

function matchMoreButton(el: Element): boolean {
  const label = (el.getAttribute('aria-label') || '').trim().toLowerCase();
  const text = getElementText(el);
  if (el.querySelector('svg[id="overflow-web-ios-small"]')) return true;
  return (
    label === 'more' ||
    label.startsWith('more actions') ||
    text === '...' ||
    text === '…' ||
    text === '•••'
  );
}

function getDegreeBadge(doc: Document): string | null {
  const h1 = doc.querySelector('h1');
  if (!h1) return null;
  let node: Element | null = h1.parentElement;
  let hops = 0;
  while (node && node !== doc.body && hops < 4) {
    const span = Array.from(node.querySelectorAll('span')).find(s => {
      const t = getElementText(s);
      return t === '1st' || t === '2nd' || t === '3rd';
    });
    if (span) return getElementText(span);
    node = node.parentElement;
    hops++;
  }
  return null;
}

function findAddNoteControl(scope: ParentNode): Element | null {
  const byAria =
    deepQuery('button[aria-label="Add a note"]', scope, {
      shadowHostIds: LINKEDIN_SHADOW_HOSTS,
    }) ||
    deepQuery('a[aria-label="Add a note"]', scope, {
      shadowHostIds: LINKEDIN_SHADOW_HOSTS,
    });
  if (byAria) return byAria;

  const candidates = Array.from(scope.querySelectorAll('button, a'));
  return (
    candidates.find(el =>
      getElementText(el).toLowerCase().includes('add a note')
    ) ?? null
  );
}

export const linkedinConnectFlow = defineFlow({
  id: 'linkedin-connect-with-note',
  name: 'LinkedIn Connect with Note',
  description:
    'Opens the invitation modal on a LinkedIn profile (via direct Connect or More dropdown), optionally clicks Add a note, and fills the custom message input.',

  guards: [
    {
      id: 'already-connected',
      description: 'Profile already has a 1st-degree connection badge',
      matches: ctx => getDegreeBadge(ctx.document) === '1st',
    },
    {
      id: 'invite-pending',
      description: 'Connection request is already pending',
      matches: ctx =>
        Array.from(ctx.document.querySelectorAll('button')).some(
          b => getElementText(b).toLowerCase() === 'pending'
        ),
    },
  ],

  beforeRun: ctx => {
    ctx.state.scope = createExclusionScope({
      root: ctx.document,
      headingTexts: LINKEDIN_RAIL_HEADINGS,
      isRegionBoundary: node =>
        node.tagName === 'ASIDE' ||
        node.querySelectorAll('a[href*="/in/"]').length > 1,
    });
    ctx.state.findDialogScope = createDialogScopeFinder({
      root: ctx.document,
    });
  },

  steps: [
    {
      id: 'trigger-connect',
      description:
        'A visible Connect action is reachable on the profile (directly or via the More dropdown), outside suggestion rails',
      locate: (ctx: CheckContext) => {
        const { inScope } = ctx.state.scope as ReturnType<
          typeof createExclusionScope
        >;

        const direct = Array.from(
          ctx.document.querySelectorAll('button, a')
        ).find(el => inScope(el) && matchConnectButton(el));
        if (direct) return direct;

        const moreBtn = Array.from(ctx.document.querySelectorAll('button')).find(
          el => inScope(el) && matchMoreButton(el)
        );
        if (!moreBtn) return null;

        const findMenuConnect = createRevealedElementFinder({
          root: ctx.document,
          inScope,
          predicate: el => {
            const text = getElementText(el)
              .replace(/\s+/g, ' ')
              .toLowerCase()
              .replace(/[^a-z ]/g, '')
              .trim();
            if (text === 'connect') return true;
            const label = (el.getAttribute('aria-label') || '').toLowerCase();
            const href = (el.getAttribute('href') || '').toLowerCase();
            return (
              label.startsWith('connect') ||
              label.includes('invite') ||
              href.includes('invite')
            );
          },
        });

        (moreBtn as HTMLElement).click();
        return findMenuConnect();
      },
      act: target => {
        (target as HTMLElement).click();
      },
    },
    {
      id: 'click-add-note',
      description:
        'If the modal presents an "Add a note" button or link, click it to reveal the note field',
      optional: true,
      locate: ctx => {
        const findDialog = ctx.state.findDialogScope as () => ParentNode | null;
        const scope = findDialog() ?? ctx.document;
        return findAddNoteControl(scope);
      },
      act: target => {
        (target as HTMLElement).click();
      },
    },
    {
      id: 'fill-note-input',
      description:
        'A note input (<textarea> or contenteditable textbox) is reachable inside the newly opened invite dialog and accepts text',
      locate: ctx => {
        const findDialog = ctx.state.findDialogScope as () => ParentNode | null;
        const scope = findDialog() ?? ctx.document;
        return findTextInput(scope, { shadowHostIds: LINKEDIN_SHADOW_HOSTS });
      },
      act: (target, ctx) => {
        const message =
          typeof ctx.input.message === 'string'
            ? ctx.input.message
            : 'Great connecting with you!';
        fillTextInput(target as HTMLElement, message);
      },
    },
  ],
});
