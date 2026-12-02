/** Structural-invariant flow definition and execution engine. */

import { pollFor } from '../dom/wait.js';
import { captureDomShape, diffDomShapes, formatDomShape } from '../snapshot/shape.js';
import type {
  CheckContext,
  CheckFlowOptions,
  CheckResult,
  DriftReport,
  FlowSpec,
  StepResult,
} from './types.js';

/** Identity helper providing full type inference when declaring a `FlowSpec`. */
export function defineFlow(spec: FlowSpec): FlowSpec {
  return spec;
}

/**
 * Executes a `FlowSpec` against the current DOM (live browser or jsdom fixture).
 *
 * 1. Runs all `guards` in order — if one matches, exits cleanly with `status: 'guarded'`.
 * 2. Runs `beforeRun` (if provided) to snapshot pre-existing DOM state.
 * 3. Evaluates each `FlowStep`'s structural invariant in order, running `act` when present.
 * 4. On the first non-optional failure (or thrown error), captures a structural
 *    `DomShapeNode` (plus diff against `baselineShape` if provided) and returns
 *    `status: 'drifted'` with a full `DriftReport`.
 */
export async function checkFlow(
  spec: FlowSpec,
  options: CheckFlowOptions = {}
): Promise<CheckResult> {
  const startedAt = Date.now();
  const doc = options.document ?? document;
  const ctx: CheckContext = {
    document: doc,
    state: {},
    input: options.input ?? {},
  };

  for (const guard of spec.guards ?? []) {
    if (await guard.matches(ctx)) {
      return {
        flowId: spec.id,
        status: 'guarded',
        guardId: guard.id,
        steps: [],
        durationMs: Date.now() - startedAt,
      };
    }
  }

  if (spec.beforeRun) {
    await spec.beforeRun(ctx);
  }

  const stepResults: StepResult[] = [];

  for (const step of spec.steps) {
    const stepStart = Date.now();
    try {
      let target: unknown;
      if (step.timeoutMs && step.timeoutMs > 0) {
        const intervalMs = step.intervalMs ?? 100;
        // Support both sync and async locate functions while polling.
        const deadline = Date.now() + step.timeoutMs;
        while (true) {
          target = await step.locate(ctx);
          if (target) break;
          if (Date.now() >= deadline) break;
          await pollFor(() => null, intervalMs, intervalMs);
        }
      } else {
        target = await step.locate(ctx);
      }

      if (!target) {
        if (step.optional) {
          stepResults.push({
            stepId: step.id,
            description: step.description,
            status: 'skipped',
            durationMs: Date.now() - stepStart,
          });
          continue;
        }

        const drift = buildDriftReport(
          spec.id,
          step.id,
          step.description,
          `Invariant failed at step "${step.id}": ${step.description}`,
          doc,
          options
        );
        stepResults.push({
          stepId: step.id,
          description: step.description,
          status: 'failed',
          durationMs: Date.now() - stepStart,
          error: drift.message,
        });
        return {
          flowId: spec.id,
          status: 'drifted',
          steps: stepResults,
          drift,
          durationMs: Date.now() - startedAt,
        };
      }

      if (step.act) {
        await step.act(target, ctx);
      }

      const matchedTag =
        typeof Element !== 'undefined' && target instanceof Element
          ? target.tagName.toLowerCase()
          : undefined;

      stepResults.push({
        stepId: step.id,
        description: step.description,
        status: 'passed',
        durationMs: Date.now() - stepStart,
        ...(matchedTag ? { matchedTag } : {}),
      });
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      const drift = buildDriftReport(
        spec.id,
        step.id,
        step.description,
        `Step "${step.id}" threw: ${errorMsg}`,
        doc,
        options
      );
      stepResults.push({
        stepId: step.id,
        description: step.description,
        status: 'failed',
        durationMs: Date.now() - stepStart,
        error: errorMsg,
      });
      return {
        flowId: spec.id,
        status: 'drifted',
        steps: stepResults,
        drift,
        durationMs: Date.now() - startedAt,
      };
    }
  }

  return {
    flowId: spec.id,
    status: 'passed',
    steps: stepResults,
    durationMs: Date.now() - startedAt,
  };
}

function buildDriftReport(
  flowId: string,
  failedStepId: string,
  invariant: string,
  message: string,
  doc: Document,
  options: CheckFlowOptions
): DriftReport {
  const capturedShape = captureDomShape(doc, options.snapshotOptions);
  const formattedShape = formatDomShape(capturedShape);
  const diff = options.baselineShape
    ? diffDomShapes(options.baselineShape, capturedShape)
    : undefined;

  return {
    flowId,
    failedStepId,
    invariant,
    message,
    capturedShape,
    formattedShape,
    ...(diff ? { diff } : {}),
  };
}
