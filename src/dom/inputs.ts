/**
 * Resilient text-input discovery and filling across both standard form controls
 * (`<textarea>`, `<input>`) and rich-text editors (`contenteditable="true"`).
 */

import { deepQuery, DeepQueryOptions } from './query.js';

export interface FindTextInputOptions extends DeepQueryOptions {
  /** Include single-line `<input>` elements in addition to textarea/contenteditable. */
  includeInput?: boolean;
}

/**
 * Finds a text input inside `scope`, handling drift from `<textarea>` to
 * contenteditable rich-text editors (ProseMirror, TipTap, Slate, etc.).
 */
export function findTextInput(
  scope: ParentNode = document,
  options: FindTextInputOptions = {}
): HTMLElement | null {
  const selectors = [
    'textarea',
    '[contenteditable="true"][role="textbox"]',
    '[contenteditable="true"]',
  ];
  if (options.includeInput) {
    selectors.push(
      'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"])'
    );
  }

  for (const selector of selectors) {
    const match = deepQuery<HTMLElement>(selector, scope, options);
    if (match) return match;
  }
  return null;
}

/**
 * Sets value on a native `<textarea>` or `<input>` via its prototype value
 * setter (so React/Vue/Angular controlled inputs observe the change) and
 * dispatches bubbling `input` and `change` events.
 */
export function fillFormControl(
  el: HTMLTextAreaElement | HTMLInputElement,
  value: string
): void {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const nativeSetter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  if (nativeSetter) {
    nativeSetter.call(el, value);
  } else {
    el.value = value;
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

/**
 * Fills a contenteditable rich-text editor by simulating a `paste` event first
 * (so editors with internal document models like ProseMirror/TipTap update
 * cleanly), falling back to `textContent` + `input` event when `ClipboardEvent`
 * or `DataTransfer` is unavailable (e.g. jsdom).
 */
export function fillContentEditable(el: HTMLElement, value: string): void {
  el.focus();
  if (typeof DataTransfer !== 'undefined' && typeof ClipboardEvent !== 'undefined') {
    try {
      const dt = new DataTransfer();
      dt.setData('text/plain', value);
      const notCancelled = el.dispatchEvent(
        new ClipboardEvent('paste', {
          clipboardData: dt,
          bubbles: true,
          cancelable: true,
        })
      );
      if (notCancelled && el.textContent?.includes(value)) {
        return;
      }
    } catch {
      // Fall through to direct DOM write when environment lacks full Clipboard support.
    }
  }
  el.textContent = value;
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

/** Fills any text input returned by `findTextInput`. */
export function fillTextInput(el: HTMLElement, value: string): void {
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) {
    fillFormControl(el, value);
  } else {
    fillContentEditable(el, value);
  }
}
