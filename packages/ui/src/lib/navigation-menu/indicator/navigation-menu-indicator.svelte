<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { createPresence } from '../../primitives/presence.svelte.js';
	import { useNavigationMenuContext } from '../root/context.svelte.js';
	import { boxRelativeTo, type Box } from '../root/geometry.js';

	/**
	 * NavigationMenu.Indicator - A mark that follows the trigger of the open panel, such as a line
	 * or an arrow. It gives the box of that trigger in CSS variables.
	 */
	type NavigationMenuIndicatorProps = {
		/** The content of the mark. */
		children?: Snippet;
		/** The CSS class names of the mark. */
		class?: string;
		/** A bindable reference to the mark element. */
		element?: HTMLSpanElement | null;
	} & Omit<HTMLAttributes<HTMLSpanElement>, 'class' | 'children' | 'aria-hidden'>;

	let {
		children,
		class: className,
		element: elementProp = $bindable(),
		...restProps
	}: NavigationMenuIndicatorProps = $props();

	// Kept here too: without a binding, Svelte drops a value written to a prop when the props change.
	let element = $state.raw<HTMLSpanElement | null>(null);

	const menu = useNavigationMenuContext('NavigationMenu.Indicator');
	let box = $state.raw<Box | null>(null);

	const presence = createPresence(
		() => menu.value !== null,
		() => element,
		{ initiallyMounted: untrack(() => menu.value !== null) }
	);

	$effect(() => {
		const mark = element;
		const trigger = menu.shownItem?.trigger;
		if (!mark || !trigger) {
			box = null;
			return;
		}
		const measure = () => (box = boxRelativeTo(trigger, mark));
		measure();
		// The list changes its size when a different trigger does, and that moves this one.
		const observer = new ResizeObserver(measure);
		observer.observe(trigger);
		const list = trigger.closest('[data-navigation-menu-list]');
		if (list) observer.observe(list);
		return () => observer.disconnect();
	});

	const px = (value: number | undefined) => (value === undefined ? undefined : `${value}px`);
</script>

{#if presence.isMounted}
	<span
		{...restProps}
		bind:this={() => element, (node) => (elementProp = element = node)}
		class={className}
		aria-hidden="true"
		data-navigation-menu-indicator="true"
		data-orientation={menu.orientation}
		data-state={menu.value === null ? 'closed' : 'open'}
		data-starting-style={presence.isStarting || undefined}
		data-ending-style={presence.isExiting || undefined}
		data-entering={presence.isEntering || undefined}
		data-exiting={presence.isExiting || undefined}
		style:position="absolute"
		style:--active-trigger-left={px(box?.left)}
		style:--active-trigger-top={px(box?.top)}
		style:--active-trigger-width={px(box?.width)}
		style:--active-trigger-height={px(box?.height)}
	>
		{@render children?.()}
	</span>
{/if}
