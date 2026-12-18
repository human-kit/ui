import type { ComponentProps } from 'svelte';
import type ReasoningContentComponent from './content/reasoning-content.svelte';
import type ReasoningJumpToLatestComponent from './jump-to-latest/reasoning-jump-to-latest.svelte';
import type ReasoningRootComponent from './root/reasoning-root.svelte';
import type ReasoningSourcesComponent from './sources/reasoning-sources.svelte';
import type ReasoningSourcesContentComponent from './sources-content/reasoning-sources-content.svelte';
import type ReasoningSourcesTriggerComponent from './sources-trigger/reasoning-sources-trigger.svelte';
import type ReasoningStepComponent from './step/reasoning-step.svelte';
import type ReasoningStepContentComponent from './step-content/reasoning-step-content.svelte';
import type ReasoningStepCopyComponent from './step-copy/reasoning-step-copy.svelte';
import type ReasoningStepInputComponent from './step-io/reasoning-step-input.svelte';
import type ReasoningStepOutputComponent from './step-io/reasoning-step-output.svelte';
import type ReasoningStepLabelComponent from './step-label/reasoning-step-label.svelte';
import type ReasoningStepRetryComponent from './step-retry/reasoning-step-retry.svelte';
import type ReasoningStepTriggerComponent from './step-trigger/reasoning-step-trigger.svelte';
import type ReasoningStepsComponent from './steps/reasoning-steps.svelte';
import type ReasoningTriggerComponent from './trigger/reasoning-trigger.svelte';

export * as Reasoning from './index.parts.js';

export { default as ReasoningRoot } from './root/reasoning-root.svelte';
export { default as ReasoningTrigger } from './trigger/reasoning-trigger.svelte';
export { default as ReasoningContent } from './content/reasoning-content.svelte';
export { default as ReasoningJumpToLatest } from './jump-to-latest/reasoning-jump-to-latest.svelte';
export { default as ReasoningSteps } from './steps/reasoning-steps.svelte';
export { default as ReasoningStep } from './step/reasoning-step.svelte';
export { default as ReasoningStepLabel } from './step-label/reasoning-step-label.svelte';
export { default as ReasoningStepTrigger } from './step-trigger/reasoning-step-trigger.svelte';
export { default as ReasoningStepContent } from './step-content/reasoning-step-content.svelte';
export { default as ReasoningStepInput } from './step-io/reasoning-step-input.svelte';
export { default as ReasoningStepOutput } from './step-io/reasoning-step-output.svelte';
export { default as ReasoningStepCopy } from './step-copy/reasoning-step-copy.svelte';
export { default as ReasoningStepRetry } from './step-retry/reasoning-step-retry.svelte';
export { default as ReasoningSources } from './sources/reasoning-sources.svelte';
export { default as ReasoningSourcesTrigger } from './sources-trigger/reasoning-sources-trigger.svelte';
export { default as ReasoningSourcesContent } from './sources-content/reasoning-sources-content.svelte';

export type ReasoningRootProps = ComponentProps<typeof ReasoningRootComponent>;
export type ReasoningTriggerProps = ComponentProps<typeof ReasoningTriggerComponent>;
export type ReasoningContentProps = ComponentProps<typeof ReasoningContentComponent>;
export type ReasoningJumpToLatestProps = ComponentProps<typeof ReasoningJumpToLatestComponent>;
export type ReasoningStepsProps = ComponentProps<typeof ReasoningStepsComponent>;
export type ReasoningStepProps = ComponentProps<typeof ReasoningStepComponent>;
export type ReasoningStepLabelProps = ComponentProps<typeof ReasoningStepLabelComponent>;
export type ReasoningStepTriggerProps = ComponentProps<typeof ReasoningStepTriggerComponent>;
export type ReasoningStepContentProps = ComponentProps<typeof ReasoningStepContentComponent>;
export type ReasoningStepInputProps = ComponentProps<typeof ReasoningStepInputComponent>;
export type ReasoningStepOutputProps = ComponentProps<typeof ReasoningStepOutputComponent>;
export type ReasoningStepCopyProps = ComponentProps<typeof ReasoningStepCopyComponent>;
export type ReasoningStepRetryProps = ComponentProps<typeof ReasoningStepRetryComponent>;
export type ReasoningSourcesProps = ComponentProps<typeof ReasoningSourcesComponent>;
export type ReasoningSourcesTriggerProps = ComponentProps<typeof ReasoningSourcesTriggerComponent>;
export type ReasoningSourcesContentProps = ComponentProps<typeof ReasoningSourcesContentComponent>;
export type {
	ReasoningSource,
	ReasoningSourcesState,
	ReasoningStepState,
	ReasoningStepStatus,
	ReasoningTriggerState
} from './types.js';
export {
	getReasoningContext,
	setReasoningContext,
	useReasoningContext,
	type ReasoningContext
} from './root/context.js';

import * as ReasoningParts from './index.parts.js';
export default ReasoningParts;
