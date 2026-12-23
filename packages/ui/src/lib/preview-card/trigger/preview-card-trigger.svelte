<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAnchorAttributes } from 'svelte/elements';
	import { pressable, trackPress } from '../../primitives/press.js';
	import { observeTrigger } from '../../tooltip/root/trigger-events.js';
	import { usePreviewCardContext } from '../root/context.svelte.js';

	/**
	 * PreviewCard.Trigger - The link that the card describes (`<a>`). It stays a normal link: a press
	 * and a tap follow it.
	 */
	type PreviewCardTriggerProps = {
		/** The data of this link. PreviewCard.Content gets it in its `children` snippet. */
		payload?: unknown;
		/** The content of the link. */
		children?: Snippet;
		/** The CSS class names of the link. */
		class?: string;
		/** A bindable reference to the link element. */
		element?: HTMLAnchorElement | null;
	} & Omit<HTMLAnchorAttributes, 'class' | 'children'>;

	const generatedId = $props.id();

	let {
		payload,
		children,
		class: className,
		id = generatedId,
		element: elementProp = $bindable(),
		onclick: onClickExternal,
		...restProps
	}: PreviewCardTriggerProps = $props();

	// Kept here too: without a binding, Svelte drops a value written to a prop when the props change.
	let element = $state.raw<HTMLAnchorElement | null>(null);

	const card = usePreviewCardContext('PreviewCard.Trigger');
	const isShown = $derived(card.isOpen && card.trigger === element);

	$effect(() => {
		const node = element;
		if (!node) return;
		const unregister = card.register(node, {
			get id() {
				return id!;
			},
			get payload() {
				return payload;
			}
		});
		// One set of listeners on the page for all of the links.
		const stopObserving = observeTrigger(node, {
			pointerEnter: (event) => card.enterTrigger(node, event),
			pointerLeave: (event) => card.leaveTrigger(node, event),
			pointerDown: (event) => event.pointerType !== 'touch' && card.pressTrigger(event),
			focus: (event) => card.focusTrigger(node, event),
			blur: (event) => card.blur(event)
		});
		return () => {
			stopObserving();
			unregister();
		};
	});
</script>

<a
	{...restProps}
	bind:this={() => element, (node) => (elementProp = element = node)}
	use:pressable={trackPress}
	{id}
	class={className}
	aria-details={isShown ? card.contentId : undefined}
	data-preview-card-trigger="true"
	data-state={isShown ? 'open' : 'closed'}
	onclick={(event) => {
		onClickExternal?.(event);
		// The Enter key: with client-side navigation, the card would stay above the next page.
		card.pressTrigger(event);
	}}
>
	{@render children?.()}
</a>
