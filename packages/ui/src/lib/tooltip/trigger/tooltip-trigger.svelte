<script lang="ts">
	import type { Snippet } from 'svelte';
	import { childrenAtMount } from '../../primitives/children-at-mount.svelte.js';
	import { ButtonRoot } from '../../button/index.js';
	import { useTooltipContext } from '../root/context.js';
	import type { TooltipTriggerProps, TooltipTriggerRenderState } from '../types.js';

	/**
	 * Tooltip.Trigger — the button that the tooltip describes.
	 *
	 * The interaction lives in the root, on the element. This part renders the button, gives it
	 * to the root, and points at the content with `aria-describedby` while the content is in the
	 * DOM. Thus a screen reader reads the description after the name of the button.
	 */
	let {
		children,
		class: className,
		element = $bindable<HTMLButtonElement | null>(null),
		'aria-describedby': ariaDescribedBy,
		...restProps
	}: TooltipTriggerProps = $props();

	const ctx = useTooltipContext('Tooltip.Trigger');

	// The element goes to the root through the binding itself: a state and an effect per trigger
	// did only that.
	function getElement() {
		return element;
	}
	function setElement(node: HTMLButtonElement | null) {
		element = node;
		ctx.setTriggerRef(node);
	}

	// One object whose property reads the current state, instead of a derived object per trigger.
	const renderState: TooltipTriggerRenderState = {
		get open() {
			return ctx.isOpen;
		}
	};
	// Read once, at mount: see `childrenAtMount`.
	const content = childrenAtMount('Tooltip.Trigger', () => children) as
		Snippet<[TooltipTriggerRenderState]> | undefined;
</script>

<ButtonRoot
	{...restProps}
	bind:element={getElement, setElement}
	class={className}
	type="button"
	aria-describedby={ctx.isOpen
		? ariaDescribedBy
			? `${ariaDescribedBy} ${ctx.contentId}`
			: ctx.contentId
		: ariaDescribedBy || undefined}
	data-tooltip-trigger="true"
	data-state={ctx.isOpen ? 'open' : 'closed'}
>
	{@render content?.(renderState)}
</ButtonRoot>
