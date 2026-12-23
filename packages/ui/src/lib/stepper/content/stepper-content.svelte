<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { createPresence } from '../../primitives/presence.svelte.js';
	import { composeEventHandlers } from '../../utils/compose-event-handlers.js';
	import { useStepperContext, type StepperValue } from '../root/context.svelte.js';

	type StepperContentProps = Omit<
		HTMLAttributes<HTMLDivElement>,
		'children' | 'class' | 'id' | 'role' | 'hidden'
	> & {
		/** The value of its step. */
		value: StepperValue;
		/**
		 * Renders the panel from the start. The default renders it when the user goes to its step, and
		 * then keeps it, hidden, thus its fields stay in the form.
		 * @default false
		 */
		forceMount?: boolean;
		/** The content of the step. */
		children?: Snippet;
		/** The CSS class names of the element. */
		class?: string;
		/** A bindable reference to the element. */
		element?: HTMLDivElement | null;
	};

	/**
	 * Stepper.Content — the panel of a step.
	 */
	let {
		value,
		forceMount = false,
		children,
		class: className,
		tabindex = -1,
		element: elementProp = $bindable(),
		onkeydown,
		oninput,
		...restProps
	}: StepperContentProps = $props();

	// Kept here too: without a binding, Svelte drops a value written to a prop when the props change.
	let element = $state.raw<HTMLDivElement | null>(null);

	const ctx = useStepperContext('Stepper.Content');
	const step = $derived(ctx.stepOf(value));
	const id = $derived(ctx.idOf(value));
	const isCurrent = $derived(ctx.current === value);
	// The panel that goes out stays visible until its CSS motion ends.
	const presence = createPresence(
		() => isCurrent,
		() => element,
		{ initiallyMounted: untrack(() => isCurrent) }
	);
	const isVisible = $derived(isCurrent || presence.isMounted);
	// The presence starts one update after the panel comes into view. Without its start state, a layout
	// read in between fixes the final styles, and the transition does not run.
	const isStarting = $derived(presence.isStarting || (isCurrent && !presence.isMounted));
	let wasShown = $state(false);

	$effect.pre(() => {
		if (isCurrent) wasShown = true;
	});

	$effect(() => {
		if (element) return ctx.registerPanel(value, element);
	});

	// Two panels in the layout would move the page below them, there and back.
	$effect(() => {
		if (element && presence.isExiting) return untrack(() => ctx.leaveLayout(element!));
	});

	function clearError() {
		if (step) step.error = null;
	}
</script>

{#if isCurrent || wasShown || forceMount}
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div
		{...restProps}
		bind:this={() => element, (node) => (elementProp = element = node)}
		id="{id}-content"
		role="group"
		aria-labelledby={step?.hasTitle ? `${id}-title` : `${id}-trigger`}
		{tabindex}
		hidden={!isVisible}
		inert={presence.isExiting}
		class={className}
		data-stepper-content="true"
		data-state={isCurrent ? 'current' : 'hidden'}
		data-starting-style={(isStarting && ctx.direction !== null) || undefined}
		data-ending-style={presence.isExiting || undefined}
		data-entering={(presence.isEntering && ctx.direction !== null) || undefined}
		data-exiting={presence.isExiting || undefined}
		data-direction={(isVisible && ctx.direction) || undefined}
		data-invalid={step?.isInvalid || undefined}
		onkeydown={composeEventHandlers(ctx.handlePanelKeydown, onkeydown ?? undefined)}
		oninput={composeEventHandlers(clearError, oninput ?? undefined)}
	>
		{@render children?.()}
	</div>
{/if}
