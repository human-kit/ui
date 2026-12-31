<script lang="ts">
	import type { Snippet } from 'svelte';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';
	import { untrack } from 'svelte';
	import {
		getPreviewCardContext,
		PreviewCardContext,
		setPreviewCardContext,
		type PreviewCardOpenChangeDetails
	} from './context.svelte.js';

	/**
	 * PreviewCard.Root - The state of one card and of the links that open it. It renders no element.
	 */
	type PreviewCardRootProps = {
		/** Whether the card is open. Use `bind:open`. */
		open?: boolean;
		/**
		 * Whether the card is open at the start, for when the component holds the state.
		 * @default false
		 */
		defaultOpen?: boolean;
		/**
		 * The component calls it before the card opens or closes, with the cause in `details.reason`
		 * and the link in `details.trigger`. Call `details.cancel()` to stop the change.
		 */
		onOpenChange?: (open: boolean, details: PreviewCardOpenChangeDetails) => void;
		/**
		 * The milliseconds that the pointer or the focus must stay on a link before the card opens.
		 * The next card opens at once.
		 * @default 600
		 */
		delay?: number;
		/**
		 * The milliseconds between the moment that the pointer leaves the link and the card, and the
		 * close.
		 * @default 300
		 */
		closeDelay?: number;
		/**
		 * Keeps the card closed. The links work.
		 * @default false
		 */
		disabled?: boolean;
		/** The link that the card is open for, or the last one. Use `bind:triggerRef`. */
		triggerRef?: HTMLElement | null;
		/** The page content with the PreviewCard.Trigger parts, and the PreviewCard.Content. */
		children?: Snippet;
	};

	const id = $props.id();

	let {
		open: openProp = $bindable(),
		defaultOpen = false,
		onOpenChange,
		delay = 600,
		closeDelay = 300,
		disabled = false,
		triggerRef = $bindable(),
		children,
		...rest
	}: PreviewCardRootProps = $props();

	const keptOpen = keptProp(
		() => [rest.valueOf(), rest],
		'open',
		() => openProp,
		(next) => (openProp = next)
	);

	// Kept here too: without a binding, Svelte drops a value written to a prop when the props change.
	let ownTrigger = $state.raw<HTMLElement | null>(null);
	let ownOpen = $state(untrack(() => defaultOpen));

	const card = setPreviewCardContext(
		new PreviewCardContext(
			`preview-card-${id}`,
			{
				getOpen: () => keptOpen.value ?? ownOpen,
				setOpen: (next) => (ownOpen = keptOpen.value = next),
				getTrigger: () => (triggerRef === undefined ? ownTrigger : triggerRef),
				setTrigger: (trigger) => (ownTrigger = triggerRef = trigger),
				onOpenChange: (next, details) => onOpenChange?.(next, details),
				getDelay: () => delay,
				getCloseDelay: () => closeDelay,
				getDisabled: () => disabled
			},
			getPreviewCardContext() ?? null
		)
	);

	// Made before the parts, thus its teardown runs before theirs: they know that the card goes.
	$effect.pre(() => () => card.destroy());

	$effect(() => {
		if (!card.isOpen) return;
		if (disabled) return untrack(() => card.close('disabled'));
		return untrack(() => card.listen());
	});
</script>

{@render children?.()}
