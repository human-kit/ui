<script lang="ts">
	import type { ScrollAreaContext } from '../index.js';
	import { ScrollArea } from '../index.js';

	type Props = {
		height?: number;
		role?: string;
		tabindex?: number;
		control?: boolean;
		attached?: boolean;
	};
	let { height = 400, role, tabindex, control = false, attached = true }: Props = $props();

	let viewport = $state<HTMLElement | null>(null);
	let area = $state<ScrollAreaContext>();
</script>

<ScrollArea.Root
	viewport={attached ? viewport : null}
	bind:context={area}
	data-testid="root"
	style="width: 200px"
>
	<div
		bind:this={viewport}
		{role}
		{tabindex}
		data-testid="viewport"
		style="height: 100px; overflow: auto"
	>
		<div style="height: {height}px">
			{#if control}<button type="button">Copy</button>{:else}Text{/if}
		</div>
	</div>
	<ScrollArea.Scrollbar data-testid="bar-y" style="width: 10px">
		<ScrollArea.Thumb data-testid="thumb-y" />
	</ScrollArea.Scrollbar>
</ScrollArea.Root>

<output data-testid="context">
	{area?.hasOverflowY}
	{area?.overflowYStart}
	{area?.overflowYEnd}
	{area?.hasOverflowX}
</output>
