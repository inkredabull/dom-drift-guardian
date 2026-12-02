import { describe, it, expect, beforeEach } from 'vitest';
import { captureDomShape, checkFlow, defineFlow } from '../src/index.js';

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('invariant runner (checkFlow)', () => {
  const sampleFlow = defineFlow({
    id: 'contact-form',
    name: 'Contact form',
    description: 'Finds message input and submit button',
    guards: [
      {
        id: 'already-submitted',
        description: 'Confirmation banner already visible',
        matches: ctx => !!ctx.document.querySelector('[data-testid="sent-banner"]'),
      },
    ],
    steps: [
      {
        id: 'find-input',
        description: 'A textarea or contenteditable input is present',
        locate: ctx =>
          ctx.document.querySelector('textarea, [contenteditable="true"]'),
      },
      {
        id: 'find-submit',
        description: 'A submit button is present',
        locate: ctx => ctx.document.querySelector('button[type="submit"]'),
      },
    ],
  });

  it('passes when all structural invariants hold', async () => {
    document.body.innerHTML = `<form><textarea></textarea><button type="submit">Send</button></form>`;
    const result = await checkFlow(sampleFlow);
    expect(result.status).toBe('passed');
    expect(result.steps).toHaveLength(2);
    expect(result.steps.every(s => s.status === 'passed')).toBe(true);
  });

  it('exits with guarded status when a guard matches', async () => {
    document.body.innerHTML = `<div data-testid="sent-banner">Thanks!</div>`;
    const result = await checkFlow(sampleFlow);
    expect(result.status).toBe('guarded');
    expect(result.guardId).toBe('already-submitted');
  });

  it('returns drifted status with captured DOM shape and diff against baseline on break', async () => {
    document.body.innerHTML = `<form><textarea></textarea><button type="submit">Send</button></form>`;
    const baseline = captureDomShape(document);

    document.body.innerHTML = `<form><textarea></textarea><a href="#send">Send</a></form>`;
    const result = await checkFlow(sampleFlow, { baselineShape: baseline });
    expect(result.status).toBe('drifted');
    expect(result.drift?.failedStepId).toBe('find-submit');
    expect(result.drift?.formattedShape).toContain('<a href="#send"> "Send"');
    expect(result.drift?.diff?.removed.some(s => s.includes('button[type=submit]'))).toBe(true);
    expect(result.drift?.diff?.added.some(s => s.includes('a[href='))).toBe(true);
  });
});
