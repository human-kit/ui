<script lang="ts">
	import { followPress, pressable, trackPress } from '../../primitives/press.js';
	import { ariaKeys } from '../keys.js';
	import { useCommand } from '../root/context.js';
	import type { CommandItemProps } from '../types.js';

	/**
	 * Command.Item — one row. With `href` it is a link, thus the browser can open it in a new tab.
	 */
	let {
		item,
		class: className,
		children,
		element = $bindable(),
		onclick,
		onpointermove,
		...props
	}: CommandItemProps = $props();

	const { state: menu } = useCommand('Item');
	const active = $derived(menu.active?.id === item.id);

	function press(event: MouseEvent) {
		if (item.disabled) event.preventDefault();
		onclick?.(event as never);
		// A link that opens in a new tab leaves the menu as it is.
		const newTab = item.href && (event.metaKey || event.ctrlKey || event.shiftKey);
		if (event.defaultPrevented || newTab) return;
		// A touch has no hover: this shows which row it was, when the menu stays.
		if (!active) menu.setActive(item);
		menu.run(item);
	}

	// A long press on a link opens the menu of the browser. This runs again when the tag changes.
	function bindItem(node: HTMLElement | null) {
		element = pressable(node, node?.localName === 'a' ? trackPress : followPress);
	}

	// The list also scrolls under a pointer that does not move, and that must not move the row.
	function hover(event: PointerEvent) {
		onpointermove?.(event as never);
		if (event.pointerType === 'touch' || item.disabled || active) return;
		if (event.movementX || event.movementY) menu.setActive(item);
	}
</script>

<svelte:element
	this={item.href ? 'a' : 'div'}
	{...props}
	bind:this={() => element, bindItem}
	id={menu.optionId(item)}
	role="option"
	tabindex="-1"
	href={item.disabled ? undefined : item.href}
	draggable={item.href ? 'false' : undefined}
	class={className}
	aria-selected={active}
	aria-disabled={item.disabled || undefined}
	aria-keyshortcuts={ariaKeys(item.shortcut)}
	data-command-item="true"
	data-command-row={item.id}
	data-focused={active || undefined}
	data-focus-visible={(active && menu.keyboard) || undefined}
	data-disabled={item.disabled || undefined}
	data-page={item.items || item.load ? true : undefined}
	onclick={press}
	onpointermove={hover}
>
	{#if children}{@render children()}{:else}{item.label}{/if}
</svelte:element>
