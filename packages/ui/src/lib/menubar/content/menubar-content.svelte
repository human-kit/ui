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

	// The panel is in a portal, thus it does not get the direction of the bar from the page.
	// It is read at the open and kept through the exit animation.
	let openedRtl = false;
	const rtl = $derived.by(() => {
		if (menu.isOpen) openedRtl = bar.rtl;
		return openedRtl;
	});
	const atSide = $derived(menu.parent !== null || bar.orientation === 'vertical');
</script>

<MenuContent
	dir={rtl ? 'rtl' : undefined}
	aria-labelledby={menu.parent ? undefined : item.triggerId}
	{...restProps}
	placement={placement ?? (atSide ? (rtl ? 'left-start' : 'right-start') : 'bottom-start')}
	data-menubar-content="true"
	data-switching={bar.isSwitching(item.value, menu.parent !== null) || undefined}
	onkeydowncapture={(event) => {
		bar.handleContentKeydown(event, menu);
		onKeydownCaptureExternal?.(event);
	}}
/>
