/**
 * Regression fixture library runner.
 *
 * Lets a consumer maintain an ever-growing set of captured third-party DOM
 * shapes (passing shapes, historical drift regressions, guard states, and
 * known-broken shapes) and verify a `FlowSpec` against all of them in CI.
 */

import { checkFlow } from '../invariants/runner.js';
import type { CheckResult, FlowSpec } from '../invariants/types.js';
import { captureDomShape, type DomShapeNode } from '../snapshot/shape.js';

export type ExpectedFixtureOutcome = 'passed' | 'guarded' | 'drifted';

export interface DomFixture {
  readonly id: string;
  readonly description: string;
  /** ISO date when this DOM shape was observed or captured (e.g. "2026-12-02"). */
  readonly capturedAt?: string;
  /** Initial HTML placed into `document.body.innerHTML`. */
  readonly html: string;
  /** Optional hook to wire interactive DOM transitions (e.g. click -> open modal). */
  readonly setup?: (doc: Document) => void | Promise<void>;
  /** Optional input passed to `checkFlow`. */
  readonly input?: Record<string, unknown>;
  /** Expected flow outcome (default: 'passed'). */
  readonly expectOutcome?: ExpectedFixtureOutcome;
  /** When expectOutcome === 'guarded', optionally assert which guard matched. */
  readonly expectGuardId?: string;
  /** When expectOutcome === 'drifted', optionally assert which step failed. */
  readonly expectFailedStepId?: string;
  /** Optional post-run assertion on the mutated DOM (e.g. verify note was filled). */
  readonly verify?: (doc: Document, result: CheckResult) => void | Promise<void>;
}

export interface FixtureRunResult {
  readonly fixtureId: string;
  readonly description: string;
  readonly ok: boolean;
  readonly expected: ExpectedFixtureOutcome;
  readonly actual: CheckResult['status'];
  readonly result: CheckResult;
  readonly failureReason?: string;
}

export interface FixtureSuiteReport {
  readonly flowId: string;
  readonly passed: number;
  readonly failed: number;
  readonly total: number;
  readonly ok: boolean;
  readonly results: readonly FixtureRunResult[];
}

export interface RunFixtureSuiteOptions {
  readonly document?: Document;
  readonly baselineShape?: DomShapeNode;
}

/** Runs a `FlowSpec` against every fixture in `fixtures` and summarizes results. */
export async function runFixtureSuite(
  flow: FlowSpec,
  fixtures: readonly DomFixture[],
  options: RunFixtureSuiteOptions = {}
): Promise<FixtureSuiteReport> {
  const doc = options.document ?? document;
  const results: FixtureRunResult[] = [];

  for (const fixture of fixtures) {
    doc.body.innerHTML = fixture.html;
    if (fixture.setup) {
      await fixture.setup(doc);
    }

    const expected: ExpectedFixtureOutcome = fixture.expectOutcome ?? 'passed';
    const result = await checkFlow(flow, {
      document: doc,
      input: fixture.input,
      baselineShape: options.baselineShape,
    });

    let ok = result.status === expected;
    let failureReason: string | undefined;

    if (!ok) {
      failureReason = `Expected "${expected}" but got "${result.status}"${
        result.drift ? ` (${result.drift.message})` : ''
      }`;
    } else if (fixture.expectGuardId && result.guardId !== fixture.expectGuardId) {
      ok = false;
      failureReason = `Expected guard "${fixture.expectGuardId}" but got "${result.guardId ?? 'none'}"`;
    } else if (
      fixture.expectFailedStepId &&
      result.drift?.failedStepId !== fixture.expectFailedStepId
    ) {
      ok = false;
      failureReason = `Expected failed step "${fixture.expectFailedStepId}" but got "${result.drift?.failedStepId ?? 'none'}"`;
    }

    if (ok && fixture.verify) {
      try {
        await fixture.verify(doc, result);
      } catch (err) {
        ok = false;
        failureReason = err instanceof Error ? err.message : String(err);
      }
    }

    results.push({
      fixtureId: fixture.id,
      description: fixture.description,
      ok,
      expected,
      actual: result.status,
      result,
      ...(failureReason ? { failureReason } : {}),
    });
  }

  const passed = results.filter(r => r.ok).length;
  const failed = results.length - passed;

  return {
    flowId: flow.id,
    passed,
    failed,
    total: results.length,
    ok: failed === 0,
    results,
  };
}

/**
 * Helper to snapshot a live or captured DOM into a reusable regression fixture
 * record alongside its normalized structural shape.
 */
export function createRegressionFixture(
  id: string,
  description: string,
  root: Element | Document = document,
  capturedAt = new Date().toISOString().slice(0, 10)
): { fixture: DomFixture; shape: DomShapeNode } {
  const el = root instanceof Document ? root.body ?? root.documentElement : root;
  const shape = captureDomShape(el);
  return {
    fixture: {
      id,
      description,
      capturedAt,
      html: el.innerHTML,
      expectOutcome: 'passed',
    },
    shape,
  };
}
