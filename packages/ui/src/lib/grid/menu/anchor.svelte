<!-- Puts the menu at the pointer, or at its element, and gives the focus to the first item. -->
<script lang="ts">
	import { untrack } from 'svelte';
	import { useMenuContext } from '../../menu/root/context.js';

	let { point }: { point: { x: number; y: number } | null } = $props();
	const ctx = useMenuContext('GridMenu');
	untrack(() => {
		ctx.setContextMenu(!!point);
		ctx.setAnchorPoint(point);
		ctx.requestOpenFocus('first');
	});
</script>
