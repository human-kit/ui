<!-- Puts the menu at the pointer, or at its element. A key that opens it gives the focus to the first item. -->
<script lang="ts">
	import { untrack } from 'svelte';
	import { useMenuContext } from '../../menu/root/context.js';

	let { point }: { point: { x: number; y: number } | null } = $props();
	const ctx = useMenuContext('GridMenu');
	untrack(() => {
		ctx.setContextMenu(!!point);
		ctx.setAnchorPoint(point);
		if (!point) ctx.requestOpenFocus('first');
	});
</script>
