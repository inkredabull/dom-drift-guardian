import { describe, it, expect, beforeEach } from 'vitest';
import { captureDomShape, diffDomShapes, formatDomShape } from '../src/index.js';

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('DOM shape snapshotting & diffing', () => {
  it('ignores volatile class names and captures semantic structure', () => {
    document.body.innerHTML = `
      <div class="css-1a2b3c" role="dialog">
        <textarea class="hash-999" name="message"></textarea>
      </div>
    `;
    const shape = captureDomShape(document);
    const formatted = formatDomShape(shape);
    expect(formatted).toContain('<div role="dialog">');
    expect(formatted).toContain('<textarea name="message">');
    expect(formatted).not.toContain('css-1a2b3c');
    expect(formatted).not.toContain('hash-999');
  });

  it('diffs <div role="dialog"> + <textarea> against native <dialog> + contenteditable', () => {
    document.body.innerHTML = `<div role="dialog"><textarea></textarea></div>`;
    const before = captureDomShape(document);

    document.body.innerHTML = `<dialog data-testid="dialog" open><div contenteditable="true" role="textbox"></div></dialog>`;
    const after = captureDomShape(document);

    const diff = diffDomShapes(before, after);
    expect(diff.removed.some(s => s.includes('div[role=dialog]'))).toBe(true);
    expect(diff.removed.some(s => s.includes('textarea'))).toBe(true);
    expect(diff.added.some(s => s.includes('dialog[data-testid=dialog,open]'))).toBe(true);
    expect(diff.added.some(s => s.includes('contenteditable=true'))).toBe(true);
    expect(diff.summary).toContain('- ');
    expect(diff.summary).toContain('+ ');
  });
});
