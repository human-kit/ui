<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLOlAttributes } from 'svelte/elements';
	import { STEPPER_LABEL, localize } from '../../internal/localized-strings.js';
	import { useStepperContext } from '../root/context.svelte.js';

	type StepperListProps = Omit<HTMLOlAttributes, 'children' | 'class'> & {
		/** The `Stepper.Item` parts. */
		children?: Snippet;
		/** The CSS class names of the element. */
		class?: string;
		/**
		 * The accessible name of the list. The default is `Steps`, in the language of `LocaleProvider`,
		 * or in English without it.
		 */
		'aria-label'?: string;
		/** A bindable reference to the element. */
		element?: HTMLOListElement | null;
	};

	/**
	 * Stepper.List — the list of the steps.
	 */
	let {
		children,
		class: className,
		'aria-label': ariaLabel,
		element: elementProp = $bindable(),
		...restProps
	}: StepperListProps = $props();

	// Kept here too: without a binding, Svelte drops a value written to a prop when the props change.
	let element = $state.raw<HTMLOListElement | null>(null);

	const ctx = useStepperContext('Stepper.List');
	const { options } = ctx;
	const label = $derived(
		ariaLabel ??
			(restProps['aria-labelledby'] ? undefined : localize(options.locale, STEPPER_LABEL))
	);

	$effect(() => {
		if (!element) return;
		// A step can come in the middle, and a keyed block can move one with no new component.
		const observer = new MutationObserver(() => ctx.sort());
		observer.observe(element, { childList: true });
		return () => observer.disconnect();
	});
</script>

<!-- The role: Safari removes the one of a list with `list-style: none`. -->
<ol
	{...restProps}
	bind:this={() => element, (node) => (elementProp = element = node)}
	role="list"
	aria-label={label}
	class={className}
	data-stepper-list="true"
	data-orientation={options.orientation}
>
	{@render children?.()}
</ol>
