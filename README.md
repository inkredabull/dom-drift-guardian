# @inkredabull/dom-drift-guardian

Generic TypeScript toolkit for guarding browser-automation pipelines against third-party UI/DOM drift.

Instead of asserting brittle CSS selectors that break whenever a vendor hashes classes or refactors markup, `dom-drift-guardian` lets you:

1. **Write resilient DOM steps** using structural primitives: shadow-DOM traversal (`deepQuery`), negative region scoping (`createExclusionScope`), before/after DOM diffing for dialogs and menus (`createDialogScopeFinder`, `createRevealedElementFinder`), and input discovery/filling across `<textarea>`, `<input>`, and `contenteditable` editors (`findTextInput`, `fillTextInput`).
2. **Assert structural invariants** (`defineFlow`, `checkFlow`) with early-exit guards and automatic structural DOM-shape capture + diffing (`captureDomShape`, `diffDomShapes`) whenever an invariant breaks.
3. **Accumulate a regression fixture library** (`runFixtureSuite`, `createRegressionFixture`) of every historical DOM shape you have fixed, so fixes stay green permanently.
4. **Probe live HTTP/JSON endpoints** (`probeEndpoint`) with retry-on-block handling for intermittent WAF/bot gates.

Zero runtime dependencies. Works in browsers (Chrome extensions, injected scripts, Playwright `page.evaluate`) and in Node/jsdom test suites.

## Install

```bash
npm install github:inkredabull/dom-drift-guardian
```

## Quick Start

```ts
import {
  createDialogScopeFinder,
  createExclusionScope,
  defineFlow,
  checkFlow,
  fillTextInput,
  findTextInput,
} from '@inkredabull/dom-drift-guardian';

const inviteFlow = defineFlow({
  id: 'connect-with-note',
  name: 'Connect with Note',
  description: 'Open invite modal and fill custom note',
  beforeRun: ctx => {
    ctx.state.scope = createExclusionScope({
      root: ctx.document,
      headingTexts: ['People you may know'],
    });
    ctx.state.findDialog = createDialogScopeFinder({ root: ctx.document });
  },
  steps: [
    {
      id: 'open-modal',
      description: 'Click Connect outside suggestion rails',
      locate: ctx => {
        const { inScope } = ctx.state.scope as ReturnType<typeof createExclusionScope>;
        return Array.from(ctx.document.querySelectorAll('button, a')).find(
          el => inScope(el) && el.textContent?.trim() === 'Connect'
        );
      },
      act: el => (el as HTMLElement).click(),
    },
    {
      id: 'fill-note',
      description: 'Fill textarea or contenteditable inside the newly opened dialog',
      locate: ctx => {
        const findDialog = ctx.state.findDialog as () => ParentNode | null;
        return findTextInput(findDialog() ?? ctx.document);
      },
      act: (el, ctx) => fillTextInput(el as HTMLElement, String(ctx.input.message ?? '')),
    },
  ],
});

const result = await checkFlow(inviteFlow, { input: { message: 'Great to meet you!' } });
if (result.status === 'drifted') {
  console.error(result.drift.message);
  console.error(result.drift.formattedShape);
}
```

See [`examples/linkedin-connect/`](./examples/linkedin-connect/) for a complete example guarding `career-catalyst`'s LinkedIn Connect-with-Note workflow against historical DOM shifts (`<div role="dialog">` -> `<dialog>`, `<textarea>` -> `contenteditable`, `<button>` -> `<a>`, More dropdown diffing, and suggestion rail exclusion).

## Development

```bash
npm install
npm run type-check
npm test
npm run build
```
