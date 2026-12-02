export {
  getElementText,
  isVisible,
  deepQuery,
  deepQueryAll,
  type DeepQueryOptions,
} from './dom/query.js';

export {
  DEFAULT_DIALOG_SELECTOR,
  createExclusionScope,
  createDialogScopeFinder,
  createRevealedElementFinder,
  type ExclusionScopeOptions,
  type ElementScope,
  type DialogScopeOptions,
  type RevealedElementOptions,
} from './dom/scope.js';

export {
  findTextInput,
  fillFormControl,
  fillContentEditable,
  fillTextInput,
  type FindTextInputOptions,
} from './dom/inputs.js';

export { sleep, pollFor } from './dom/wait.js';

export {
  captureDomShape,
  formatDomShape,
  diffDomShapes,
  type DomShapeNode,
  type CaptureDomShapeOptions,
  type DomShapeDiff,
} from './snapshot/shape.js';

export { defineFlow, checkFlow } from './invariants/runner.js';

export type {
  CheckContext,
  GuardCheck,
  FlowStep,
  FlowSpec,
  StepResult,
  DriftReport,
  CheckResult,
  CheckFlowOptions,
} from './invariants/types.js';

export {
  runFixtureSuite,
  createRegressionFixture,
  type ExpectedFixtureOutcome,
  type DomFixture,
  type FixtureRunResult,
  type FixtureSuiteReport,
  type RunFixtureSuiteOptions,
} from './fixtures/library.js';

export {
  probeEndpoint,
  type EndpointProbeOptions,
  type EndpointProbeResult,
} from './live/probe.js';
