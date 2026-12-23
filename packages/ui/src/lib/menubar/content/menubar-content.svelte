<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { MenuContent, useMenuContext } from '../../menu/index.js';
	import { useMenubarContext, useMenubarMenuContext } from '../root/context.svelte.js';

	/**
	 * Menubar.Content - The panel of a menu, or of a submenu (role="menu"). It is a Menu.Content
	 * that also has the arrow keys between the menus of the bar.
	 */
	type MenubarContentProps = ComponentProps<typeof MenuContent>;

	let {
		placement,
		onkeydowncapture: onKeydownCaptureExternal,
		...restProps
	}: MenubarContentProps = $props();

	const bar = useMenubarContext('Menubar.Content');
	const item = useMenubarMenuContext('Menubar.Content');
	const menu = useMenuContext('Menubar.Content');

	// Read at the open and kept through the exit animation.
	let openedRtl = false;
	const rtl = $derived.by(() => {
		if (menu.isOpen) openedRtl = bar.rtl;
		return openedRtl;
	});
	// `Menu.Content` puts a submenu at its side, or under it when there is no room.
	const ownPlacement = $derived(
		menu.parent || bar.orientation !== 'vertical' ? undefined : rtl ? 'left-start' : 'right-start'
	);
</script>

<MenuContent
	aria-labelledby={menu.parent ? undefined : item.triggerId}
	{...restProps}
	placement={placement ?? ownPlacement}
	data-menubar-content="true"
	data-switching={bar.isSwitching(item.value, menu.parent !== null) || undefined}
	onkeydowncapture={(event) => {
		bar.handleContentKeydown(event, menu);
		onKeydownCaptureExternal?.(event);
	}}
/>
