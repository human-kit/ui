<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { MenuContent, useMenuContext } from '../../menu/index.js';
	import { useMenubarContext, useMenubarMenuContext } from '../root/context.svelte.js';

	/**
	 * Menubar.Content - The panel of a menu, or of a submenu (role="menu"). It is a Menu.Content
	 * that also has the arrow keys between the menus of the bar.
	 */
	type MenubarContentProps = ComponentProps<typeof MenuContent>;

	let { onkeydowncapture: onKeydownCaptureExternal, ...restProps }: MenubarContentProps = $props();

	const bar = useMenubarContext('Menubar.Content');
	const item = useMenubarMenuContext('Menubar.Content');
	const menu = useMenuContext('Menubar.Content');
</script>

<MenuContent
	aria-labelledby={menu.parent ? undefined : item.triggerId}
	{...restProps}
	data-menubar-content="true"
	data-switching={bar.isSwitching(item.value, menu.parent !== null) || undefined}
	onkeydowncapture={(event) => {
		bar.handleContentKeydown(event, menu);
		onKeydownCaptureExternal?.(event);
	}}
/>
