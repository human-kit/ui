<script lang="ts">
	import { readable } from 'svelte/store';
	import { untrack, type Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { useLocaleContextOptional } from '../../locale-provider/context.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';
	import {
		StepperContext,
		setStepperContext,
		type StepperChangeDetails,
		type StepperFocusTarget,
		type StepperHelpers,
		type StepperOrientation,
		type StepperTextDetails,
		type StepperValue
	} from './context.svelte.js';
	import StepperSettle from './stepper-settle.svelte';

	type StepperRootProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class' | 'id'> & {
		/** The parts. The snippet gets the state and the functions of the stepper. */
		children?: Snippet<[StepperHelpers]>;
		/** The CSS class names of the element. */
		class?: string;
		/** The id of the root element. If you give none, the component makes one. */
		id?: string;
		/** The value of the current step. You can bind it with `bind:value`. */
		value?: StepperValue;
		/** The step at the start, for when you give no `value`. The default is the first step. */
		defaultValue?: StepperValue;
		/**
		 * The component calls it before the current step changes, with the cause in `details.reason`.
		 * Call `details.cancel()` to stop the change.
		 */
		onChange?: (value: StepperValue, details: StepperChangeDetails) => void;
		/** The component calls it when the user completes the last step. */
		onComplete?: () => void;
		/** The values of the completed steps. You can bind it with `bind:completed`. */
		completed?: StepperValue[];
		/**
		 * The user must complete each step before the next one. With `false`, the triggers go to each
		 * step at once.
		 * @default true
		 */
		linear?: boolean;
		/**
		 * The axis of the list. It sets the arrow keys of the triggers.
		 * @default 'horizontal'
		 */
		orientation?: StepperOrientation;
		/**
		 * Where the focus goes after `Stepper.Next` or `Stepper.Previous`: the panel, its first field,
		 * or no change.
		 * @default 'panel'
		 */
		focusTarget?: StepperFocusTarget;
		/**
		 * Makes a text of the stepper for a screen reader, and the message of a check that returns
		 * `false`. Return a string to use it, and null or an empty string for no text. Return undefined
		 * for the default text, which is in the language of `LocaleProvider`, or in English without it.
		 */
		getText?: (details: StepperTextDetails) => string | null | undefined;
		/** Disables each trigger and each button. */
		disabled?: boolean;
		/** A bindable reference to the root element. */
		element?: HTMLDivElement | null;
	};

	/**
	 * Stepper.Root — the current step, the completed steps, and the checks between them.
	 */
	const NONE: StepperValue[] = [];
	const generatedId = $props.id();
	const localeStore = useLocaleContextOptional()?.locale ?? readable<string | undefined>(undefined);

	let {
		children,
		class: className,
		id,
		value: valueProp = $bindable<StepperValue | undefined>(undefined),
		defaultValue,
		onChange,
		onComplete,
		completed: completedProp = $bindable<StepperValue[] | undefined>(undefined),
		linear = true,
		orientation = 'horizontal',
		focusTarget = 'panel',
		getText,
		disabled = false,
		element: elementProp = $bindable(),
		...restProps
	}: StepperRootProps = $props();

	const keptValue = keptProp(
		() => [restProps.valueOf(), restProps],
		'value',
		() => valueProp,
		(next) => (valueProp = next)
	);
	const keptCompleted = keptProp(
		() => [restProps.valueOf(), restProps],
		'completed',
		() => completedProp,
		(next) => (completedProp = next)
	);

	// Kept here too: without a binding, Svelte drops a value written to a prop when the props change.
	let element = $state.raw<HTMLDivElement | null>(null);

	const rootId = untrack(() => id) ?? generatedId;
	untrack(() => {
		if (keptValue.value === undefined && defaultValue !== undefined) keptValue.value = defaultValue;
	});

	const ctx = new StepperContext({
		id: rootId,
		get locale() {
			return $localeStore;
		},
		get value() {
			return keptValue.value;
		},
		get completed() {
			return keptCompleted.value ?? NONE;
		},
		get linear() {
			return linear;
		},
		get orientation() {
			return orientation;
		},
		get disabled() {
			return disabled;
		},
		get focusTarget() {
			return focusTarget;
		},
		get getText() {
			return getText;
		},
		// Blocks: an arrow that returns the assignment makes Svelte warn in development.
		setValue: (next) => {
			keptValue.value = next;
		},
		setCompleted: (next) => {
			keptCompleted.value = next;
		},
		onChange: (next, details) => onChange?.(next, details),
		onComplete: () => onComplete?.()
	});
	setStepperContext(ctx);

	const helpers: StepperHelpers = {
		next: ctx.next,
		previous: ctx.previous,
		skip: ctx.skip,
		goTo: (to) => ctx.goTo(to),
		reset: ctx.reset,
		get value() {
			return ctx.current;
		},
		get index() {
			return ctx.currentIndex;
		},
		get count() {
			return ctx.count;
		},
		get isFirst() {
			return !ctx.previousStep;
		},
		get isLast() {
			return !ctx.nextStep;
		},
		get isPending() {
			return ctx.pending !== null;
		},
		get isComplete() {
			return ctx.isComplete;
		},
		get progress() {
			return ctx.progress;
		},
		get error() {
			return ctx.currentStep?.error ?? null;
		}
	};

	$effect(() => {
		const root = element;
		if (root) return untrack(() => ctx.mount(root));
	});
	$effect.pre(() => {
		const { current } = ctx;
		untrack(() => ctx.prepare(current));
	});
	$effect(() => {
		const { current } = ctx;
		untrack(() => ctx.track(current));
	});

	let isSettled: true | undefined = $state();
</script>

<div
	{...restProps}
	bind:this={() => element, (node) => (elementProp = element = node)}
	id={rootId}
	class={className}
	style:--stepper-progress="{ctx.progress}%"
	data-stepper-root="true"
	data-orientation={orientation}
	data-disabled={disabled || undefined}
	data-pending={ctx.pending !== null || undefined}
	data-complete={ctx.isComplete || undefined}
>
	{@render children?.(helpers)}
	<StepperSettle bind:isSettled />
</div>
