import { describe, it, expect, beforeEach } from 'vitest';
import { runFixtureSuite } from '../src/index.js';
import { linkedinConnectFlow } from '../examples/linkedin-connect/flow.js';
import { LINKEDIN_CONNECT_FIXTURES } from '../examples/linkedin-connect/fixtures.js';

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('career-catalyst example: LinkedIn Connect-with-Note fixture suite', () => {
  it('passes all historical LinkedIn DOM shapes, guards, and drift detection', async () => {
    const report = await runFixtureSuite(
      linkedinConnectFlow,
      LINKEDIN_CONNECT_FIXTURES
    );

    const failures = report.results.filter(r => !r.ok);
    expect(failures).toEqual([]);
    expect(report.ok).toBe(true);
    expect(report.total).toBe(LINKEDIN_CONNECT_FIXTURES.length);

    // Verify the simulated future drift fixture produced a structured DriftReport
    const driftFixture = report.results.find(
      r => r.fixtureId === 'drift-missing-note-input'
    );
    expect(driftFixture?.result.status).toBe('drifted');
    expect(driftFixture?.result.drift?.failedStepId).toBe('fill-note-input');
    expect(driftFixture?.result.drift?.formattedShape).toContain(
      '<dialog data-testid="dialog" open>'
    );
  });
});
