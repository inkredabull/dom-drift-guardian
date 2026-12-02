import { describe, it, expect, beforeEach } from 'vitest';
import {
  createDialogScopeFinder,
  createExclusionScope,
  createRevealedElementFinder,
  deepQuery,
  deepQueryAll,
  fillTextInput,
  findTextInput,
  getElementText,
  isVisible,
  pollFor,
} from '../src/index.js';

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('query primitives', () => {
  it('deepQuery and deepQueryAll traverse open shadow roots', () => {
    const host = document.createElement('div');
    host.setAttribute('data-testid', 'shadow-host');
    document.body.appendChild(host);
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<button class="action">Submit</button>';

    const found = deepQuery('button.action', document, { shadowHostIds: ['shadow-host'] });
    expect(found).not.toBeNull();
    expect(getElementText(found!)).toBe('Submit');
    expect(deepQueryAll('button', document)).toHaveLength(1);
  });

  it('isVisible returns false for hidden or aria-hidden elements', () => {
    document.body.innerHTML = `
      <button id="vis">OK</button>
      <button id="hid" hidden>Hidden</button>
      <button id="aria" aria-hidden="true">AriaHidden</button>
    `;
    expect(isVisible(document.getElementById('vis')!)).toBe(true);
    expect(isVisible(document.getElementById('hid')!)).toBe(false);
    expect(isVisible(document.getElementById('aria')!)).toBe(false);
  });
});

describe('scope primitives', () => {
  it('createExclusionScope excludes regions by heading text', () => {
    document.body.innerHTML = `
      <main><button id="primary">Connect</button></main>
      <aside>
        <h2>People you may know</h2>
        <a href="/u/1">One</a>
        <a href="/u/2">Two</a>
        <button id="decoy">Connect</button>
      </aside>
    `;
    const { inScope } = createExclusionScope({ headingTexts: ['People you may know'] });
    expect(inScope(document.getElementById('primary')!)).toBe(true);
    expect(inScope(document.getElementById('decoy')!)).toBe(false);
  });

  it('createDialogScopeFinder ignores pre-existing dialogs and matches native <dialog>', () => {
    document.body.innerHTML = `<div role="dialog" id="old"><textarea id="old-ta"></textarea></div>`;
    const findDialog = createDialogScopeFinder();

    document.body.insertAdjacentHTML(
      'beforeend',
      `<dialog data-testid="dialog" open><div contenteditable="true" id="new-ed"></div></dialog>`
    );

    const scope = findDialog();
    expect((scope as Element)?.tagName).toBe('DIALOG');
  });

  it('createRevealedElementFinder picks the tightest newly inserted element', () => {
    document.body.innerHTML = `<div id="menu"></div>`;
    const findRevealed = createRevealedElementFinder({
      predicate: el => getElementText(el) === 'Connect',
    });

    document.getElementById('menu')!.innerHTML = `
      <div class="row"><span class="label">Connect</span></div>
    `;

    const found = findRevealed();
    expect(found?.className).toBe('label');
  });
});

describe('input primitives', () => {
  it('finds and fills a native <textarea> with input/change events', () => {
    document.body.innerHTML = `<textarea id="ta"></textarea>`;
    const ta = findTextInput() as HTMLTextAreaElement;
    let inputs = 0;
    let changes = 0;
    ta.addEventListener('input', () => inputs++);
    ta.addEventListener('change', () => changes++);

    fillTextInput(ta, 'Hello world');
    expect(ta.value).toBe('Hello world');
    expect(inputs).toBe(1);
    expect(changes).toBe(1);
  });

  it('finds and fills a contenteditable textbox when no <textarea> exists', () => {
    document.body.innerHTML = `<div contenteditable="true" role="textbox" id="ed"></div>`;
    const ed = findTextInput()!;
    let inputs = 0;
    ed.addEventListener('input', () => inputs++);

    fillTextInput(ed, 'Rich text note');
    expect(ed.textContent).toBe('Rich text note');
    expect(inputs).toBe(1);
  });
});

describe('pollFor', () => {
  it('resolves when predicate becomes truthy and returns null on timeout', async () => {
    let n = 0;
    const hit = await pollFor(() => (++n >= 2 ? 'ok' : null), 200, 1);
    expect(hit).toBe('ok');

    const miss = await pollFor(() => null, 10, 2);
    expect(miss).toBeNull();
  });
});
