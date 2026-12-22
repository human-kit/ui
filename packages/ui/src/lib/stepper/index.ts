import type { ComponentProps } from 'svelte';
import type StepperContentComponent from './content/stepper-content.svelte';
import type StepperDescriptionComponent from './description/stepper-description.svelte';
import type StepperIndicatorComponent from './indicator/stepper-indicator.svelte';
import type StepperItemComponent from './item/stepper-item.svelte';
import type StepperListComponent from './list/stepper-list.svelte';
import type StepperNextComponent from './next/stepper-next.svelte';
import type StepperPreviousComponent from './previous/stepper-previous.svelte';
import type StepperRootComponent from './root/stepper-root.svelte';
import type StepperSeparatorComponent from './separator/stepper-separator.svelte';
import type StepperTitleComponent from './title/stepper-title.svelte';
import type StepperTriggerComponent from './trigger/stepper-trigger.svelte';

export * as Stepper from './index.parts.js';

export { default as StepperRoot } from './root/stepper-root.svelte';
export { default as StepperList } from './list/stepper-list.svelte';
export { default as StepperItem } from './item/stepper-item.svelte';
export { default as StepperTrigger } from './trigger/stepper-trigger.svelte';
export { default as StepperIndicator } from './indicator/stepper-indicator.svelte';
export { default as StepperTitle } from './title/stepper-title.svelte';
export { default as StepperDescription } from './description/stepper-description.svelte';
export { default as StepperSeparator } from './separator/stepper-separator.svelte';
export { default as StepperContent } from './content/stepper-content.svelte';
export { default as StepperPrevious } from './previous/stepper-previous.svelte';
export { default as StepperNext } from './next/stepper-next.svelte';
export type StepperRootProps = ComponentProps<typeof StepperRootComponent>;
export type StepperListProps = ComponentProps<typeof StepperListComponent>;
export type StepperItemProps = ComponentProps<typeof StepperItemComponent>;
export type StepperTriggerProps = ComponentProps<typeof StepperTriggerComponent>;
export type StepperIndicatorProps = ComponentProps<typeof StepperIndicatorComponent>;
export type StepperTitleProps = ComponentProps<typeof StepperTitleComponent>;
export type StepperDescriptionProps = ComponentProps<typeof StepperDescriptionComponent>;
export type StepperSeparatorProps = ComponentProps<typeof StepperSeparatorComponent>;
export type StepperContentProps = ComponentProps<typeof StepperContentComponent>;
export type StepperPreviousProps = ComponentProps<typeof StepperPreviousComponent>;
export type StepperNextProps = ComponentProps<typeof StepperNextComponent>;
export type {
	StepperChangeDetails,
	StepperChangeReason,
	StepperFocusTarget,
	StepperHelpers,
	StepperOrientation,
	StepperStepState,
	StepperTextDetails,
	StepperTextKey,
	StepperValidate,
	StepperValidation,
	StepperValue
} from './root/context.svelte.js';

// Default export as namespace object
import * as StepperParts from './index.parts.js';
export default StepperParts;
