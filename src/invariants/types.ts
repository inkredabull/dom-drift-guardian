/** Core types for structural-invariant flow definitions and drift reports. */

import type { CaptureDomShapeOptions, DomShapeDiff, DomShapeNode } from '../snapshot/shape.js';

export interface CheckContext {
  /** Document under test (defaults to global `document`). */
  readonly document: Document;
  /** Mutable key-value bag shared across steps in a single flow run. */
  readonly state: Record<string, unknown>;
  /** Arbitrary runtime payload passed by the caller (e.g. note text to fill). */
  readonly input: Record<string, unknown>;
}

/**
 * An early-exit guard evaluated before invariant steps run (e.g. "already
 * connected" or "invite already pending"). When `matches` returns true, the
 * flow exits cleanly with `status: 'guarded'` instead of flagging drift.
 */
export interface GuardCheck {
  readonly id: string;
  readonly description: string;
  readonly matches: (ctx: CheckContext) => boolean | Promise<boolean>;
}

/**
 * One structural invariant in a flow. `locate` asserts the structural
 * requirement (returning the matched element or truthy artifact, or `null` on
 * drift). Optional `act` advances the UI to the next state (e.g. clicks a
 * button or fills an editor).
 */
export interface FlowStep<T = Element> {
  readonly id: string;
  readonly description: string;
  /** If true, a `null` return from `locate` is skipped rather than failing the flow. */
  readonly optional?: boolean;
  /** Poll timeout in ms when waiting for async transitions (default: 0 = immediate). */
  readonly timeoutMs?: number;
  /** Poll interval in ms when `timeoutMs > 0` (default: 100). */
  readonly intervalMs?: number;
  /** Structural invariant matcher. Returning null/undefined triggers a drift report. */
  readonly locate: (ctx: CheckContext) => T | null | undefined | Promise<T | null | undefined>;
  /** Optional interaction to execute once `locate` succeeds. */
  readonly act?: (target: T, ctx: CheckContext) => void | Promise<void>;
}

export interface FlowSpec {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly guards?: readonly GuardCheck[];
  /** Optional setup hook executed once before steps (e.g. snapshotting pre-existing dialogs). */
  readonly beforeRun?: (ctx: CheckContext) => void | Promise<void>;
  readonly steps: readonly FlowStep<any>[];
}

export interface StepResult {
  readonly stepId: string;
  readonly description: string;
  readonly status: 'passed' | 'skipped' | 'failed';
  readonly durationMs: number;
  readonly matchedTag?: string;
  readonly error?: string;
}

export interface DriftReport {
  readonly flowId: string;
  readonly failedStepId: string;
  readonly invariant: string;
  readonly message: string;
  readonly capturedShape: DomShapeNode;
  readonly formattedShape: string;
  readonly diff?: DomShapeDiff;
}

export interface CheckResult {
  readonly flowId: string;
  readonly status: 'passed' | 'guarded' | 'drifted';
  readonly guardId?: string;
  readonly steps: readonly StepResult[];
  readonly drift?: DriftReport;
  readonly durationMs: number;
}

export interface CheckFlowOptions {
  readonly document?: Document;
  readonly input?: Record<string, unknown>;
  /** Optional baseline shape to diff against if a step fails. */
  readonly baselineShape?: DomShapeNode;
  readonly snapshotOptions?: CaptureDomShapeOptions;
}
