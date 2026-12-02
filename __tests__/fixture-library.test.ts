import { describe, it, expect, beforeEach } from 'vitest';
import {
  createRegressionFixture,
  defineFlow,
  runFixtureSuite,
} from '../src/index.js';

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('fixture library runner', () => {
  const simpleFlow = defineFlow({
    id: 'modal-submit',
    name: 'Modal submit',
    description: 'Checks that a dialog with a submit control exists',
    steps: [
      {
        id: 'dialog',
        description: 'A dialog container exists',
        locate: ctx => ctx.document.querySelector('dialog, [role="dialog"]'),
      },
    ],
  });

  it('runs all fixtures and reports pass/fail totals', async () => {
    const report = await runFixtureSuite(simpleFlow, [
      {
        id: 'legacy-role-dialog',
        description: 'Old div[role=dialog]',
        html: '<div role="dialog"><button>OK</button></div>',
      },
      {
        id: 'native-dialog',
        description: 'New native <dialog>',
        html: '<dialog open><button>OK</button></dialog>',
      },
      {
        id: 'broken-div',
        description: 'Plain div with no dialog semantics',
        html: '<div class="popup"><button>OK</button></div>',
        expectOutcome: 'drifted',
        expectFailedStepId: 'dialog',
      },
    ]);

    expect(report.ok).toBe(true);
    expect(report.passed).toBe(3);
    expect(report.failed).toBe(0);
  });

  it('createRegressionFixture captures HTML and structural shape', () => {
    document.body.innerHTML = `<dialog open><textarea name="note"></textarea></dialog>`;
    const { fixture, shape } = createRegressionFixture(
      'captured-2026-12-02',
      'Native dialog with note textarea',
      document,
      '2026-12-02'
    );
    expect(fixture.capturedAt).toBe('2026-12-02');
    expect(fixture.html).toContain('<dialog open="">');
    expect(shape.children[0]?.tag).toBe('dialog');
  });
});
