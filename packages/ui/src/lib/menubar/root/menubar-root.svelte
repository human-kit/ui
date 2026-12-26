<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { onDestroy, untrack } from 'svelte';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';
	import {
		MenubarContext,
		setMenubarContext,
		type MenubarChangeDetails,
		type MenubarOrientation,
		type MenubarValue
	} from './context.svelte.js';

	/**
	 * Menubar.Root - A row of menus, as in a desktop application (role="menubar").
	 */
	type MenubarRootProps = {
		/** The value of the open menu, or `null` when all of the menus are closed. Use `bind:value`. */
		value?: MenubarValue | null;
		/** The value of the menu that is open at the start, for when the component holds the state. */
		defaultValue?: MenubarValue | null;
		/**
		 * The component calls it before the open menu changes, with the value of the next one or with
		 * `null`. A move from one menu to a different one is one call. `details.reason` is the cause,
		 * and `details.cancel()` stops the change.
		 */
		onChange?: (value: MenubarValue | null, details: MenubarChangeDetails) => void;
		/**
		 * The axis of the bar. In a vertical bar, the panels open at the side.
		 * @default 'horizontal'
		 */
		orientation?: MenubarOrientation;
		/**
		 * After the last menu, the arrow keys go to the first menu, and before the first menu, to the
		 * last one.
		 * @default true
		 */
		loop?: boolean;
		/**
		 * Disables all of the menus.
		 * @default false
		 */
		disabled?: boolean;
		/** The Menubar.Menu parts. */
		children?: Snippet;
		/** The CSS class names of the bar. */
		class?: string;
		/** A bindable reference to the bar element. */
		element?: HTMLDivElement | null;
	} & Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'role' | 'aria-orientation'>;

	let {
		value: valueProp = $bindable(),
		defaultValue = null,
		onChange,
		orientation = 'horizontal',
		loop = true,
		disabled = false,
		children,
		class: className,
		element: elementProp = $bindable(),
		...restProps
	}: MenubarRootProps = $props();

	const keptValue = keptProp(
		() => [restProps.valueOf(), restProps],
		'value',
		() => valueProp,
		(next) => (valueProp = next)
	);

	// Kept here too: without a binding, Svelte drops a value written to a prop when the props change.
	let element = $state.raw<HTMLDivElement | null>(null);

	let ownValue = $state(untrack(() => defaultValue));

	const bar = setMenubarContext(
		new MenubarContext({
			getValue: () => (keptValue.value === undefined ? ownValue : keptValue.value),
			setValue: (next) => (ownValue = keptValue.value = next),
			onChange: (next, details) => onChange?.(next, details),
			getOrientation: () => orientation,
			getLoop: () => loop,
			getDisabled: () => disabled,
			getElement: () => element
		})
	);

	onDestroy(() => bar.destroy());

	// A bar in a layout stays when the page changes. `popstate` also fires for a link to a place in
	// the page, thus the Navigation API, where a browser has it, tells that the user goes back.
	const isOpen = $derived(bar.value !== null);
	$effect(() => {
		if (!isOpen) return;
		const { navigation } = window as Window & { navigation?: EventTarget };
		const handleNavigate = (event: Event & { navigationType?: string }) => {
			if (event.navigationType === 'traverse') bar.closeForHistory(event);
		};
		navigation?.addEventListener('navigate', handleNavigate);
		return () => navigation?.removeEventListener('navigate', handleNavigate);
	});
</script>

<div
	bind:this={() => element, (node) => (elementProp = element = node)}
	class={className}
	role="menubar"
	aria-orientation={orientation}
	data-menubar-root="true"
	data-orientation={orientation}
	data-state={bar.value === null ? 'closed' : 'open'}
	data-disabled={disabled || undefined}
	{...restProps}
>
	{@render children?.()}
</div>
