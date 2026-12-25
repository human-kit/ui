<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { onDestroy, untrack } from 'svelte';
	import { clickOutside, isInExemptElement } from '../../primitives/click-outside.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';
	import {
		getNavigationMenuContext,
		NavigationMenuContext,
		setNavigationMenuContext,
		type NavigationMenuChangeDetails,
		type NavigationMenuOrientation,
		type NavigationMenuValue
	} from './context.svelte.js';

	/**
	 * NavigationMenu.Root - The navigation of a site: links, and buttons that open panels of links.
	 * It is a `<nav>` element, or a `<div>` element in the panel of a different menu.
	 */
	type NavigationMenuRootProps = {
		/** The value of the item with the open panel, or `null`. Use `bind:value`. */
		value?: NavigationMenuValue | null;
		/** The value of the item that is open at the start, for when the component holds the state. */
		defaultValue?: NavigationMenuValue | null;
		/**
		 * The component calls it before the open panel changes, with the cause in `details.reason`.
		 * Call `details.cancel()` to stop the change.
		 */
		onChange?: (value: NavigationMenuValue | null, details: NavigationMenuChangeDetails) => void;
		/**
		 * The axis of the list. In a vertical list, the panels open at the side.
		 * @default 'horizontal'
		 */
		orientation?: NavigationMenuOrientation;
		/**
		 * Opens a panel when the pointer goes over its trigger. A press always opens it.
		 * @default true
		 */
		openOnHover?: boolean;
		/**
		 * The milliseconds that the pointer must stay on a trigger before the first panel opens. The
		 * next panels open at once.
		 * @default 100
		 */
		delay?: number;
		/**
		 * The milliseconds between the moment that the pointer leaves the menu and the close.
		 * @default 200
		 */
		closeDelay?: number;
		/** The List, and an optional Indicator and Viewport. */
		children?: Snippet;
		/** The CSS class names of the element. */
		class?: string;
		/** A bindable reference to the element. */
		element?: HTMLElement | null;
	} & Omit<HTMLAttributes<HTMLElement>, 'class' | 'children'>;

	let {
		value: valueProp = $bindable(),
		defaultValue = null,
		onChange,
		orientation = 'horizontal',
		openOnHover = true,
		delay = 100,
		closeDelay = 200,
		children,
		class: className,
		element: elementProp = $bindable(),
		onkeydown: onKeydownExternal,
		onfocusin: onFocusInExternal,
		...restProps
	}: NavigationMenuRootProps = $props();

	const keptValue = keptProp(
		() => [restProps.valueOf(), restProps],
		'value',
		() => valueProp,
		(next) => (valueProp = next)
	);

	// Kept here too: without a binding, Svelte drops a value written to a prop when the props change.
	let element = $state.raw<HTMLElement | null>(null);

	let ownValue = $state(untrack(() => defaultValue));
	const parent = getNavigationMenuContext() ?? null;

	const menu = setNavigationMenuContext(
		new NavigationMenuContext(
			{
				getValue: () => (keptValue.value === undefined ? ownValue : keptValue.value),
				setValue: (next) => (ownValue = keptValue.value = next),
				onChange: (next, details) => onChange?.(next, details),
				getOrientation: () => orientation,
				getDelay: () => delay,
				getCloseDelay: () => closeDelay,
				getOpenOnHover: () => openOnHover,
				getElement: () => element
			},
			parent
		)
	);

	// The keys and the focus outside the menu matter only while a panel is open.
	$effect(() => {
		if (menu.value === null) return;
		const isInside = (event: Event) => element?.contains(event.target as Node);
		const handleKeydown = (event: KeyboardEvent) => {
			if (!isInside(event)) menu.handleEscape(event);
		};
		const handleFocusIn = (event: FocusEvent) => {
			if (isInside(event) || isInExemptElement(event.target)) return;
			menu.handleFocusIn(event.target as Node, event);
		};
		document.addEventListener('keydown', handleKeydown);
		document.addEventListener('focusin', handleFocusIn);
		// The menu of a layout stays in the page when the user goes back, and its panel would cover
		// the page before. `popstate` also comes from a link to a place in this page, so it cannot tell.
		const { navigation } = window as Window & { navigation?: EventTarget };
		const handleNavigate = (event: Event & { navigationType?: string }) => {
			if (event.navigationType === 'traverse') menu.set(null, 'history', event);
		};
		// A menu in a panel goes away with it.
		if (!parent) navigation?.addEventListener('navigate', handleNavigate);
		return () => {
			document.removeEventListener('keydown', handleKeydown);
			document.removeEventListener('focusin', handleFocusIn);
			navigation?.removeEventListener('navigate', handleNavigate);
		};
	});

	onDestroy(() => menu.destroy());
</script>

<svelte:element
	this={parent ? 'div' : 'nav'}
	{...restProps}
	bind:this={() => element, (node) => (elementProp = element = node)}
	class={className}
	data-navigation-menu-root="true"
	data-orientation={orientation}
	data-state={menu.value === null ? 'closed' : 'open'}
	use:clickOutside={{
		handler: (event) => void menu.set(null, 'outside-press', event),
		enabled: menu.value !== null,
		// The user operates the page around a navigation menu: the press goes through.
		consumePress: false
	}}
	onkeydown={(event: KeyboardEvent & { currentTarget: EventTarget & HTMLElement }) => {
		onKeydownExternal?.(event);
		menu.handleKeydown(event);
	}}
	onfocusin={(event: FocusEvent & { currentTarget: EventTarget & HTMLElement }) => {
		onFocusInExternal?.(event);
		menu.handleFocusIn(event.target as Node, event);
	}}
>
	{@render children?.()}
</svelte:element>
