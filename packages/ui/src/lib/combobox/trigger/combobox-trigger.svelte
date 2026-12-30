<script lang="ts" module>
	import { BUTTON_EVENT_PROPS } from '../../primitives/button-interaction.svelte.js';

	// The attributes and handlers that the trigger renders itself: a prop of the same name does
	// not replace them. The handlers of the consumer that the trigger takes over are called by
	// `forwardButtonEvent`.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		...BUTTON_EVENT_PROPS,
		'type',
		'aria-expanded',
		'aria-controls',
		'aria-disabled',
		'aria-busy',
		'disabled',
		'data-button-root',
		'data-disabled',
		'data-pending',
		'data-hovered',
		'data-pressed',
		'data-focused',
		'data-focus-visible'
	]);
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { stopRest, syncRest, type RestOwner } from '../../primitives/rest-props.svelte.js';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { untrack } from 'svelte';
	import {
		ButtonInteraction,
		FOCUSED,
		FOCUS_VISIBLE,
		HOVERED,
		PRESSED,
		forwardButtonEvent
	} from '../../primitives/button-interaction.svelte.js';
	import { announcePolite, clearAnnouncement } from '../../primitives/live-announcer.js';
	import {
		COMBOBOX_HIDE_OPTIONS,
		COMBOBOX_SHOW_OPTIONS,
		localize
	} from '../../internal/localized-strings.js';
	import { getContext } from 'svelte';
	import {
		PENDING_ANNOUNCEMENT,
		useLocaleContextOptional,
		type PendingAnnouncement
	} from '../../locale-provider/context.js';
	import { useComboBoxContext } from '../root/context.js';

	type ComboBoxTriggerProps = HTMLButtonAttributes & {
		class?: string;
		children?: Snippet;
	};

	let {
		class: className,
		children,
		tabindex = -1,
		'aria-label': ariaLabel,
		...restProps
	}: ComboBoxTriggerProps = $props();

	const ctx = useComboBoxContext();

	// The locale of a `LocaleProvider`, read from its store without the store runtime: followed
	// from setup until the trigger goes away.
	let locale = $state.raw<string | undefined>();
	const localeStore = useLocaleContextOptional()?.locale;
	const localized = getContext<PendingAnnouncement | undefined>(PENDING_ANNOUNCEMENT);
	if (localeStore) {
		const stop = localeStore.subscribe((value) => (locale = value));
		$effect(() => stop);
	}

	const isTriggerDisabled = $derived(ctx.isDisabled || ctx.isReadOnly || ctx.isPending);
	const disabled = $derived(ctx.isDisabled || ctx.isReadOnly);
	const label = $derived(
		ariaLabel ?? localize(locale, ctx.isOpen ? COMBOBOX_HIDE_OPTIONS : COMBOBOX_SHOW_OPTIONS)
	);

	// Whether the popover was open when the current pointer press started. The
	// popover's own outside-press handling closes it on mousedown (the trigger is
	// not the popover's anchor, so it counts as "outside"); without this marker
	// the click that follows would toggle the popover right back open. The
	// snapshot is taken on pointerdown because it fires before every mousedown
	// listener (including the popover's document-level one).
	let wasOpenOnPress = false;

	function handleClick(event: MouseEvent) {
		if (isTriggerDisabled) return;

		// `detail > 0` distinguishes pointer clicks from keyboard-synthesized
		// clicks (detail === 0), which never have a matching press.
		const closedByThisPress = event.detail > 0 && wasOpenOnPress && !ctx.isOpen;
		wasOpenOnPress = false;
		if (closedByThisPress) {
			// The outside-press close already handled this interaction.
			return;
		}

		ctx.toggle();
	}

	// The hover, press and focus state of a `Button.Root`, without its component: one per field,
	// on a button that the keyboard does not reach. A pending combobox blocks it, as a pending
	// `Button.Root` does.
	const interaction = new ButtonInteraction();

	function handleEvent(event: Event) {
		interaction.update(event, () => ctx.isPending || disabled);
		switch (event.type) {
			case 'pointerdown':
				wasOpenOnPress = ctx.isOpen;
				break;
			case 'mousedown':
				// Only prevent default so the press never steals DOM focus from the input.
				// Activation happens on click, which also works for keyboard (Enter/Space).
				event.preventDefault();
				// Fallback snapshot for environments without pointer events.
				wasOpenOnPress = wasOpenOnPress || ctx.isOpen;
				break;
		}
		// The handler of the consumer runs before the toggle, as it did on `Button.Root`.
		forwardButtonEvent(restProps, event);
		if (event.type === 'click' && !event.defaultPrevented) handleClick(event as MouseEvent);
	}

	// The change to pending is announced through the shared live region, as `Button.Root` does.
	let element: HTMLButtonElement | null = null;

	// The props of the consumer go to the button by hand instead of with a spread (see
	// `syncRest`), once `bind:this` handed the element over.
	const rest: RestOwner = { rest: null };
	$effect(() => {
		if (element) syncRest(rest, element, restProps, OWN_PROPS);
	});

	// The setter of `bind:this`: a button that goes away takes what was applied with it.
	function bindElement(node: HTMLButtonElement | null) {
		element = node;
		if (!node) stopRest(rest);
	}
	let announced = '';
	let firstPending = true;
	$effect(() => {
		const pending = ctx.isPending;
		if (firstPending) {
			firstPending = false;
			return;
		}
		untrack(() => {
			if (pending) {
				queueMicrotask(() => {
					if (!ctx.isPending || !element?.isConnected) return;
					announced =
						localized?.(element.getAttribute('aria-label')) ??
						`${element.getAttribute('aria-label') || 'Button'}, pending`;
					announcePolite(announced, element.ownerDocument);
				});
			} else if (announced) {
				clearAnnouncement(announced, element?.ownerDocument);
				announced = '';
			}
		});
	});

	// `browser` is a constant of the build, read here so that a bundler drops the server copy.
	const render = browser ? triggerClient : triggerServer;
</script>

{#snippet triggerClient()}
	<button
		bind:this={() => element, bindElement}
		type="button"
		{tabindex}
		class={className}
		aria-label={label}
		aria-expanded={ctx.isOpen}
		aria-controls={ctx.isOpen ? `combobox-listbox-${ctx.instanceId}` : undefined}
		aria-disabled={ctx.isPending || undefined}
		aria-busy={ctx.isPending || undefined}
		{disabled}
		data-button-root="true"
		data-disabled={disabled || undefined}
		data-pending={ctx.isPending || undefined}
		data-hovered={((interaction.flags & HOVERED) !== 0 && !isTriggerDisabled) || undefined}
		data-pressed={(ctx.isOpen && !ctx.isPending) ||
			((interaction.flags & PRESSED) !== 0 && !isTriggerDisabled) ||
			undefined}
		data-focused={(interaction.flags & FOCUSED) !== 0 || undefined}
		data-focus-visible={((interaction.flags & FOCUS_VISIBLE) !== 0 && !disabled) || undefined}
		onclick={handleEvent}
		onkeydown={handleEvent}
		onkeyup={handleEvent}
		onpointerdown={handleEvent}
		onpointerup={handleEvent}
		onpointerover={handleEvent}
		onpointerout={handleEvent}
		onmousedown={handleEvent}
		onmouseup={handleEvent}
		onfocusin={handleEvent}
		onfocusout={handleEvent}
	>
		{@render content()}
	</button>
{/snippet}

{#snippet triggerServer()}
	<button
		{...restProps}
		type="button"
		{tabindex}
		class={className}
		aria-label={label}
		aria-expanded={ctx.isOpen}
		aria-controls={ctx.isOpen ? `combobox-listbox-${ctx.instanceId}` : undefined}
		aria-disabled={ctx.isPending || undefined}
		aria-busy={ctx.isPending || undefined}
		{disabled}
		data-button-root="true"
		data-disabled={disabled || undefined}
		data-pending={ctx.isPending || undefined}
		data-hovered={((interaction.flags & HOVERED) !== 0 && !isTriggerDisabled) || undefined}
		data-pressed={(ctx.isOpen && !ctx.isPending) ||
			((interaction.flags & PRESSED) !== 0 && !isTriggerDisabled) ||
			undefined}
		data-focused={(interaction.flags & FOCUSED) !== 0 || undefined}
		data-focus-visible={((interaction.flags & FOCUS_VISIBLE) !== 0 && !disabled) || undefined}
	>
		{@render content()}
	</button>
{/snippet}

<!-- The children, or the chevron. -->
{#snippet content()}
	{#if children}
		{@render children()}
	{:else}
		<svg
			xmlns="http://www.w3.org/2000/svg"
			width="16"
			height="16"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			stroke-linecap="round"
			stroke-linejoin="round"
			data-open={ctx.isOpen || undefined}
			style:transform={ctx.isOpen ? 'rotate(180deg)' : undefined}
		>
			<path d="m6 9 6 6 6-6" />
		</svg>
	{/if}
{/snippet}

{@render render()}
